"""Idempotent ETL for India State/UT polygon boundaries (geoBoundaries IND ADM1 simplified).

Default mode is dry-run validation only. Pass --commit to execute transactional PostgreSQL upserts.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
import uuid

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import SessionLocal

RAW_FILE = REPO_ROOT / "data_pipeline" / "raw" / "geoBoundaries-IND-ADM1_simplified.geojson"
EXPECTED_SHA256 = "9bd20917e3f73a6d0837aedec4fae6b818b4f5132fe3f57feffcfc1ba92fdc71"

# Selected from live PostGIS tolerance benchmark (0.000°–0.010°):
# 0.005° preserves 36/36 valid non-empty MultiPolygons, max area drift 1.27% (Puducherry),
# and reduces GeoJSON size from 2,249.4 KB (751.3 KB gzip) to 646.7 KB (231.6 KB gzip).
SIMPLIFICATION_TOLERANCE_DEG = 0.005

SOURCE_ATTRIBUTION = (
    "geoBoundaries IND-ADM1-93758946 (simplified), sourced from Data{Meet} India community "
    "(https://projects.datameet.org/maps/states/); updated 2026-10-28. Non-authoritative visualization layer."
)
LICENSE = "Creative Commons Attribution 2.5 India (CC BY 2.5 IN)"
BOUNDARY_YEAR_NOTE = (
    "API metadata reports boundaryYearRepresented=2011; however, geometries include post-2019 Ladakh "
    "and 2020-merged Dadra and Nagar Haveli and Daman and Diu. Not authoritative legal boundaries."
)

# Explicit 2-entry mapping from geoBoundaries shapeName -> state_annual_statistics.state
STATE_ALIAS_MAP: dict[str, str] = {
    "Andaman & Nicobar": "Andaman and Nicobar Islands",
    "Jammu & Kashmir": "Jammu and Kashmir",
}


def load_and_validate_geojson() -> tuple[str, list[dict]]:
    if not RAW_FILE.exists():
        raise FileNotFoundError(f"Boundary GeoJSON not found: {RAW_FILE}")
    raw_bytes = RAW_FILE.read_bytes()
    actual_sha = hashlib.sha256(raw_bytes).hexdigest()
    if actual_sha != EXPECTED_SHA256:
        raise ValueError(
            f"SHA-256 mismatch! Expected {EXPECTED_SHA256}, got {actual_sha}"
        )
    gj = json.loads(raw_bytes.decode("utf-8"))
    features = gj.get("features") or []
    if len(features) != 36:
        raise ValueError(f"Expected exactly 36 State/UT features, found {len(features)}")

    records: list[dict] = []
    seen_canon: set[str] = set()
    for feat in features:
        props = feat.get("properties") or {}
        raw_name = str(props.get("shapeName") or "").strip()
        if not raw_name:
            raise ValueError("Feature missing properties.shapeName")
        canonical = STATE_ALIAS_MAP.get(raw_name, raw_name)
        if canonical in seen_canon:
            raise ValueError(f"Duplicate canonical state mapped: {canonical!r}")
        seen_canon.add(canonical)
        records.append(
            {
                "canonical_state": canonical,
                "source_name": raw_name,
                "iso_code": str(props["shapeISO"]).strip() if props.get("shapeISO") else None,
                "source_shape_id": str(props["shapeID"]).strip() if props.get("shapeID") else None,
                "geometry_json": json.dumps(feat["geometry"]),
            }
        )
    return actual_sha, records


def validate_against_db(db: Session, records: list[dict]) -> None:
    db_states = set(
        db.execute(
            text(
                "SELECT DISTINCT state FROM state_annual_statistics "
                "WHERE is_national_total = false"
            )
        )
        .scalars()
        .all()
    )
    mapped_states = {r["canonical_state"] for r in records}
    missing = sorted(db_states - mapped_states)
    extra = sorted(mapped_states - db_states)
    if missing or extra:
        raise ValueError(
            f"State mismatch vs state_annual_statistics! missing={missing}, extra={extra}"
        )

    invalid_raw: list[str] = []
    invalid_simp: list[str] = []
    empty_simp: list[str] = []
    max_drift = 0.0
    max_drift_state = ""

    for rec in records:
        row = db.execute(
            text(
                "WITH raw_g AS ("
                "  SELECT ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326)) AS g"
                "), simp_g AS ("
                "  SELECT ST_Multi(ST_MakeValid(ST_SimplifyPreserveTopology(ST_MakeValid(g), :tol))) AS g "
                "  FROM raw_g"
                ") "
                "SELECT "
                "  ST_IsValid(r.g), "
                "  ST_IsValid(s.g), "
                "  ST_IsEmpty(s.g), "
                "  ST_Area(r.g::geography) / 1e6, "
                "  ST_Area(s.g::geography) / 1e6 "
                "FROM raw_g r, simp_g s"
            ),
            {"g": rec["geometry_json"], "tol": SIMPLIFICATION_TOLERANCE_DEG},
        ).one()
        if not row[0]:
            invalid_raw.append(rec["canonical_state"])
        if not row[1]:
            invalid_simp.append(rec["canonical_state"])
        if row[2]:
            empty_simp.append(rec["canonical_state"])
        raw_area, simp_area = float(row[3]), float(row[4])
        drift = abs(simp_area - raw_area) / raw_area * 100.0 if raw_area > 0 else 0.0
        if drift > max_drift:
            max_drift = drift
            max_drift_state = rec["canonical_state"]

    if invalid_raw or invalid_simp or empty_simp:
        raise ValueError(
            f"Geometry validation failed! invalid_raw={invalid_raw}, "
            f"invalid_simp={invalid_simp}, empty_simp={empty_simp}"
        )
    print(
        f"VALIDATION PASSED: 36/36 matched | 36/36 raw valid | 36/36 simplified valid & non-empty | "
        f"tol={SIMPLIFICATION_TOLERANCE_DEG} deg | max_area_drift={max_drift:.2f}% ({max_drift_state})"
    )


def upsert_boundaries(db: Session, sha256: str, records: list[dict]) -> tuple[int, int]:
    existing = {
        state: row_id
        for row_id, state in db.execute(
            text("SELECT id, canonical_state FROM state_boundaries")
        ).all()
    }
    inserted = 0
    updated = 0
    for rec in records:
        canon = rec["canonical_state"]
        params = {
            "id": str(existing.get(canon) or uuid.uuid4()),
            "canonical_state": canon,
            "source_name": rec["source_name"],
            "iso_code": rec["iso_code"],
            "source_shape_id": rec["source_shape_id"],
            "source_attribution": SOURCE_ATTRIBUTION,
            "license": LICENSE,
            "boundary_year_note": BOUNDARY_YEAR_NOTE,
            "sha256_checksum": sha256,
            "tol": SIMPLIFICATION_TOLERANCE_DEG,
            "g": rec["geometry_json"],
        }
        db.execute(
            text(
                "INSERT INTO state_boundaries ("
                "  id, canonical_state, source_name, iso_code, source_shape_id, "
                "  source_attribution, license, boundary_year_note, sha256_checksum, "
                "  simplification_tolerance_deg, geom, geom_simplified, created_at, updated_at"
                ") VALUES ("
                "  :id, :canonical_state, :source_name, :iso_code, :source_shape_id, "
                "  :source_attribution, :license, :boundary_year_note, :sha256_checksum, "
                "  :tol, "
                "  ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326)), "
                "  ST_Multi(ST_MakeValid(ST_SimplifyPreserveTopology(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326)), :tol))), "
                "  now(), now()"
                ") ON CONFLICT (canonical_state) DO UPDATE SET "
                "  source_name = EXCLUDED.source_name, "
                "  iso_code = EXCLUDED.iso_code, "
                "  source_shape_id = EXCLUDED.source_shape_id, "
                "  source_attribution = EXCLUDED.source_attribution, "
                "  license = EXCLUDED.license, "
                "  boundary_year_note = EXCLUDED.boundary_year_note, "
                "  sha256_checksum = EXCLUDED.sha256_checksum, "
                "  simplification_tolerance_deg = EXCLUDED.simplification_tolerance_deg, "
                "  geom = EXCLUDED.geom, "
                "  geom_simplified = EXCLUDED.geom_simplified, "
                "  updated_at = now()"
            ),
            params,
        )
        if canon in existing:
            updated += 1
        else:
            inserted += 1
    return inserted, updated


def main() -> None:
    parser = argparse.ArgumentParser(description="Import geoBoundaries IND-ADM1 polygons.")
    parser.add_argument(
        "--commit",
        action="store_true",
        help="Commit transactional upserts into PostgreSQL state_boundaries.",
    )
    args = parser.parse_args()

    sha256, records = load_and_validate_geojson()
    print(f"Loaded {len(records)} features (SHA-256 verified: {sha256[:16]}...)")

    db = SessionLocal()
    try:
        validate_against_db(db, records)
        if not args.commit:
            print("DRY-RUN COMPLETE: No database changes made. Pass --commit to persist.")
            return
        inserted, updated = upsert_boundaries(db, sha256, records)
        db.commit()
        print(f"COMMITTED: inserted={inserted}, updated={updated}, total_processed={len(records)}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
