"""Idempotent import pipeline for official MoRTH RA2019_A52.csv blackspots (2016–2018).

Safety & integrity:
- Strictly defaults to --dry-run (pass --commit explicitly to write to PostgreSQL).
- Verifies exact file size (25,355 bytes), SHA-256 checksum, and all 15 CSV headers.
- Reads source strictly as cp1252 and preserves original CSV values verbatim in raw fields.
- Applies ONLY the explicit 6-entry State/UT spelling normalization map.
- Uses geographic_precision in {'chainage', 'location_name'} (ZERO GPS coordinates/geometry).
- Converts NA/empty tokens to NULL, never zero; preserves reported totals verbatim.
- Flags accident and fatality arithmetic mismatches separately without altering values.
- Upserts idempotently on uq_official_blackspots_dataset_source_row while preserving
  existing row IDs and created_at timestamps.
"""

from __future__ import annotations

import argparse
import csv
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
from io import StringIO
import json
from pathlib import Path
import re
import sys
from typing import Any
import uuid

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = REPO_ROOT / "backend"
DEFAULT_CSV_PATH = REPO_ROOT / "data_pipeline" / "raw" / "RA2019_A52.csv"

EXPECTED_FILE_SIZE = 25355
EXPECTED_SHA256 = "7fb2f81574cdcee48925fa7917863bccf9aebd7103e6a9c3dd7173f7e8223be6"
EXPECTED_ROW_COUNT = 273

EXPECTED_HEADERS = [
    "State",
    "Name of District (Traffic unit)",
    "Name of Jurisdictional Police Station",
    "NH/SH/MDR/OR No.",
    "Name of Location Place",
    "Limits of High Accident Prone Location - Starting from (km)",
    "Limits of High Accident Prone Location - Ending to (km)",
    "Numbers of Accidents - 2016",
    "Numbers of Accidents - 2017",
    "Numbers of Accidents - 2018",
    "Numbers of Accidents - Total of all three years",
    "Numbers of Fatalities - 2016",
    "Numbers of Fatalities - 2017",
    "Numbers of Fatalities - 2018",
    "Numbers of Fatalities - Total of all three years",
]

# Explicit approved 6-entry spelling normalization map (no fuzzy guessing)
STATE_CANONICAL_MAP: dict[str, str] = {
    "Chhattishgarh": "Chhattisgarh",
    "Maharastra": "Maharashtra",
    "Megahalaya": "Meghalaya",
    "Orrisha": "Odisha",
    "Tamilnadu": "Tamil Nadu",
    "Uttrakhand": "Uttarakhand",
}

MISSING_TOKENS = frozenset({"", "na", "n/a", "-"})

DATASET_NAME = "MoRTH Official Top-10 Blackspots (2016–2018)"
DATASET_ORIGINAL_TITLE = "States wise list of top ten black spots from 2016 to 2018"
DATASET_AGENCY = "Ministry of Road Transport and Highways (TRW), Government of India"
DATASET_SOURCE_URL = "https://data.gov.in/resource/states-wise-list-top-ten-black-spots-2016-2018"
DATASET_PUBLICATION_YEAR = 2019
DATASET_REGION = "India"
DATASET_GRANULARITY = "blackspot"
ASSESSMENT_PERIOD = "2016-2018"


@dataclass(frozen=True)
class ValidationCheck:
    name: str
    passed: bool
    detail: str


def compute_sha256(raw_bytes: bytes) -> str:
    return hashlib.sha256(raw_bytes).hexdigest()


def parse_optional_int(raw: str | None) -> int | None:
    if raw is None:
        return None
    cleaned = raw.strip()
    if cleaned.lower() in MISSING_TOKENS:
        return None
    return int(cleaned.replace(",", ""))


def parse_optional_raw_text(raw: str | None) -> str | None:
    """Preserve verbatim non-NA text; convert NA/empty placeholder strictly to NULL."""
    if raw is None:
        return None
    if raw.strip().lower() in MISSING_TOKENS:
        return None
    return raw


def normalize_road_number(raw: str) -> str | None:
    cleaned = re.sub(r"\s+", " ", raw.strip())
    if not cleaned or cleaned.upper() in {"NH", "SH", "MDR", "OR", "NA"}:
        return None
    match = re.match(r"^(NH|SH|MDR|OR)\s*[-\s]?\s*(\d+)\s*([A-Za-z]?)$", cleaned, re.IGNORECASE)
    if match:
        prefix = match.group(1).upper()
        number = match.group(2)
        suffix = match.group(3).upper()
        return f"{prefix}-{number}{suffix}"
    return cleaned


def has_chainage_anomaly(start_raw: str | None, end_raw: str | None) -> bool:
    """Flag non-numeric, unit-mixed, plus-notation, or reversed chainage limits."""
    if start_raw is None and end_raw is None:
        return False
    nums: list[float] = []
    for raw in (start_raw, end_raw):
        if raw is None:
            return True
        try:
            nums.append(float(raw.strip().replace(",", "")))
        except ValueError:
            return True
    return len(nums) == 2 and nums[1] < nums[0]


def load_and_normalize(csv_path: Path) -> tuple[int, str, list[dict[str, Any]]]:
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    raw_bytes = csv_path.read_bytes()
    actual_size = len(raw_bytes)
    if actual_size != EXPECTED_FILE_SIZE:
        raise ValueError(
            f"File size mismatch! Expected {EXPECTED_FILE_SIZE} bytes, got {actual_size}. Aborting."
        )

    actual_sha256 = compute_sha256(raw_bytes)
    if actual_sha256 != EXPECTED_SHA256:
        raise ValueError(
            f"SHA-256 mismatch! Expected {EXPECTED_SHA256}, got {actual_sha256}. Aborting."
        )

    text = raw_bytes.decode("cp1252")
    rows = list(csv.reader(StringIO(text)))
    if not rows:
        raise ValueError("CSV file is empty.")

    headers = rows[0]
    if headers != EXPECTED_HEADERS:
        raise ValueError(
            f"CSV headers do not match RA2019_A52.csv.\n"
            f"Expected: {EXPECTED_HEADERS}\nFound:    {headers}"
        )

    data_rows = rows[1:]
    if len(data_rows) != EXPECTED_ROW_COUNT:
        raise ValueError(
            f"Expected {EXPECTED_ROW_COUNT} data rows, found {len(data_rows)}."
        )

    records: list[dict[str, Any]] = []
    for row_num, row in enumerate(data_rows, start=1):
        if len(row) != len(EXPECTED_HEADERS):
            raise ValueError(f"Row {row_num} has {len(row)} columns (expected {len(EXPECTED_HEADERS)}).")

        # Preserve original CSV strings verbatim (never silently trim)
        source_state = row[0]
        district_raw = row[1]
        police_station_raw = parse_optional_raw_text(row[2])
        road_number_raw = row[3]
        location_name_raw = row[4]
        chainage_start_raw = parse_optional_raw_text(row[5])
        chainage_end_raw = parse_optional_raw_text(row[6])

        # Normalized query fields
        state_trimmed = source_state.strip()
        canonical_state = STATE_CANONICAL_MAP.get(state_trimmed, state_trimmed)
        district_norm = district_raw.strip()
        police_station_norm = (
            re.sub(r"\s+", " ", police_station_raw.strip())
            if police_station_raw is not None
            else None
        )
        road_number_norm = normalize_road_number(road_number_raw)
        location_name_norm = re.sub(r"\s+", " ", location_name_raw.strip())

        a16 = parse_optional_int(row[7])
        a17 = parse_optional_int(row[8])
        a18 = parse_optional_int(row[9])
        a_total = parse_optional_int(row[10])

        f16 = parse_optional_int(row[11])
        f17 = parse_optional_int(row[12])
        f18 = parse_optional_int(row[13])
        f_total = parse_optional_int(row[14])

        acc_mismatch = (
            None not in (a16, a17, a18, a_total)
            and (a16 + a17 + a18) != a_total
        )
        fat_mismatch = (
            None not in (f16, f17, f18, f_total)
            and (f16 + f17 + f18) != f_total
        )
        chainage_note = has_chainage_anomaly(chainage_start_raw, chainage_end_raw)
        geo_precision = (
            "chainage"
            if (chainage_start_raw is not None or chainage_end_raw is not None)
            else "location_name"
        )

        records.append(
            {
                "id": uuid.uuid4(),
                "source_row_number": row_num,
                "country": "India",
                "source_state": source_state,
                "district_raw": district_raw,
                "police_station_raw": police_station_raw,
                "road_number_raw": road_number_raw,
                "location_name_raw": location_name_raw,
                "chainage_start_raw": chainage_start_raw,
                "chainage_end_raw": chainage_end_raw,
                "state": canonical_state,
                "district_traffic_unit": district_norm,
                "police_station": police_station_norm,
                "road_number_normalized": road_number_norm,
                "location_name": location_name_norm,
                "accidents_2016": a16,
                "accidents_2017": a17,
                "accidents_2018": a18,
                "accidents_total_reported": a_total,
                "fatalities_2016": f16,
                "fatalities_2017": f17,
                "fatalities_2018": f18,
                "fatalities_total_reported": f_total,
                "has_accident_sum_mismatch": acc_mismatch,
                "has_fatality_sum_mismatch": fat_mismatch,
                "has_chainage_format_note": chainage_note,
                "geographic_precision": geo_precision,
                "assessment_period": ASSESSMENT_PERIOD,
            }
        )

    return actual_size, actual_sha256, records


def validate_records(records: list[dict[str, Any]]) -> list[ValidationCheck]:
    tn_rows = [r for r in records if r["state"] == "Tamil Nadu"]
    source_states = {r["source_state"] for r in records}
    canonical_states = {r["state"] for r in records}
    tn_acc_sum = sum(r["accidents_total_reported"] or 0 for r in tn_rows)
    tn_fat_sum = sum(r["fatalities_total_reported"] or 0 for r in tn_rows)
    acc_mismatches = sum(1 for r in records if r["has_accident_sum_mismatch"])
    fat_mismatches = sum(1 for r in records if r["has_fatality_sum_mismatch"])
    row_nums = [r["source_row_number"] for r in records]
    ps_nulls = sum(1 for r in records if r["police_station_raw"] is None)
    ch_start_nulls = sum(1 for r in records if r["chainage_start_raw"] is None)
    a17_nulls = sum(1 for r in records if r["accidents_2017"] is None)
    a18_nulls = sum(1 for r in records if r["accidents_2018"] is None)
    valid_prec = all(r["geographic_precision"] in {"chainage", "location_name"} for r in records)
    no_coords = all(
        "latitude" not in r and "longitude" not in r and "geom" not in r
        for r in records
    )

    return [
        ValidationCheck(
            "Total record count == 273",
            len(records) == 273,
            f"found {len(records)}",
        ),
        ValidationCheck(
            "Distinct source states == 30",
            len(source_states) == 30 and len(canonical_states) == 30,
            f"source={len(source_states)}, canonical={len(canonical_states)}",
        ),
        ValidationCheck(
            "Tamil Nadu records == 10",
            len(tn_rows) == 10,
            f"found {len(tn_rows)}",
        ),
        ValidationCheck(
            "Tamil Nadu total accidents == 2,502",
            tn_acc_sum == 2502 and all(not r["has_accident_sum_mismatch"] for r in tn_rows),
            f"sum={tn_acc_sum}",
        ),
        ValidationCheck(
            "Tamil Nadu total fatalities == 606",
            tn_fat_sum == 606 and all(not r["has_fatality_sum_mismatch"] for r in tn_rows),
            f"sum={tn_fat_sum}",
        ),
        ValidationCheck(
            "Accident sum mismatches == 9",
            acc_mismatches == 9,
            f"found {acc_mismatches}",
        ),
        ValidationCheck(
            "Fatality sum mismatches == 8",
            fat_mismatches == 8,
            f"found {fat_mismatches}",
        ),
        ValidationCheck(
            "Zero duplicate source_row_number identifiers",
            len(set(row_nums)) == len(row_nums) == 273,
            f"unique={len(set(row_nums))}",
        ),
        ValidationCheck(
            "Zero fabricated coordinates & valid geographic_precision",
            no_coords and valid_prec,
            f"no_coords={no_coords}, valid_precision={valid_prec}",
        ),
        ValidationCheck(
            "Missing NA values preserved as NULL",
            ps_nulls == 1 and ch_start_nulls == 13 and a17_nulls == 7 and a18_nulls == 18,
            f"ps_null={ps_nulls}, chainage_start_null={ch_start_nulls}, acc_2017_null={a17_nulls}, acc_2018_null={a18_nulls}",
        ),
    ]


def commit_to_database(
    records: list[dict[str, Any]],
    sha256: str,
    file_size: int,
) -> dict[str, Any]:
    """Idempotently register dataset_sources and upsert official_blackspots in one transaction."""
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))

    from sqlalchemy import select
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from app.db.models.accident import DatasetSource
    from app.db.models.blackspot import OfficialBlackspot
    from app.db.session import SessionLocal

    now = datetime.now(timezone.utc)
    notes = (
        f"Source file: RA2019_A52.csv ({file_size} bytes) | SHA-256: {sha256}. "
        "Official MoRTH top-ten highway blackspots (2016–2018), chainage/location-name precision ONLY "
        "(NO latitude, longitude, or PostGIS geometry; NOT individual accident records). "
        "Official note: Andaman & Nicobar Island, Dadra & Nagar Haveli, Daman & Diu, Lakshadweep, "
        "Puducherry, and Sikkim did not report information. "
        "NA values preserved as NULL. Reported totals preserved verbatim; "
        "9 accident sum mismatches (8 J&K, 1 UP) and 8 fatality sum mismatches (8 J&K) flagged separately. "
        "Licensing note: OGD portal page header references GODL India; resource JSON field_data_licence "
        "was null at inspection time — confirm exact license terms on source page before redistribution."
    )

    with SessionLocal() as db:
        try:
            dataset = db.execute(
                select(DatasetSource).where(
                    DatasetSource.name == DATASET_NAME,
                    DatasetSource.source_agency == DATASET_AGENCY,
                    DatasetSource.publication_year == DATASET_PUBLICATION_YEAR,
                )
            ).scalar_one_or_none()

            if dataset is None:
                dataset = DatasetSource(
                    name=DATASET_NAME,
                    original_title=DATASET_ORIGINAL_TITLE,
                    source_agency=DATASET_AGENCY,
                    source_url=DATASET_SOURCE_URL,
                    region_scope=DATASET_REGION,
                    data_granularity=DATASET_GRANULARITY,
                    publication_year=DATASET_PUBLICATION_YEAR,
                    available_fields=json.dumps(EXPECTED_HEADERS),
                    imported_at=now,
                    notes=notes,
                    is_verified=True,
                )
                db.add(dataset)
                db.flush()
                dataset_action = "created"
            else:
                dataset.original_title = DATASET_ORIGINAL_TITLE
                dataset.source_url = DATASET_SOURCE_URL
                dataset.available_fields = json.dumps(EXPECTED_HEADERS)
                dataset.imported_at = now
                dataset.notes = notes
                dataset.is_verified = True
                dataset_action = "updated"

            rows_to_upsert = [
                {
                    **rec,
                    "dataset_id": dataset.id,
                    "created_at": now,
                    "updated_at": now,
                }
                for rec in records
            ]

            insert_stmt = pg_insert(OfficialBlackspot).values(rows_to_upsert)
            upsert_stmt = insert_stmt.on_conflict_do_update(
                constraint="uq_official_blackspots_dataset_source_row",
                # Preserve existing `id` and `created_at` timestamps on conflict!
                set_={
                    "country": insert_stmt.excluded.country,
                    "source_state": insert_stmt.excluded.source_state,
                    "district_raw": insert_stmt.excluded.district_raw,
                    "police_station_raw": insert_stmt.excluded.police_station_raw,
                    "road_number_raw": insert_stmt.excluded.road_number_raw,
                    "location_name_raw": insert_stmt.excluded.location_name_raw,
                    "chainage_start_raw": insert_stmt.excluded.chainage_start_raw,
                    "chainage_end_raw": insert_stmt.excluded.chainage_end_raw,
                    "state": insert_stmt.excluded.state,
                    "district_traffic_unit": insert_stmt.excluded.district_traffic_unit,
                    "police_station": insert_stmt.excluded.police_station,
                    "road_number_normalized": insert_stmt.excluded.road_number_normalized,
                    "location_name": insert_stmt.excluded.location_name,
                    "accidents_2016": insert_stmt.excluded.accidents_2016,
                    "accidents_2017": insert_stmt.excluded.accidents_2017,
                    "accidents_2018": insert_stmt.excluded.accidents_2018,
                    "accidents_total_reported": insert_stmt.excluded.accidents_total_reported,
                    "fatalities_2016": insert_stmt.excluded.fatalities_2016,
                    "fatalities_2017": insert_stmt.excluded.fatalities_2017,
                    "fatalities_2018": insert_stmt.excluded.fatalities_2018,
                    "fatalities_total_reported": insert_stmt.excluded.fatalities_total_reported,
                    "has_accident_sum_mismatch": insert_stmt.excluded.has_accident_sum_mismatch,
                    "has_fatality_sum_mismatch": insert_stmt.excluded.has_fatality_sum_mismatch,
                    "has_chainage_format_note": insert_stmt.excluded.has_chainage_format_note,
                    "geographic_precision": insert_stmt.excluded.geographic_precision,
                    "assessment_period": insert_stmt.excluded.assessment_period,
                    "updated_at": now,
                },
            )
            db.execute(upsert_stmt)
            db.commit()
            return {
                "dataset_id": str(dataset.id),
                "dataset_action": dataset_action,
                "rows_upserted": len(rows_to_upsert),
            }
        except Exception:
            db.rollback()
            raise


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate and import official MoRTH RA2019_A52.csv into official_blackspots."
    )
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV_PATH, help="Path to RA2019_A52.csv.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Validate only; zero database writes (default).",
    )
    mode.add_argument(
        "--commit",
        action="store_true",
        help="Explicitly commit verified records to PostgreSQL in a single transaction.",
    )
    args = parser.parse_args()

    print("=== MoRTH Official Blackspots Import Pipeline (2016–2018) ===")
    print(f"Mode: {'COMMIT (database write enabled)' if args.commit else 'DRY-RUN (read-only, zero DB writes)'}")
    print(f"CSV:  {args.csv}")

    file_size, sha256, records = load_and_normalize(args.csv)
    print(f"FILE SIZE VERIFIED: {file_size} bytes")
    print(f"SHA-256 VERIFIED:   {sha256}")
    print(f"HEADERS VERIFIED:   {len(EXPECTED_HEADERS)} exact columns match")

    checks = validate_records(records)
    print("\n=== VALIDATION CHECKS ===")
    all_passed = True
    for chk in checks:
        tag = "PASS" if chk.passed else "FAIL"
        if not chk.passed:
            all_passed = False
        print(f"  [{tag}] {chk.name} -> {chk.detail}")

    if not all_passed:
        print("\nABORTING: One or more validation checks failed. Zero database writes performed.")
        return 1

    print("\n=== SAMPLE NORMALIZED RECORDS ===")
    for target_row in [185, 190, 193, 42, 31]:
        rec = next((r for r in records if r["source_row_number"] == target_row), None)
        if rec:
            preview = {k: (str(v) if isinstance(v, uuid.UUID) else v) for k, v in rec.items()}
            print(f"  Row {target_row}: {preview}")

    print("\n=== SUMMARY COUNTS ===")
    print(f"  Total records:       {len(records)}")
    print(f"  precision=chainage:  {sum(1 for r in records if r['geographic_precision'] == 'chainage')}")
    print(f"  precision=loc_name:  {sum(1 for r in records if r['geographic_precision'] == 'location_name')}")
    print(f"  chainage_notes:      {sum(1 for r in records if r['has_chainage_format_note'])}")

    if not args.commit:
        print("\nDRY-RUN COMPLETE: 273 records validated. Zero database writes occurred.")
        return 0

    result = commit_to_database(records, sha256, file_size)
    print("\n=== DATABASE COMMIT COMPLETE ===")
    print(f"  dataset_id:     {result['dataset_id']}")
    print(f"  dataset_action: {result['dataset_action']}")
    print(f"  rows_upserted:  {result['rows_upserted']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
