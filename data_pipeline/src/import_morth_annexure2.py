"""Production-quality, idempotent import pipeline for MoRTH Transport_2024_Annexure_2.csv.

Safety & integrity:
- Defaults strictly to --dry-run (pass --commit explicitly to write to PostgreSQL).
- Verifies exact SHA-256 checksum and all 17 expected CSV column headers.
- Unpivots 37 wide rows into 148 normalized long-format rows (144 States/UTs + 4 Total).
- Runs all 10 data reconciliation checks before any database write.
- Uses PostgreSQL ON CONFLICT (uq_state_annual_statistics_dataset_state_year) DO UPDATE
  while preserving existing row IDs and created_at timestamps.
- Never invents missing source URLs or converts legitimate zero values to NULL.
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
import sys
from typing import Any
import uuid

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = REPO_ROOT / "backend"
DEFAULT_CSV_PATH = REPO_ROOT / "data_pipeline" / "raw" / "Transport_2024_Annexure_2.csv"

EXPECTED_SHA256 = "fdfa67d0a031e5494178ed409ae41fb3be8063ca97f4ac8a1486de3020eab6c7"

EXPECTED_HEADERS = [
    "Sl. No.",
    "State/UT",
    "State / UT - wise Total Number of Road Accidents during - 2021",
    "State / UT - wise Total Number of Road Accidents during - 2022",
    "State / UT - wise Total Number of Road Accidents during - 2023",
    "State / UT - wise Total Number of Road Accidents during - 2024 - Number",
    "State / UT - wise Total Number of Road Accidents during - 2024 - Rank",
    "Share of States / UTs in Total Number of Road Accidents - 2021",
    "Share of States / UTs in Total Number of Road Accidents - 2022",
    "Share of States / UTs in Total Number of Road Accidents - 2023",
    "Share of States / UTs in Total Number of Road Accidents - 2024",
    "Total Number of Accidents Per Lakh Population - 2021",
    "Total Number of Accidents Per Lakh Population - 2022",
    "Total Number of Accidents Per Lakh Population - 2023",
    "Total Number of Accidents Per Lakh Population - 2024",
    "Total Number of Road Accidents per 10,000 Vehicles - 2022",
    "Total Number of Road Accidents per 10,000 Km of Roads - 2022 (P)",
]

YEARS = (2021, 2022, 2023, 2024)
MISSING_TOKENS = frozenset({"", "na", "n/a", "-"})

ACCIDENT_COL_BY_YEAR = {
    2021: "State / UT - wise Total Number of Road Accidents during - 2021",
    2022: "State / UT - wise Total Number of Road Accidents during - 2022",
    2023: "State / UT - wise Total Number of Road Accidents during - 2023",
    2024: "State / UT - wise Total Number of Road Accidents during - 2024 - Number",
}

DATASET_NAME = "MoRTH Road Accidents in India — Annexure 2 (2024)"
DATASET_ORIGINAL_TITLE = (
    "State/UT-wise Total Number of Road Accidents, Share, and Exposure Rates (2021–2024)"
)
DATASET_AGENCY = "Ministry of Road Transport and Highways (TRW), Government of India"
DATASET_PUBLICATION_YEAR = 2024
DATASET_REGION = "India"
DATASET_GRANULARITY = "state"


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


def parse_optional_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    cleaned = raw.strip()
    if cleaned.lower() in MISSING_TOKENS:
        return None
    return float(cleaned.replace(",", ""))


def load_and_normalize(csv_path: Path) -> tuple[str, list[dict[str, Any]]]:
    """Read CSV, verify SHA-256 & headers, and unpivot into 148 normalized records."""
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    raw_bytes = csv_path.read_bytes()
    actual_sha256 = compute_sha256(raw_bytes)
    if actual_sha256 != EXPECTED_SHA256:
        raise ValueError(
            f"SHA-256 mismatch! Expected {EXPECTED_SHA256}, got {actual_sha256}. Aborting."
        )

    text = raw_bytes.decode("utf-8-sig")
    reader = csv.DictReader(StringIO(text))
    headers = reader.fieldnames or []
    if headers != EXPECTED_HEADERS:
        raise ValueError(
            f"CSV headers do not match expected MoRTH Annexure 2 structure.\n"
            f"Expected: {EXPECTED_HEADERS}\nFound:    {headers}"
        )

    rows = list(reader)
    if len(rows) != 37:
        raise ValueError(f"Expected 37 CSV data rows, found {len(rows)}.")

    normalized: list[dict[str, Any]] = []
    for raw_row in rows:
        sl_no = (raw_row["Sl. No."] or "").strip()
        state_name = (raw_row["State/UT"] or "").strip()
        is_total = state_name == "Total"

        for year in YEARS:
            accidents = parse_optional_int(raw_row[ACCIDENT_COL_BY_YEAR[year]])
            rank_2024 = (
                parse_optional_int(
                    raw_row["State / UT - wise Total Number of Road Accidents during - 2024 - Rank"]
                )
                if year == 2024
                else None
            )
            share_pct = parse_optional_float(
                raw_row[f"Share of States / UTs in Total Number of Road Accidents - {year}"]
            )
            per_lakh_pop = parse_optional_float(
                raw_row[f"Total Number of Accidents Per Lakh Population - {year}"]
            )
            per_10k_veh = (
                parse_optional_float(
                    raw_row["Total Number of Road Accidents per 10,000 Vehicles - 2022"]
                )
                if year == 2022
                else None
            )
            per_10k_km = (
                parse_optional_float(
                    raw_row["Total Number of Road Accidents per 10,000 Km of Roads - 2022 (P)"]
                )
                if year == 2022
                else None
            )

            normalized.append(
                {
                    "id": uuid.uuid4(),
                    "source_sl_no": sl_no or None,
                    "country": "India",
                    "state": state_name,
                    "year": year,
                    "is_national_total": is_total,
                    "total_accidents": accidents,
                    "national_rank": rank_2024,
                    "share_of_total_pct": share_pct,
                    "accidents_per_lakh_population": per_lakh_pop,
                    "accidents_per_10k_vehicles": per_10k_veh,
                    "accidents_per_10k_km_roads": per_10k_km,
                    "roads_rate_is_provisional": (year == 2022),
                }
            )

    return actual_sha256, normalized


def validate_normalized(records: list[dict[str, Any]]) -> list[ValidationCheck]:
    """Execute all 10 mandatory reconciliation checks before any database write."""
    checks: list[ValidationCheck] = []

    state_records = [r for r in records if not r["is_national_total"]]
    total_records = [r for r in records if r["is_national_total"]]

    checks.append(
        ValidationCheck(
            "1. Total normalized records == 148",
            len(records) == 148,
            f"found {len(records)}",
        )
    )
    checks.append(
        ValidationCheck(
            "2. State/UT records == 144",
            len(state_records) == 144,
            f"found {len(state_records)}",
        )
    )
    checks.append(
        ValidationCheck(
            "3. National-total records == 4",
            len(total_records) == 4,
            f"found {len(total_records)}",
        )
    )

    year_counts_ok = True
    year_detail_parts: list[str] = []
    for yr in YEARS:
        ys = [r for r in state_records if r["year"] == yr]
        yt = [r for r in total_records if r["year"] == yr]
        ok = len(ys) == 36 and len(yt) == 1
        if not ok:
            year_counts_ok = False
        year_detail_parts.append(f"{yr}: {len(ys)} states + {len(yt)} total")
    checks.append(
        ValidationCheck(
            "4. Each year has 36 States/UTs + 1 Total row",
            year_counts_ok,
            "; ".join(year_detail_parts),
        )
    )

    sum_ok = True
    sum_parts: list[str] = []
    for yr in YEARS:
        state_sum = sum(r["total_accidents"] or 0 for r in state_records if r["year"] == yr)
        total_val = next(r["total_accidents"] for r in total_records if r["year"] == yr)
        if state_sum != total_val:
            sum_ok = False
        sum_parts.append(f"{yr}: sum={state_sum:,} vs total={total_val:,}")
    checks.append(
        ValidationCheck(
            "5. State accident sums match Total row exactly",
            sum_ok,
            "; ".join(sum_parts),
        )
    )

    share_ok = True
    share_parts: list[str] = []
    for yr in YEARS:
        share_sum = round(
            sum(r["share_of_total_pct"] or 0.0 for r in state_records if r["year"] == yr),
            2,
        )
        if abs(share_sum - 100.0) > 0.5:
            share_ok = False
        share_parts.append(f"{yr}: {share_sum:.1f}%")
    checks.append(
        ValidationCheck(
            "6. Share percentages reconcile within ±0.5 pp",
            share_ok,
            "; ".join(share_parts),
        )
    )

    ranks_2024 = sorted(
        r["national_rank"]
        for r in state_records
        if r["year"] == 2024 and r["national_rank"] is not None
    )
    checks.append(
        ValidationCheck(
            "7. 2024 ranks contain exact integers 1–36",
            ranks_2024 == list(range(1, 37)),
            f"count={len(ranks_2024)}, min={ranks_2024[0] if ranks_2024 else None}, max={ranks_2024[-1] if ranks_2024 else None}",
        )
    )

    ladakh_2022 = next(
        r for r in state_records if r["state"] == "Ladakh" and r["year"] == 2022
    )
    checks.append(
        ValidationCheck(
            "8. Ladakh 2022 vehicle rate remains NULL",
            ladakh_2022["accidents_per_10k_vehicles"] is None,
            f"value={ladakh_2022['accidents_per_10k_vehicles']!r}",
        )
    )

    lak_2024 = next(
        r for r in state_records if r["state"] == "Lakshadweep" and r["year"] == 2024
    )
    checks.append(
        ValidationCheck(
            "9. Lakshadweep 2024 accident count remains 0",
            lak_2024["total_accidents"] == 0,
            f"value={lak_2024['total_accidents']!r}",
        )
    )

    total_2024 = next(r for r in total_records if r["year"] == 2024)
    checks.append(
        ValidationCheck(
            "10. Total 2024 national rank remains NULL",
            total_2024["national_rank"] is None,
            f"value={total_2024['national_rank']!r}",
        )
    )

    return checks


def commit_to_database(
    records: list[dict[str, Any]],
    sha256: str,
    *,
    source_url: str | None,
) -> dict[str, Any]:
    """Idempotently register dataset_sources and upsert state_annual_statistics."""
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))

    from sqlalchemy import select
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from app.db.models.accident import DatasetSource
    from app.db.models.state_stats import StateAnnualStatistic
    from app.db.session import SessionLocal

    now = datetime.now(timezone.utc)
    notes = (
        f"Source file: Transport_2024_Annexure_2.csv | SHA-256: {sha256}. "
        "Contains annual state/UT-level accident counts (2021–2024), % shares, "
        "exposure rates (per lakh population, 2022 per 10,000 vehicles, provisional 2022 (P) per 10,000 km roads), "
        "and 2024 rankings. Contains NO fatalities, injuries, districts, timestamps, or GPS coordinates. "
        "NA preserved as NULL (Ladakh 2022 vehicles rate, Total 2024 rank). "
        "Lakshadweep 2024 = 0 preserved. Four All-India Total rows stored with is_national_total=true."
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
                    source_url=source_url,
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
                dataset.source_url = source_url or dataset.source_url
                dataset.available_fields = json.dumps(EXPECTED_HEADERS)
                dataset.imported_at = now
                dataset.notes = notes
                dataset.is_verified = True
                dataset_action = "updated"

            rows_to_upsert = [
                {
                    "id": rec["id"],
                    "dataset_id": dataset.id,
                    "source_sl_no": rec["source_sl_no"],
                    "country": rec["country"],
                    "state": rec["state"],
                    "year": rec["year"],
                    "is_national_total": rec["is_national_total"],
                    "total_accidents": rec["total_accidents"],
                    "national_rank": rec["national_rank"],
                    "share_of_total_pct": rec["share_of_total_pct"],
                    "accidents_per_lakh_population": rec["accidents_per_lakh_population"],
                    "accidents_per_10k_vehicles": rec["accidents_per_10k_vehicles"],
                    "accidents_per_10k_km_roads": rec["accidents_per_10k_km_roads"],
                    "roads_rate_is_provisional": rec["roads_rate_is_provisional"],
                    "created_at": now,
                    "updated_at": now,
                }
                for rec in records
            ]

            insert_stmt = pg_insert(StateAnnualStatistic).values(rows_to_upsert)
            upsert_stmt = insert_stmt.on_conflict_do_update(
                constraint="uq_state_annual_statistics_dataset_state_year",
                # Preserve existing `id` and `created_at` on conflict!
                set_={
                    "source_sl_no": insert_stmt.excluded.source_sl_no,
                    "country": insert_stmt.excluded.country,
                    "is_national_total": insert_stmt.excluded.is_national_total,
                    "total_accidents": insert_stmt.excluded.total_accidents,
                    "national_rank": insert_stmt.excluded.national_rank,
                    "share_of_total_pct": insert_stmt.excluded.share_of_total_pct,
                    "accidents_per_lakh_population": insert_stmt.excluded.accidents_per_lakh_population,
                    "accidents_per_10k_vehicles": insert_stmt.excluded.accidents_per_10k_vehicles,
                    "accidents_per_10k_km_roads": insert_stmt.excluded.accidents_per_10k_km_roads,
                    "roads_rate_is_provisional": insert_stmt.excluded.roads_rate_is_provisional,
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


def print_sample(records: list[dict[str, Any]], state: str, year: int) -> None:
    rec = next((r for r in records if r["state"] == state and r["year"] == year), None)
    if rec:
        preview = {k: (str(v) if isinstance(v, uuid.UUID) else v) for k, v in rec.items()}
        print(f"  {state} ({year}): {preview}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Normalize and import MoRTH Transport_2024_Annexure_2.csv into state_annual_statistics."
    )
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV_PATH, help="Path to source CSV.")
    parser.add_argument("--source-url", type=str, default=None, help="Verified original OGD/data.gov.in URL.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", default=True, help="Validate only; no database writes (default).")
    mode.add_argument("--commit", action="store_true", help="Commit verified records to PostgreSQL.")
    args = parser.parse_args()

    print("=== MoRTH Annexure 2 Import Pipeline ===")
    print(f"Mode: {'COMMIT (database write enabled)' if args.commit else 'DRY-RUN (read-only, zero DB writes)'}")
    print(f"CSV:  {args.csv}")
    print(f"Source URL configured: {args.source_url if args.source_url else 'NOT SET (supply --source-url before commit)'}")

    sha256, records = load_and_normalize(args.csv)
    print(f"\nSHA-256 VERIFIED: {sha256}")
    print(f"HEADERS VERIFIED: {len(EXPECTED_HEADERS)} exact columns match")

    checks = validate_normalized(records)
    print("\n=== VALIDATION CHECKS ===")
    all_passed = True
    for chk in checks:
        status = "PASS" if chk.passed else "FAIL"
        if not chk.passed:
            all_passed = False
        print(f"  [{status}] {chk.name} -> {chk.detail}")

    if not all_passed:
        print("\nABORTING: One or more validation checks failed. Zero database writes performed.")
        return 1

    print("\n=== SAMPLE NORMALIZED RECORDS ===")
    for st, yr in [
        ("Tamil Nadu", 2021),
        ("Tamil Nadu", 2022),
        ("Tamil Nadu", 2023),
        ("Tamil Nadu", 2024),
        ("Ladakh", 2022),
        ("Lakshadweep", 2024),
        ("Total", 2024),
    ]:
        print_sample(records, st, yr)

    if not args.commit:
        print("\nDRY-RUN COMPLETE: 148 normalized records validated. Zero database writes occurred.")
        return 0

    result = commit_to_database(records, sha256, source_url=args.source_url)
    print("\n=== DATABASE COMMIT COMPLETE ===")
    print(f"  dataset_id:     {result['dataset_id']}")
    print(f"  dataset_action: {result['dataset_action']}")
    print(f"  rows_upserted:  {result['rows_upserted']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
