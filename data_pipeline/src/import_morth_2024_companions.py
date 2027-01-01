"""Idempotent ETL pipeline for the seven validated MoRTH 2024 companion CSV datasets.

Targets ONLY the three approved non-spatial companion tables and dataset_sources:
- state_annual_casualties:
    - Transport_2024_Annexure_3.csv  (Persons Killed, 2021-2024; killed_* cols only)
    - Transport_2024_Annexure_4.csv  (Persons Injured, 2021-2024; injured_* cols only)
    - Transport_2024_Annexure_6.csv  (Severity Index, 2021-2024; severity_* cols only)
- state_annual_road_category_stats:
    - Transport_2024_Annexure_10.csv (National Highways killed, 2021-2024)
    - Transport_2024_Annexure_15.csv (State Highways killed, 2021-2024)
    - Transport_2024_Annexure_19.csv (Other Roads fatal/acc/killed/injured, 2021-2024)
- state_urban_rural_statistics:
    - Transport_2024_Annexure_39.csv (Urban/Rural/Total breakdown, 2024)

Safety & integrity guarantees:
- Defaults strictly to --dry-run (zero DB writes unless --commit is explicitly passed).
- Reuses existing backend SQLAlchemy ORM models and SessionLocal (no duplicate models).
- Verifies exact SHA-256 checksum, UTF-8-SIG encoding, headers, and row counts per CSV.
- Preserves legitimate zeros (0 / 0.0), maps literal 'NA' to SQL NULL, preserves 2022 (P)
  provisional flags, and preserves 'National Average' verbatim in severity_source_label.
- Enforces independent source ownership in state_annual_casualties: each dataset updates
  ONLY its own owned columns and source FK on conflict, preserving id, created_at, and all
  sibling dataset columns.
- Duplicate checksum detection warns during ETL without globally blocking distinct resources.
- Never invents source_url, district-level precision, incident rows, or GPS coordinates.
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
RAW_DIR = REPO_ROOT / "data_pipeline" / "raw"
BACKEND_DIR = REPO_ROOT / "backend"

YEARS = (2021, 2022, 2023, 2024)
EDITION_YEAR = 2024
MISSING_TOKENS = frozenset({"", "na", "n/a"})
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")

DATASET_AGENCY = "Ministry of Road Transport and Highways (TRW), Government of India"
DATASET_REGION = "India"
DATASET_GRANULARITY = "state"


@dataclass(frozen=True)
class DatasetSpec:
    key: str
    filename: str
    expected_sha256: str
    expected_headers: tuple[str, ...]
    expected_csv_rows: int
    target_table: str
    name: str
    original_title: str
    resource_id: str
    source_updated_at: str
    notes_extra: str


A3_HEADERS = (
    "Sl. No.",
    "State/UT",
    "State / UT - wise Total Number of Persons Killed in Road Accidents during - 2021",
    "State / UT - wise Total Number of Persons Killed in Road Accidents during - 2022",
    "State / UT - wise Total Number of Persons Killed in Road Accidents during - 2023",
    "State / UT - wise Total Number of Persons Killed in Road Accidents during - 2024 - Number",
    "State / UT - wise Total Number of Persons Killed in Road Accidents during - 2024 - Rank",
    "Share of States / UTs in Total Number of Persons Killed in Road Accidents - 2021",
    "Share of States / UTs in Total Number of Persons Killed in Road Accidents - 2022",
    "Share of States / UTs in Total Number of Persons Killed in Road Accidents - 2023",
    "Share of States / UTs in Total Number of Persons Killed in Road Accidents - 2024",
    "Total Number of Persons Killed in Road Accidents Per Lakh Population - 2021",
    "Total Number of Persons Killed in Road Accidents Per Lakh Population - 2022",
    "Total Number of Persons Killed in Road Accidents Per Lakh Population - 2023",
    "Total Number of Persons Killed in Road Accidents Per Lakh Population - 2024",
    "Total Number of Persons Killed in Road Accidents per 10,000 Vehicles - 2022",
    "Total Number of Persons Killed in Road Accidents per 10,000 Km of Roads - 2022 (P)",
)

A4_HEADERS = (
    "Sl. No.",
    "State/UT",
    "State / UT - wise Total Number of Persons Injured in Road Accidents during - 2021",
    "State / UT - wise Total Number of Persons Injured in Road Accidents during - 2022",
    "State / UT - wise Total Number of Persons Injured in Road Accidents during - 2023",
    "State / UT - wise Total Number of Persons Injured in Road Accidents during - 2024 - Number",
    "State / UT - wise Total Number of Persons Injured in Road Accidents during - 2024 - Rank",
    "Share of States / UTs in Total Number of Persons Injured in Road Accidents - 2021",
    "Share of States / UTs in Total Number of Persons Injured in Road Accidents - 2022",
    "Share of States / UTs in Total Number of Persons Injured in Road Accidents - 2023",
    "Share of States / UTs in Total Number of Persons Injured in Road Accidents - 2024",
    "Total Number of Persons Injured in Road Accidents Per Lakh Population - 2021",
    "Total Number of Persons Injured in Road Accidents Per Lakh Population - 2022",
    "Total Number of Persons Injured in Road Accidents Per Lakh Population - 2023",
    "Total Number of Persons Injured in Road Accidents Per Lakh Population - 2024",
    "Total Number of Persons injured in Road Accidents per 10,000 Vehicles - 2022",
    "Total Number of Persons injured in Road Accidents per 10,000 Km of Roads - 2022 (P)",
)

SIMPLE_7_HEADERS = (
    "Sl. No.",
    "State/UT",
    "2021",
    "2022",
    "2023",
    "2024 - Number",
    "2024 - Rank",
)

A19_HEADERS = (
    "Sl. No.",
    "State/UT",
    "Fatal Accidents - 2021",
    "Fatal Accidents - 2022",
    "Fatal Accidents - 2023",
    "Fatal Accidents - 2024",
    "Accidents - 2021",
    "Accidents - 2022",
    "Accidents - 2023",
    "Accidents - 2024 - Number",
    "Accidents - 2024 - Rank",
    "Killed - 2021",
    "Killed - 2022",
    "Killed - 2023",
    "Killed - 2024 - Number",
    "Killed - 2024 - Rank",
    "Injured - 2021",
    "Injured - 2022",
    "Injured - 2023",
    "Injured - 2024 - Number",
    "Injured - 2024 - Rank",
)

A39_HEADERS = (
    "Sl. No.",
    "State/UT",
    "Urban - Total Accidents",
    "Urban - Persons Killed",
    "Urban - Persons Injured - Grievously Injured",
    "Urban - Persons Injured - Minor Injury",
    "Urban - Persons Injured - Total Injured",
    "Rural - Total Accidents",
    "Rural - Persons Killed",
    "Rural - Persons Injured - Grievously Injured",
    "Rural - Persons Injured - Minor Injury",
    "Rural - Persons Injured - Total Injured",
    "Total - Total Accidents",
    "Total - Persons Killed",
    "Total - Persons Injured - Grievously Injured",
    "Total - Persons Injured - Minor Injury",
    "Total - Persons Injured - Total Injured",
)

DATASET_SPECS: dict[str, DatasetSpec] = {
    "annexure3": DatasetSpec(
        key="annexure3",
        filename="Transport_2024_Annexure_3.csv",
        expected_sha256="3c6a85b14d2a965b90a018c50f5b80da7a7045b7a227a2f17c75b058b3bb4275",
        expected_headers=A3_HEADERS,
        expected_csv_rows=37,
        target_table="state_annual_casualties",
        name="MoRTH Road Accidents in India — Annexure 3: Persons Killed (2024)",
        original_title=(
            "State/UT-wise Number of Persons Killed in Road Accidents in India from 2021 to 2024"
        ),
        resource_id="c3af8cc2-5861-46fd-9a28-2e2075402ca6",
        source_updated_at="2026-06-29T11:56:18Z",
        notes_extra=(
            "Owns killed_* columns in state_annual_casualties only (edition_year=2024). "
            "2022 road-length rate is provisional (killed_roads_rate_is_provisional=true). "
            "NA stored as NULL (Ladakh shares/rates, Total 2024 rank). Zeros preserved verbatim. "
            "No district-level rows, incident records, or GPS coordinates."
        ),
    ),
    "annexure4": DatasetSpec(
        key="annexure4",
        filename="Transport_2024_Annexure_4.csv",
        expected_sha256="83134b56385f31aa3b14019c50f2037208deb362aef221ce68dcaaf554f2aa76",
        expected_headers=A4_HEADERS,
        expected_csv_rows=37,
        target_table="state_annual_casualties",
        name="MoRTH Road Accidents in India — Annexure 4: Persons Injured (2024)",
        original_title=(
            "State/UT-wise Number of Persons Injured in Road Accidents in India from 2021 to 2024"
        ),
        resource_id="69e505c6-bcb4-40ac-b7f4-7f114ed3e586",
        source_updated_at="2026-06-29T11:56:41Z",
        notes_extra=(
            "Owns injured_* columns in state_annual_casualties only (edition_year=2024). "
            "2022 road-length rate is provisional (injured_roads_rate_is_provisional=true). "
            "NA stored as NULL (Ladakh shares/rates, Total 2024 rank). Zeros preserved verbatim. "
            "No district-level rows, incident records, or GPS coordinates."
        ),
    ),
    "annexure6": DatasetSpec(
        key="annexure6",
        filename="Transport_2024_Annexure_6.csv",
        expected_sha256="6fe94692e02080b671a33675d6916d24e08ef58c86a321f519eafe4ad8eb9da9",
        expected_headers=SIMPLE_7_HEADERS,
        expected_csv_rows=37,
        target_table="state_annual_casualties",
        name="MoRTH Road Accidents in India — Annexure 6: Accident Severity (2024)",
        original_title=(
            "State/UT-wise Details of Severity of Road Accidents in India from 2021 to 2024"
        ),
        resource_id="6b3cde9d-132c-415d-9f56-89bc27ddfda5",
        source_updated_at="2026-06-29T11:57:27Z",
        notes_extra=(
            "Owns severity_* columns in state_annual_casualties only (edition_year=2024). "
            "Non-additive ratio (persons killed per 100 accidents): NEVER sum severity_index. "
            "Summary row labeled 'National Average' mapped to canonical state='Total' with "
            "severity_source_label='National Average'. Delhi 2021=26.3 and Lakshadweep 2024=0.0 "
            "preserved verbatim as published by MoRTH."
        ),
    ),
    "annexure10": DatasetSpec(
        key="annexure10",
        filename="Transport_2024_Annexure_10.csv",
        expected_sha256="ffbd57ca0f488155641351be57180b137ef4bae9864ba2b02fd141daf6f20e14",
        expected_headers=SIMPLE_7_HEADERS,
        expected_csv_rows=37,
        target_table="state_annual_road_category_stats",
        name="MoRTH Road Accidents in India — Annexure 10: National Highways Killed (2024)",
        original_title=(
            "State/UT-wise Number of Persons Killed in Road Accidents on National Highways from 2021 to 2024"
        ),
        resource_id="c7b25477-3d5c-4592-a03d-01252b624717",
        source_updated_at="2026-06-29T11:58:57Z",
        notes_extra=(
            "Stored as road_category='national_highway'. Extended columns (accidents/injured) "
            "remain NULL per schema check constraint. Identical 7-column header with Annexure 15; "
            "paired via domain invariants (NH>SH, Delhi/Chandigarh non-zero on NH), OGD upload "
            "order, and exact A10+A15+A19==A3 reconciliation."
        ),
    ),
    "annexure15": DatasetSpec(
        key="annexure15",
        filename="Transport_2024_Annexure_15.csv",
        expected_sha256="85f9d3537ad6d7f7657d3026b7f4b4121b86b750cdd1762f3fefac66e4e57eb7",
        expected_headers=SIMPLE_7_HEADERS,
        expected_csv_rows=37,
        target_table="state_annual_road_category_stats",
        name="MoRTH Road Accidents in India — Annexure 15: State Highways Killed (2024)",
        original_title=(
            "State/UT-wise Number of Persons Killed in Road Accidents on State Highways from 2021 to 2024"
        ),
        resource_id="89e7e7e5-6ba1-40fc-9465-643bdc26bb27",
        source_updated_at="2026-06-29T12:01:41Z",
        notes_extra=(
            "Stored as road_category='state_highway'. Extended columns (accidents/injured) "
            "remain NULL per schema check constraint. Identical 7-column header with Annexure 10; "
            "paired via domain invariants (Delhi=0 & Chandigarh=0 across 2021-2024), OGD upload "
            "order, and exact A10+A15+A19==A3 reconciliation."
        ),
    ),
    "annexure19": DatasetSpec(
        key="annexure19",
        filename="Transport_2024_Annexure_19.csv",
        expected_sha256="48096f6ad8d2139061a032db3b5c09ca8eed99bec7c58f90ace49b0a971cc14c",
        expected_headers=A19_HEADERS,
        expected_csv_rows=37,
        target_table="state_annual_road_category_stats",
        name="MoRTH Road Accidents in India — Annexure 19: Other Roads (2024)",
        original_title=(
            "State/UT-wise Number of Fatal Road Accidents, Total Road Accidents, Persons Killed "
            "and Injured on Other Roads from 2021 to 2024"
        ),
        resource_id="f7361f93-77ab-420c-a9a3-d4654b4d7d3a",
        source_updated_at="2026-06-29T12:03:11Z",
        notes_extra=(
            "Stored as road_category='other_roads' with fatal accidents, total accidents, "
            "persons killed, persons injured, and 2024 ranks. Zeros (Mizoram 2021, Lakshadweep) "
            "preserved verbatim."
        ),
    ),
    "annexure39": DatasetSpec(
        key="annexure39",
        filename="Transport_2024_Annexure_39.csv",
        expected_sha256="00b91a2b16b8e94b94c69da2acf851099f4424eb5c289f5aded16f89feaa55e7",
        expected_headers=A39_HEADERS,
        expected_csv_rows=37,
        target_table="state_urban_rural_statistics",
        name="MoRTH Road Accidents in India — Annexure 39: Urban & Rural Areas (2024)",
        original_title=(
            "State/UT-wise Number of Accidents, Persons Killed and Persons Injured in Road "
            "Accidents in Urban and Rural Areas during 2024"
        ),
        resource_id="7d4c13a0-f961-4b69-afcb-71e1e3031e89",
        source_updated_at="2026-06-29T12:18:46Z",
        notes_extra=(
            "Normalized into area_type IN ('urban','rural','total') for reporting year 2024. "
            "Preserves grievously_injured, minor_injured, and total_injured counts verbatim "
            "(including legitimate zeros for Lakshadweep, Tripura rural minor, Chandigarh rural)."
        ),
    ),
}

# Explicit column groups owned by each Annexure inside state_annual_casualties
CASUALTY_OWNED_COLS: dict[str, tuple[str, ...]] = {
    "annexure3": (
        "source_sl_no",
        "is_national_total",
        "total_killed",
        "killed_national_rank",
        "killed_share_pct",
        "killed_per_lakh_population",
        "killed_per_10k_vehicles",
        "killed_per_10k_km_roads",
        "killed_roads_rate_is_provisional",
    ),
    "annexure4": (
        "source_sl_no",
        "is_national_total",
        "total_injured",
        "injured_national_rank",
        "injured_share_pct",
        "injured_per_lakh_population",
        "injured_per_10k_vehicles",
        "injured_per_10k_km_roads",
        "injured_roads_rate_is_provisional",
    ),
    "annexure6": (
        "is_national_total",
        "severity_source_label",
        "severity_index",
        "severity_national_rank",
    ),
}

ROAD_CAT_COMPARE_COLS = (
    "source_sl_no",
    "is_national_total",
    "fatal_accidents",
    "total_accidents",
    "accidents_national_rank",
    "persons_killed",
    "killed_national_rank",
    "persons_injured",
    "injured_national_rank",
)

URBAN_RURAL_COMPARE_COLS = (
    "source_sl_no",
    "is_national_total",
    "total_accidents",
    "persons_killed",
    "grievously_injured",
    "minor_injured",
    "total_injured",
)


@dataclass
class ParsedDataset:
    spec: DatasetSpec
    sha256: str
    csv_row_count: int
    exact_csv_duplicates: int
    records: list[dict[str, Any]]
    rejected_rows: list[str]
    warnings: list[str]
    checks: list[tuple[str, bool, str]]


@dataclass
class DryRunPlan:
    dataset_key: str
    target_table: str
    dataset_action: str  # create | update | unchanged
    existing_dataset_id: str | None
    checksum_warning: str | None
    inserts: int
    updates: int
    unchanged: int
    rejected: int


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


def compute_sha256(raw_bytes: bytes) -> str:
    return hashlib.sha256(raw_bytes).hexdigest()


def parse_iso_utc(ts: str) -> datetime:
    return datetime.fromisoformat(ts.replace("Z", "+00:00"))


def read_and_verify_csv(spec: DatasetSpec, raw_dir: Path) -> tuple[str, list[dict[str, str]], int]:
    csv_path = raw_dir / spec.filename
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    raw_bytes = csv_path.read_bytes()
    actual_sha = compute_sha256(raw_bytes)
    if not SHA256_RE.match(actual_sha):
        raise ValueError(f"{spec.filename}: invalid SHA-256 format {actual_sha!r}")
    if actual_sha != spec.expected_sha256:
        raise ValueError(
            f"{spec.filename}: SHA-256 mismatch! Expected {spec.expected_sha256}, got {actual_sha}"
        )

    text = raw_bytes.decode("utf-8-sig")
    reader = csv.DictReader(StringIO(text))
    headers = tuple(reader.fieldnames or ())
    if headers != spec.expected_headers:
        raise ValueError(
            f"{spec.filename}: header mismatch.\n"
            f"Expected ({len(spec.expected_headers)}): {list(spec.expected_headers)}\n"
            f"Found    ({len(headers)}): {list(headers)}"
        )

    rows = list(reader)
    if len(rows) != spec.expected_csv_rows:
        raise ValueError(
            f"{spec.filename}: expected {spec.expected_csv_rows} rows, found {len(rows)}"
        )

    seen_rows: set[tuple[str, ...]] = set()
    dup_count = 0
    for r in rows:
        sig = tuple(r.get(h, "") for h in spec.expected_headers)
        if sig in seen_rows:
            dup_count += 1
        seen_rows.add(sig)

    return actual_sha, rows, dup_count


def normalize_annexure3(rows: list[dict[str, str]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        sl_no = r["Sl. No."].strip()
        state = r["State/UT"].strip()
        is_total = state == "Total"
        for yr in YEARS:
            cnt_col = (
                f"State / UT - wise Total Number of Persons Killed in Road Accidents during - {yr}"
                + (" - Number" if yr == 2024 else "")
            )
            out.append(
                {
                    "country": "India",
                    "state": state,
                    "year": yr,
                    "edition_year": EDITION_YEAR,
                    "source_sl_no": sl_no or None,
                    "is_national_total": is_total,
                    "total_killed": parse_optional_int(r[cnt_col]),
                    "killed_national_rank": (
                        parse_optional_int(
                            r[
                                "State / UT - wise Total Number of Persons Killed in Road Accidents during - 2024 - Rank"
                            ]
                        )
                        if yr == 2024
                        else None
                    ),
                    "killed_share_pct": parse_optional_float(
                        r[f"Share of States / UTs in Total Number of Persons Killed in Road Accidents - {yr}"]
                    ),
                    "killed_per_lakh_population": parse_optional_float(
                        r[f"Total Number of Persons Killed in Road Accidents Per Lakh Population - {yr}"]
                    ),
                    "killed_per_10k_vehicles": (
                        parse_optional_float(
                            r["Total Number of Persons Killed in Road Accidents per 10,000 Vehicles - 2022"]
                        )
                        if yr == 2022
                        else None
                    ),
                    "killed_per_10k_km_roads": (
                        parse_optional_float(
                            r["Total Number of Persons Killed in Road Accidents per 10,000 Km of Roads - 2022 (P)"]
                        )
                        if yr == 2022
                        else None
                    ),
                    "killed_roads_rate_is_provisional": (yr == 2022),
                }
            )
    return out


def normalize_annexure4(rows: list[dict[str, str]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        sl_no = r["Sl. No."].strip()
        state = r["State/UT"].strip()
        is_total = state == "Total"
        for yr in YEARS:
            cnt_col = (
                f"State / UT - wise Total Number of Persons Injured in Road Accidents during - {yr}"
                + (" - Number" if yr == 2024 else "")
            )
            out.append(
                {
                    "country": "India",
                    "state": state,
                    "year": yr,
                    "edition_year": EDITION_YEAR,
                    "source_sl_no": sl_no or None,
                    "is_national_total": is_total,
                    "total_injured": parse_optional_int(r[cnt_col]),
                    "injured_national_rank": (
                        parse_optional_int(
                            r[
                                "State / UT - wise Total Number of Persons Injured in Road Accidents during - 2024 - Rank"
                            ]
                        )
                        if yr == 2024
                        else None
                    ),
                    "injured_share_pct": parse_optional_float(
                        r[f"Share of States / UTs in Total Number of Persons Injured in Road Accidents - {yr}"]
                    ),
                    "injured_per_lakh_population": parse_optional_float(
                        r[f"Total Number of Persons Injured in Road Accidents Per Lakh Population - {yr}"]
                    ),
                    "injured_per_10k_vehicles": (
                        parse_optional_float(
                            r["Total Number of Persons injured in Road Accidents per 10,000 Vehicles - 2022"]
                        )
                        if yr == 2022
                        else None
                    ),
                    "injured_per_10k_km_roads": (
                        parse_optional_float(
                            r["Total Number of Persons injured in Road Accidents per 10,000 Km of Roads - 2022 (P)"]
                        )
                        if yr == 2022
                        else None
                    ),
                    "injured_roads_rate_is_provisional": (yr == 2022),
                }
            )
    return out


def normalize_annexure6(rows: list[dict[str, str]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        raw_state = r["State/UT"].strip()
        is_summary = raw_state == "National Average"
        canonical_state = "Total" if is_summary else raw_state
        severity_label = "National Average" if is_summary else None
        for yr in YEARS:
            val_col = "2024 - Number" if yr == 2024 else str(yr)
            out.append(
                {
                    "country": "India",
                    "state": canonical_state,
                    "year": yr,
                    "edition_year": EDITION_YEAR,
                    "is_national_total": is_summary,
                    "severity_source_label": severity_label,
                    "severity_index": parse_optional_float(r[val_col]),
                    "severity_national_rank": (
                        parse_optional_int(r["2024 - Rank"]) if yr == 2024 else None
                    ),
                }
            )
    return out


def normalize_simple_road_cat(rows: list[dict[str, str]], road_category: str) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        sl_no = r["Sl. No."].strip()
        state = r["State/UT"].strip()
        is_total = state == "Total"
        for yr in YEARS:
            val_col = "2024 - Number" if yr == 2024 else str(yr)
            out.append(
                {
                    "country": "India",
                    "state": state,
                    "year": yr,
                    "road_category": road_category,
                    "source_sl_no": sl_no or None,
                    "is_national_total": is_total,
                    "fatal_accidents": None,
                    "total_accidents": None,
                    "accidents_national_rank": None,
                    "persons_killed": parse_optional_int(r[val_col]),
                    "killed_national_rank": (
                        parse_optional_int(r["2024 - Rank"]) if yr == 2024 else None
                    ),
                    "persons_injured": None,
                    "injured_national_rank": None,
                }
            )
    return out


def normalize_annexure19(rows: list[dict[str, str]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        sl_no = r["Sl. No."].strip()
        state = r["State/UT"].strip()
        is_total = state == "Total"
        for yr in YEARS:
            sfx = " - Number" if yr == 2024 else ""
            out.append(
                {
                    "country": "India",
                    "state": state,
                    "year": yr,
                    "road_category": "other_roads",
                    "source_sl_no": sl_no or None,
                    "is_national_total": is_total,
                    "fatal_accidents": parse_optional_int(r[f"Fatal Accidents - {yr}"]),
                    "total_accidents": parse_optional_int(r[f"Accidents - {yr}{sfx}"]),
                    "accidents_national_rank": (
                        parse_optional_int(r["Accidents - 2024 - Rank"]) if yr == 2024 else None
                    ),
                    "persons_killed": parse_optional_int(r[f"Killed - {yr}{sfx}"]),
                    "killed_national_rank": (
                        parse_optional_int(r["Killed - 2024 - Rank"]) if yr == 2024 else None
                    ),
                    "persons_injured": parse_optional_int(r[f"Injured - {yr}{sfx}"]),
                    "injured_national_rank": (
                        parse_optional_int(r["Injured - 2024 - Rank"]) if yr == 2024 else None
                    ),
                }
            )
    return out


def normalize_annexure39(rows: list[dict[str, str]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for r in rows:
        sl_no = r["Sl. No."].strip()
        state = r["State/UT"].strip()
        is_total = state == "Total"
        for area_label, area_type in (("Urban", "urban"), ("Rural", "rural"), ("Total", "total")):
            out.append(
                {
                    "country": "India",
                    "state": state,
                    "year": 2024,
                    "area_type": area_type,
                    "source_sl_no": sl_no or None,
                    "is_national_total": is_total,
                    "total_accidents": parse_optional_int(r[f"{area_label} - Total Accidents"]),
                    "persons_killed": parse_optional_int(r[f"{area_label} - Persons Killed"]),
                    "grievously_injured": parse_optional_int(
                        r[f"{area_label} - Persons Injured - Grievously Injured"]
                    ),
                    "minor_injured": parse_optional_int(
                        r[f"{area_label} - Persons Injured - Minor Injury"]
                    ),
                    "total_injured": parse_optional_int(
                        r[f"{area_label} - Persons Injured - Total Injured"]
                    ),
                }
            )
    return out


def check_constraints(
    spec: DatasetSpec,
    records: list[dict[str, Any]],
    canonical_states: set[str],
) -> tuple[list[str], list[str], list[tuple[str, bool, str]]]:
    """Validate canonical states, natural-key uniqueness, NULL/zero rules, and DB CHECK rules."""
    rejected: list[str] = []
    warnings: list[str] = []
    checks: list[tuple[str, bool, str]] = []

    seen_keys: set[tuple[Any, ...]] = set()
    dup_keys: list[tuple[Any, ...]] = []
    unknown_states: set[str] = set()
    expected_count = 111 if spec.key == "annexure39" else 148

    for idx, rec in enumerate(records, start=1):
        st = rec["state"]
        yr = rec["year"]
        if not (1970 <= yr <= 2100):
            rejected.append(f"row {idx}: invalid year {yr}")
        if st != "Total" and st not in canonical_states:
            unknown_states.add(st)
            rejected.append(f"row {idx}: non-canonical state {st!r}")
        if rec["is_national_total"] != (st == "Total"):
            rejected.append(f"row {idx}: is_national_total mismatch for {st!r}")

        if spec.target_table == "state_annual_casualties":
            key = (rec["country"], st, yr, rec["edition_year"])
            if not (1970 <= rec["edition_year"] <= 2100):
                rejected.append(f"row {idx}: invalid edition_year {rec['edition_year']}")
            if spec.key == "annexure3":
                if rec["killed_roads_rate_is_provisional"] and yr != 2022:
                    rejected.append(f"row {idx}: killed provisional flag on year {yr}")
                for col in (
                    "total_killed",
                    "killed_share_pct",
                    "killed_per_lakh_population",
                    "killed_per_10k_vehicles",
                    "killed_per_10k_km_roads",
                ):
                    v = rec[col]
                    if v is not None and v < 0:
                        rejected.append(f"row {idx}: negative {col}={v}")
                rk = rec["killed_national_rank"]
                if rk is not None and rk < 1:
                    rejected.append(f"row {idx}: invalid killed_national_rank={rk}")
            elif spec.key == "annexure4":
                if rec["injured_roads_rate_is_provisional"] and yr != 2022:
                    rejected.append(f"row {idx}: injured provisional flag on year {yr}")
                for col in (
                    "total_injured",
                    "injured_share_pct",
                    "injured_per_lakh_population",
                    "injured_per_10k_vehicles",
                    "injured_per_10k_km_roads",
                ):
                    v = rec[col]
                    if v is not None and v < 0:
                        rejected.append(f"row {idx}: negative {col}={v}")
                rk = rec["injured_national_rank"]
                if rk is not None and rk < 1:
                    rejected.append(f"row {idx}: invalid injured_national_rank={rk}")
            elif spec.key == "annexure6":
                sv = rec["severity_index"]
                if sv is not None and sv < 0:
                    rejected.append(f"row {idx}: negative severity_index={sv}")
                rk = rec["severity_national_rank"]
                if rk is not None and rk < 1:
                    rejected.append(f"row {idx}: invalid severity_national_rank={rk}")
        elif spec.target_table == "state_annual_road_category_stats":
            cat = rec["road_category"]
            key = (spec.resource_id, st, yr, cat)
            if cat not in ("national_highway", "state_highway", "other_roads"):
                rejected.append(f"row {idx}: invalid road_category {cat!r}")
            if cat != "other_roads":
                for ext in (
                    "fatal_accidents",
                    "total_accidents",
                    "accidents_national_rank",
                    "persons_injured",
                    "injured_national_rank",
                ):
                    if rec[ext] is not None:
                        rejected.append(f"row {idx}: non-NULL {ext} on {cat}")
            for col in ("fatal_accidents", "total_accidents", "persons_killed", "persons_injured"):
                v = rec[col]
                if v is not None and v < 0:
                    rejected.append(f"row {idx}: negative {col}={v}")
            for rcol in ("accidents_national_rank", "killed_national_rank", "injured_national_rank"):
                rv = rec[rcol]
                if rv is not None and rv < 1:
                    rejected.append(f"row {idx}: invalid {rcol}={rv}")
        else:
            area = rec["area_type"]
            key = (spec.resource_id, st, yr, area)
            if area not in ("urban", "rural", "total"):
                rejected.append(f"row {idx}: invalid area_type {area!r}")
            for col in (
                "total_accidents",
                "persons_killed",
                "grievously_injured",
                "minor_injured",
                "total_injured",
            ):
                v = rec[col]
                if v is not None and v < 0:
                    rejected.append(f"row {idx}: negative {col}={v}")
            g, m, tot = rec["grievously_injured"], rec["minor_injured"], rec["total_injured"]
            if g is not None and m is not None and tot is not None and g + m != tot:
                rejected.append(f"row {idx}: grievous({g})+minor({m}) != total_injured({tot})")

        if key in seen_keys:
            dup_keys.append(key)
            rejected.append(f"row {idx}: duplicate natural key {key}")
        seen_keys.add(key)

    checks.append(("Normalized record count", len(records) == expected_count, f"{len(records)}/{expected_count}"))
    checks.append(("Canonical State/UT alignment", len(unknown_states) == 0, f"unknown={sorted(unknown_states)}"))
    checks.append(("Natural-key uniqueness", len(dup_keys) == 0, f"duplicates={len(dup_keys)}"))

    # Dataset-specific sum & sentinel checks
    if spec.key == "annexure3":
        sum_ok = all(
            sum(r["total_killed"] for r in records if not r["is_national_total"] and r["year"] == yr)
            == next(r["total_killed"] for r in records if r["is_national_total"] and r["year"] == yr)
            for yr in YEARS
        )
        checks.append(("State sum == Total (killed 2021-2024)", sum_ok, "2024 Total=177175"))
        lad22 = next(r for r in records if r["state"] == "Ladakh" and r["year"] == 2022)
        lak24 = next(r for r in records if r["state"] == "Lakshadweep" and r["year"] == 2024)
        checks.append(
            ("Ladakh 2022 vehicles rate NULL", lad22["killed_per_10k_vehicles"] is None, repr(lad22["killed_per_10k_vehicles"]))
        )
        checks.append(("Lakshadweep 2024 killed == 0", lak24["total_killed"] == 0, repr(lak24["total_killed"])))
    elif spec.key == "annexure4":
        sum_ok = all(
            sum(r["total_injured"] for r in records if not r["is_national_total"] and r["year"] == yr)
            == next(r["total_injured"] for r in records if r["is_national_total"] and r["year"] == yr)
            for yr in YEARS
        )
        checks.append(("State sum == Total (injured 2021-2024)", sum_ok, "2024 Total=471441"))
        lad22 = next(r for r in records if r["state"] == "Ladakh" and r["year"] == 2022)
        lak24 = next(r for r in records if r["state"] == "Lakshadweep" and r["year"] == 2024)
        checks.append(
            ("Ladakh 2022 vehicles rate NULL", lad22["injured_per_10k_vehicles"] is None, repr(lad22["injured_per_10k_vehicles"]))
        )
        checks.append(("Lakshadweep 2024 injured == 0", lak24["total_injured"] == 0, repr(lak24["total_injured"])))
    elif spec.key == "annexure6":
        nat24 = next(r for r in records if r["is_national_total"] and r["year"] == 2024)
        del21 = next(r for r in records if r["state"] == "Delhi" and r["year"] == 2021)
        lak24 = next(r for r in records if r["state"] == "Lakshadweep" and r["year"] == 2024)
        checks.append(
            (
                "National Average label preserved",
                nat24["severity_source_label"] == "National Average" and nat24["severity_index"] == 36.3,
                f"label={nat24['severity_source_label']!r}, 2024={nat24['severity_index']}",
            )
        )
        checks.append(
            ("Delhi 2021 half-up value preserved", del21["severity_index"] == 26.3, repr(del21["severity_index"]))
        )
        checks.append(
            ("Lakshadweep 2024 severity 0.0 preserved", lak24["severity_index"] == 0.0, repr(lak24["severity_index"]))
        )
        warnings.append("Delhi 2021 severity 26.3 reflects MoRTH half-up rounding of 1239/4720=26.25% (preserved verbatim).")
        warnings.append("Lakshadweep 2024 severity 0.0 is published with denominator 0 accidents (preserved verbatim).")
    elif spec.key in ("annexure10", "annexure15"):
        sum_ok = all(
            sum(r["persons_killed"] for r in records if not r["is_national_total"] and r["year"] == yr)
            == next(r["persons_killed"] for r in records if r["is_national_total"] and r["year"] == yr)
            for yr in YEARS
        )
        checks.append(("State sum == Total (killed 2021-2024)", sum_ok, f"category={records[0]['road_category']}"))
        warnings.append(
            f"{spec.filename} shares identical 7-col headers with "
            f"{'Annexure 15' if spec.key == 'annexure10' else 'Annexure 10'}; paired via domain invariants, upload order, and A10+A15+A19==A3."
        )
    elif spec.key == "annexure19":
        sum_ok = True
        for col in ("fatal_accidents", "total_accidents", "persons_killed", "persons_injured"):
            for yr in YEARS:
                ss = sum(r[col] for r in records if not r["is_national_total"] and r["year"] == yr)
                tt = next(r[col] for r in records if r["is_national_total"] and r["year"] == yr)
                if ss != tt:
                    sum_ok = False
        checks.append(("State sum == Total (all 4 Other Roads measures)", sum_ok, "2024 Killed=73126"))
    elif spec.key == "annexure39":
        states = sorted({r["state"] for r in records})
        ur_ok = True
        for st in states:
            by_area = {r["area_type"]: r for r in records if r["state"] == st}
            for col in (
                "total_accidents",
                "persons_killed",
                "grievously_injured",
                "minor_injured",
                "total_injured",
            ):
                if by_area["urban"][col] + by_area["rural"][col] != by_area["total"][col]:
                    ur_ok = False
        checks.append(("Urban + Rural == Total (all 37 rows)", ur_ok, "checked 5 measures x 37 rows"))
        sum_ok = True
        for area in ("urban", "rural", "total"):
            for col in ("total_accidents", "persons_killed", "total_injured"):
                ss = sum(r[col] for r in records if not r["is_national_total"] and r["area_type"] == area)
                tt = next(r[col] for r in records if r["is_national_total"] and r["area_type"] == area)
                if ss != tt:
                    sum_ok = False
        checks.append(("State sum == Total row (all areas)", sum_ok, "2024 Acc=487707, Killed=177175, Inj=471441"))

    checks.append(("Zero DB constraint violations", len(rejected) == 0, f"rejected={len(rejected)}"))
    return rejected, warnings, checks


def parse_dataset(spec: DatasetSpec, raw_dir: Path, canonical_states: set[str]) -> ParsedDataset:
    sha, rows, csv_dups = read_and_verify_csv(spec, raw_dir)
    if spec.key == "annexure3":
        records = normalize_annexure3(rows)
    elif spec.key == "annexure4":
        records = normalize_annexure4(rows)
    elif spec.key == "annexure6":
        records = normalize_annexure6(rows)
    elif spec.key == "annexure10":
        records = normalize_simple_road_cat(rows, "national_highway")
    elif spec.key == "annexure15":
        records = normalize_simple_road_cat(rows, "state_highway")
    elif spec.key == "annexure19":
        records = normalize_annexure19(rows)
    elif spec.key == "annexure39":
        records = normalize_annexure39(rows)
    else:
        raise ValueError(f"Unsupported dataset key: {spec.key}")

    rejected, warnings, checks = check_constraints(spec, records, canonical_states)
    if csv_dups > 0:
        rejected.append(f"{csv_dups} exact duplicate CSV rows found")
    return ParsedDataset(
        spec=spec,
        sha256=sha,
        csv_row_count=len(rows),
        exact_csv_duplicates=csv_dups,
        records=records,
        rejected_rows=rejected,
        warnings=warnings,
        checks=checks,
    )


def cross_reconcile(
    parsed: dict[str, ParsedDataset],
    db_accidents: dict[tuple[str, int], int],
) -> list[tuple[str, bool, str]]:
    """Run cross-dataset arithmetic reconciliations across loaded CSVs and baseline Annexure 2."""
    results: list[tuple[str, bool, str]] = []
    if all(k in parsed for k in ("annexure3", "annexure10", "annexure15", "annexure19")):
        a3 = {(r["state"], r["year"]): r["total_killed"] for r in parsed["annexure3"].records}
        a10 = {(r["state"], r["year"]): r["persons_killed"] for r in parsed["annexure10"].records}
        a15 = {(r["state"], r["year"]): r["persons_killed"] for r in parsed["annexure15"].records}
        a19 = {(r["state"], r["year"]): r["persons_killed"] for r in parsed["annexure19"].records}
        diffs = [
            k for k in a3 if (a10[k] + a15[k] + a19[k]) != a3[k]
        ]
        results.append(
            ("Cross-check: NH(A10)+SH(A15)+Other(A19) == Killed(A3)", len(diffs) == 0, f"mismatches={len(diffs)}/148")
        )
    if "annexure3" in parsed and "annexure6" in parsed and db_accidents:
        a3 = {(r["state"], r["year"]): r["total_killed"] for r in parsed["annexure3"].records}
        a6 = {(r["state"], r["year"]): r["severity_index"] for r in parsed["annexure6"].records}
        # Half-up tolerance 0.06 handles Delhi 2021 exact midpoint 26.25% -> 26.3
        diffs = []
        for k, rep in a6.items():
            acc = db_accidents.get(k)
            if acc is None or acc == 0:
                continue
            exact = (a3[k] / acc) * 100.0
            if abs(rep - exact) > 0.06:
                diffs.append((k, rep, round(exact, 2)))
        results.append(
            ("Cross-check: Severity(A6) vs Killed(A3)/Acc(DB A2)", len(diffs) == 0, f"non-midpoint diffs={len(diffs)}/147")
        )
    if "annexure39" in parsed:
        tot39 = {r["state"]: r for r in parsed["annexure39"].records if r["area_type"] == "total"}
        if db_accidents:
            m_acc = [st for st, r in tot39.items() if r["total_accidents"] != db_accidents.get((st, 2024))]
            results.append(("Cross-check: A39 Total Acc == DB A2 (2024)", len(m_acc) == 0, f"mismatches={len(m_acc)}/37"))
        if "annexure3" in parsed:
            a3_24 = {r["state"]: r["total_killed"] for r in parsed["annexure3"].records if r["year"] == 2024}
            m_kil = [st for st, r in tot39.items() if r["persons_killed"] != a3_24.get(st)]
            results.append(("Cross-check: A39 Total Killed == A3 (2024)", len(m_kil) == 0, f"mismatches={len(m_kil)}/37"))
        if "annexure4" in parsed:
            a4_24 = {r["state"]: r["total_injured"] for r in parsed["annexure4"].records if r["year"] == 2024}
            m_inj = [st for st, r in tot39.items() if r["total_injured"] != a4_24.get(st)]
            results.append(("Cross-check: A39 Total Injured == A4 (2024)", len(m_inj) == 0, f"mismatches={len(m_inj)}/37"))
    return results


def _load_backend():
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))
    from sqlalchemy import func, literal_column, or_, select
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from app.db.models.accident import DatasetSource
    from app.db.models.state_morth_companions import (
        StateAnnualCasualty,
        StateAnnualRoadCategoryStat,
        StateUrbanRuralStatistic,
    )
    from app.db.models.state_stats import StateAnnualStatistic
    from app.db.session import SessionLocal

    return (
        select,
        or_,
        func,
        literal_column,
        pg_insert,
        DatasetSource,
        StateAnnualStatistic,
        StateAnnualCasualty,
        StateAnnualRoadCategoryStat,
        StateUrbanRuralStatistic,
        SessionLocal,
    )


def compute_dry_run_plans(
    parsed_list: list[ParsedDataset],
    *,
    source_url_override: str | None,
) -> tuple[list[DryRunPlan], dict[str, int], dict[str, int]]:
    """Read-only DB diff computing exact inserts, updates, unchanged, and final table counts."""
    (
        select,
        _,
        _,
        _,
        _,
        DatasetSource,
        StateAnnualStatistic,
        StateAnnualCasualty,
        StateAnnualRoadCategoryStat,
        StateUrbanRuralStatistic,
        SessionLocal,
    ) = _load_backend()

    with SessionLocal() as db:
        all_sources = db.execute(select(DatasetSource)).scalars().all()
        by_res_id = {s.source_resource_id: s for s in all_sources if s.source_resource_id}
        by_sha = {}
        for s in all_sources:
            if s.sha256_checksum:
                by_sha.setdefault(s.sha256_checksum, []).append(s)

        cas_rows = db.execute(select(StateAnnualCasualty)).scalars().all()
        cas_state: dict[tuple[str, str, int, int], dict[str, Any]] = {}
        for r in cas_rows:
            cas_state[(r.country, r.state, r.year, r.edition_year)] = {
                c: getattr(r, c)
                for c in (
                    "source_sl_no",
                    "is_national_total",
                    "killed_dataset_id",
                    "total_killed",
                    "killed_national_rank",
                    "killed_share_pct",
                    "killed_per_lakh_population",
                    "killed_per_10k_vehicles",
                    "killed_per_10k_km_roads",
                    "killed_roads_rate_is_provisional",
                    "injured_dataset_id",
                    "total_injured",
                    "injured_national_rank",
                    "injured_share_pct",
                    "injured_per_lakh_population",
                    "injured_per_10k_vehicles",
                    "injured_per_10k_km_roads",
                    "injured_roads_rate_is_provisional",
                    "severity_dataset_id",
                    "severity_source_label",
                    "severity_index",
                    "severity_national_rank",
                )
            }

        rc_rows = db.execute(select(StateAnnualRoadCategoryStat)).scalars().all()
        rc_state: dict[tuple[uuid.UUID, str, int, str], dict[str, Any]] = {}
        for r in rc_rows:
            rc_state[(r.dataset_id, r.state, r.year, r.road_category)] = {
                c: getattr(r, c) for c in ROAD_CAT_COMPARE_COLS
            }

        ur_rows = db.execute(select(StateUrbanRuralStatistic)).scalars().all()
        ur_state: dict[tuple[uuid.UUID, str, int, str], dict[str, Any]] = {}
        for r in ur_rows:
            ur_state[(r.dataset_id, r.state, r.year, r.area_type)] = {
                c: getattr(r, c) for c in URBAN_RURAL_COMPARE_COLS
            }

        before_counts = {
            "dataset_sources": len(all_sources),
            "state_annual_casualties": len(cas_rows),
            "state_annual_road_category_stats": len(rc_rows),
            "state_urban_rural_statistics": len(ur_rows),
        }

        staged_sources = len(all_sources)
        plans: list[DryRunPlan] = []
        # Track staged in-memory merges across sequential datasets (e.g. A3 -> A4 -> A6)
        for pd in parsed_list:
            spec = pd.spec
            existing_ds = by_res_id.get(spec.resource_id)
            checksum_matches = [
                s for s in by_sha.get(pd.sha256, [])
                if existing_ds is None or s.id != existing_ds.id
            ]
            checksum_warn = (
                f"SHA-256 matches other dataset_sources rows: {[str(s.id) for s in checksum_matches]}"
                if checksum_matches
                else None
            )

            if existing_ds is None:
                ds_action = "create"
                staged_ds_id: Any = uuid.uuid5(uuid.NAMESPACE_DNS, f"roadshield:{spec.resource_id}")
                staged_sources += 1
            else:
                notes = f"Source file: {spec.filename} | SHA-256: {pd.sha256}. {spec.notes_extra}"
                meta_same = _source_metadata_unchanged(
                    existing_ds, spec, pd.sha256, notes, source_url_override
                )
                ds_action = "unchanged" if meta_same else "update"
                staged_ds_id = existing_ds.id

            inserts = updates = unchanged = 0
            if spec.target_table == "state_annual_casualties":
                fk_col = {
                    "annexure3": "killed_dataset_id",
                    "annexure4": "injured_dataset_id",
                    "annexure6": "severity_dataset_id",
                }[spec.key]
                owned = CASUALTY_OWNED_COLS[spec.key]
                for rec in pd.records:
                    key = (rec["country"], rec["state"], rec["year"], rec["edition_year"])
                    incoming = {c: rec[c] for c in owned}
                    incoming[fk_col] = staged_ds_id
                    if key not in cas_state:
                        inserts += 1
                        cas_state[key] = dict(incoming)
                    else:
                        cur = cas_state[key]
                        if all(cur.get(c) == v for c, v in incoming.items()):
                            unchanged += 1
                        else:
                            updates += 1
                            cur.update(incoming)
            elif spec.target_table == "state_annual_road_category_stats":
                for rec in pd.records:
                    key = (staged_ds_id, rec["state"], rec["year"], rec["road_category"])
                    incoming = {c: rec[c] for c in ROAD_CAT_COMPARE_COLS}
                    if key not in rc_state:
                        inserts += 1
                        rc_state[key] = dict(incoming)
                    else:
                        cur = rc_state[key]
                        if all(cur.get(c) == v for c, v in incoming.items()):
                            unchanged += 1
                        else:
                            updates += 1
                            cur.update(incoming)
            else:
                for rec in pd.records:
                    key = (staged_ds_id, rec["state"], rec["year"], rec["area_type"])
                    incoming = {c: rec[c] for c in URBAN_RURAL_COMPARE_COLS}
                    if key not in ur_state:
                        inserts += 1
                        ur_state[key] = dict(incoming)
                    else:
                        cur = ur_state[key]
                        if all(cur.get(c) == v for c, v in incoming.items()):
                            unchanged += 1
                        else:
                            updates += 1
                            cur.update(incoming)

            plans.append(
                DryRunPlan(
                    dataset_key=spec.key,
                    target_table=spec.target_table,
                    dataset_action=ds_action,
                    existing_dataset_id=str(existing_ds.id) if existing_ds else None,
                    checksum_warning=checksum_warn,
                    inserts=inserts,
                    updates=updates,
                    unchanged=unchanged,
                    rejected=len(pd.rejected_rows),
                )
            )

        expected_final_counts = {
            "dataset_sources": staged_sources,
            "state_annual_casualties": len(cas_state),
            "state_annual_road_category_stats": len(rc_state),
            "state_urban_rural_statistics": len(ur_state),
        }
        return plans, before_counts, expected_final_counts


def _source_metadata_unchanged(
    existing_ds: Any,
    spec: DatasetSpec,
    sha256: str,
    notes: str,
    source_url_override: str | None,
) -> bool:
    expected_url = source_url_override if source_url_override is not None else existing_ds.source_url
    expected_fields = json.dumps(list(spec.expected_headers))
    expected_updated_at = parse_iso_utc(spec.source_updated_at)
    return (
        existing_ds.name == spec.name
        and existing_ds.original_title == spec.original_title
        and existing_ds.source_agency == DATASET_AGENCY
        and existing_ds.source_url == expected_url
        and existing_ds.source_filename == spec.filename
        and existing_ds.sha256_checksum == sha256
        and existing_ds.source_updated_at == expected_updated_at
        and existing_ds.region_scope == DATASET_REGION
        and existing_ds.data_granularity == DATASET_GRANULARITY
        and existing_ds.publication_year == EDITION_YEAR
        and existing_ds.available_fields == expected_fields
        and existing_ds.notes == notes
        and existing_ds.is_verified is True
    )


def commit_datasets(
    parsed_list: list[ParsedDataset],
    *,
    source_url_override: str | None,
    session_factory: Any | None = None,
) -> list[dict[str, Any]]:
    """Execute strictly idempotent single-transaction upserts (only when --commit is passed).

    Uses PostgreSQL ON CONFLICT ... DO UPDATE ... WHERE <owned cols IS DISTINCT FROM EXCLUDED>
    so unchanged rows are never rewritten and never receive unnecessary updated_at churn.
    All datasets share one transaction: any failure rolls back the entire run cleanly.
    """
    (
        select,
        or_,
        func,
        literal_column,
        pg_insert,
        DatasetSource,
        _,
        StateAnnualCasualty,
        StateAnnualRoadCategoryStat,
        StateUrbanRuralStatistic,
        default_session_factory,
    ) = _load_backend()

    sf = session_factory or default_session_factory
    summaries: list[dict[str, Any]] = []
    now = datetime.now(timezone.utc)

    with sf() as db:
        try:
            for pd in parsed_list:
                spec = pd.spec
                ds = db.execute(
                    select(DatasetSource).where(DatasetSource.source_resource_id == spec.resource_id)
                ).scalar_one_or_none()
                notes = f"Source file: {spec.filename} | SHA-256: {pd.sha256}. {spec.notes_extra}"
                expected_fields = json.dumps(list(spec.expected_headers))
                expected_src_updated = parse_iso_utc(spec.source_updated_at)

                if ds is None:
                    ds = DatasetSource(
                        name=spec.name,
                        original_title=spec.original_title,
                        source_agency=DATASET_AGENCY,
                        source_url=source_url_override,
                        source_resource_id=spec.resource_id,
                        source_filename=spec.filename,
                        sha256_checksum=pd.sha256,
                        source_updated_at=expected_src_updated,
                        region_scope=DATASET_REGION,
                        data_granularity=DATASET_GRANULARITY,
                        publication_year=EDITION_YEAR,
                        available_fields=expected_fields,
                        imported_at=now,
                        notes=notes,
                        is_verified=True,
                    )
                    db.add(ds)
                    db.flush()
                    ds_action = "created"
                elif _source_metadata_unchanged(ds, spec, pd.sha256, notes, source_url_override):
                    # Preserve existing imported_at and updated_at when source metadata is identical.
                    ds_action = "unchanged"
                else:
                    ds.name = spec.name
                    ds.original_title = spec.original_title
                    ds.source_agency = DATASET_AGENCY
                    ds.source_url = source_url_override if source_url_override is not None else ds.source_url
                    ds.source_filename = spec.filename
                    ds.sha256_checksum = pd.sha256
                    ds.source_updated_at = expected_src_updated
                    ds.region_scope = DATASET_REGION
                    ds.data_granularity = DATASET_GRANULARITY
                    ds.publication_year = EDITION_YEAR
                    ds.available_fields = expected_fields
                    ds.imported_at = now
                    ds.notes = notes
                    ds.is_verified = True
                    ds.updated_at = now
                    db.flush()
                    ds_action = "updated"

                if spec.target_table == "state_annual_casualties":
                    fk_col = {
                        "annexure3": "killed_dataset_id",
                        "annexure4": "injured_dataset_id",
                        "annexure6": "severity_dataset_id",
                    }[spec.key]
                    owned = CASUALTY_OWNED_COLS[spec.key]
                    rows_payload = [
                        {
                            "id": uuid.uuid4(),
                            "country": rec["country"],
                            "state": rec["state"],
                            "year": rec["year"],
                            "edition_year": rec["edition_year"],
                            fk_col: ds.id,
                            **{c: rec[c] for c in owned},
                            "created_at": now,
                            "updated_at": now,
                        }
                        for rec in pd.records
                    ]
                    ins = pg_insert(StateAnnualCasualty).values(rows_payload)
                    compare_cols = (fk_col, *owned)
                    update_map: dict[str, Any] = {}
                    for c in compare_cols:
                        if c == "source_sl_no" and spec.key == "annexure4":
                            # Preserve source_sl_no if already populated by Annexure 3
                            update_map[c] = func.coalesce(
                                StateAnnualCasualty.source_sl_no,
                                ins.excluded.source_sl_no,
                            )
                        else:
                            update_map[c] = getattr(ins.excluded, c)
                    update_map["updated_at"] = now
                    changed_pred = or_(
                        *[
                            (
                                StateAnnualCasualty.source_sl_no.is_distinct_from(
                                    func.coalesce(
                                        StateAnnualCasualty.source_sl_no,
                                        ins.excluded.source_sl_no,
                                    )
                                )
                                if (c == "source_sl_no" and spec.key == "annexure4")
                                else getattr(StateAnnualCasualty, c).is_distinct_from(
                                    getattr(ins.excluded, c)
                                )
                            )
                            for c in compare_cols
                        ]
                    )
                    stmt = ins.on_conflict_do_update(
                        constraint="uq_state_casualties_country_state_year_edition",
                        set_=update_map,
                        where=changed_pred,
                    ).returning(literal_column("(xmax = 0) AS inserted"))
                    ret_rows = db.execute(stmt).all()
                elif spec.target_table == "state_annual_road_category_stats":
                    rows_payload = [
                        {
                            "id": uuid.uuid4(),
                            "dataset_id": ds.id,
                            "country": rec["country"],
                            "state": rec["state"],
                            "year": rec["year"],
                            "road_category": rec["road_category"],
                            **{c: rec[c] for c in ROAD_CAT_COMPARE_COLS},
                            "created_at": now,
                            "updated_at": now,
                        }
                        for rec in pd.records
                    ]
                    ins = pg_insert(StateAnnualRoadCategoryStat).values(rows_payload)
                    update_map = {c: getattr(ins.excluded, c) for c in ROAD_CAT_COMPARE_COLS}
                    update_map["updated_at"] = now
                    changed_pred = or_(
                        *[
                            getattr(StateAnnualRoadCategoryStat, c).is_distinct_from(
                                getattr(ins.excluded, c)
                            )
                            for c in ROAD_CAT_COMPARE_COLS
                        ]
                    )
                    stmt = ins.on_conflict_do_update(
                        constraint="uq_state_road_cat_dataset_state_year_cat",
                        set_=update_map,
                        where=changed_pred,
                    ).returning(literal_column("(xmax = 0) AS inserted"))
                    ret_rows = db.execute(stmt).all()
                else:
                    rows_payload = [
                        {
                            "id": uuid.uuid4(),
                            "dataset_id": ds.id,
                            "country": rec["country"],
                            "state": rec["state"],
                            "year": rec["year"],
                            "area_type": rec["area_type"],
                            **{c: rec[c] for c in URBAN_RURAL_COMPARE_COLS},
                            "created_at": now,
                            "updated_at": now,
                        }
                        for rec in pd.records
                    ]
                    ins = pg_insert(StateUrbanRuralStatistic).values(rows_payload)
                    update_map = {c: getattr(ins.excluded, c) for c in URBAN_RURAL_COMPARE_COLS}
                    update_map["updated_at"] = now
                    changed_pred = or_(
                        *[
                            getattr(StateUrbanRuralStatistic, c).is_distinct_from(
                                getattr(ins.excluded, c)
                            )
                            for c in URBAN_RURAL_COMPARE_COLS
                        ]
                    )
                    stmt = ins.on_conflict_do_update(
                        constraint="uq_state_urban_rural_dataset_state_year_area",
                        set_=update_map,
                        where=changed_pred,
                    ).returning(literal_column("(xmax = 0) AS inserted"))
                    ret_rows = db.execute(stmt).all()

                inserted_cnt = sum(1 for r in ret_rows if r[0])
                updated_cnt = len(ret_rows) - inserted_cnt
                summaries.append(
                    {
                        "key": spec.key,
                        "dataset_id": str(ds.id),
                        "dataset_action": ds_action,
                        "rows_inserted": inserted_cnt,
                        "rows_updated": updated_cnt,
                        "rows_affected": len(ret_rows),
                        "rows_unchanged": len(rows_payload) - len(ret_rows),
                    }
                )

            db.commit()
        except Exception:
            db.rollback()
            raise
    return summaries


def load_canonical_baseline() -> tuple[set[str], dict[tuple[str, int], int]]:
    (select, _, _, _, _, _, StateAnnualStatistic, _, _, _, SessionLocal) = _load_backend()
    with SessionLocal() as db:
        rows = db.execute(
            select(
                StateAnnualStatistic.state,
                StateAnnualStatistic.year,
                StateAnnualStatistic.total_accidents,
            )
        ).all()
    states = {r[0] for r in rows if r[0] != "Total"}
    acc_map = {(r[0], r[1]): r[2] for r in rows if r[2] is not None}
    return states, acc_map


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Idempotent ETL pipeline for MoRTH 2024 companion CSV datasets."
    )
    parser.add_argument(
        "--dataset",
        choices=("all", *DATASET_SPECS.keys()),
        default="all",
        help="Dataset to process (default: all).",
    )
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR, help="Directory holding raw CSVs.")
    parser.add_argument(
        "--source-url",
        type=str,
        default=None,
        help="Optional verified source URL (only meaningful for single-dataset imports).",
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Validate and report planned changes only (default; zero DB writes).",
    )
    mode.add_argument(
        "--commit",
        action="store_true",
        help="Execute idempotent transactional upserts into PostgreSQL.",
    )
    args = parser.parse_args()

    keys = list(DATASET_SPECS.keys()) if args.dataset == "all" else [args.dataset]
    print("=== MoRTH 2024 Companion ETL Pipeline ===")
    print(f"Mode:     {'COMMIT (database write enabled)' if args.commit else 'DRY-RUN (read-only, ZERO DB writes)'}")
    print(f"Datasets: {keys}")
    print(f"Raw dir:  {args.raw_dir}")

    if args.source_url and len(keys) > 1:
        raise ValueError("--source-url may only be supplied when importing a single --dataset.")

    canonical_states, db_accidents = load_canonical_baseline()
    print(f"Loaded canonical baseline from state_annual_statistics: {len(canonical_states)} States/UTs")

    parsed_list: list[ParsedDataset] = []
    parsed_map: dict[str, ParsedDataset] = {}
    any_failed = False

    for k in keys:
        spec = DATASET_SPECS[k]
        pd = parse_dataset(spec, args.raw_dir, canonical_states)
        parsed_list.append(pd)
        parsed_map[k] = pd

        print(f"\n--- [{spec.key}] {spec.filename} -> {spec.target_table} ---")
        print(f"  SHA-256 VERIFIED: {pd.sha256}")
        print(f"  Resource ID:      {spec.resource_id} | Updated: {spec.source_updated_at}")
        print(f"  CSV rows:         {pd.csv_row_count} | Exact CSV dups: {pd.exact_csv_duplicates} | Normalized rows: {len(pd.records)}")
        for name, passed, detail in pd.checks:
            status = "PASS" if passed else "FAIL"
            if not passed:
                any_failed = True
            print(f"  [{status}] {name} -> {detail}")
        for w in pd.warnings:
            print(f"  [WARN] {w}")
        for rej in pd.rejected_rows[:10]:
            print(f"  [REJECT] {rej}")

    cross_checks = cross_reconcile(parsed_map, db_accidents)
    print("\n=== CROSS-DATASET RECONCILIATION ===")
    for name, passed, detail in cross_checks:
        status = "PASS" if passed else "FAIL"
        if not passed:
            any_failed = True
        print(f"  [{status}] {name} -> {detail}")

    plans, before_counts, expected_final = compute_dry_run_plans(
        parsed_list, source_url_override=args.source_url
    )
    print("\n=== DRY-RUN IMPACT PLAN (AGAINST LIVE POSTGRESQL) ===")
    for pl in plans:
        print(
            f"  {pl.dataset_key:11s} -> {pl.target_table:33s} | "
            f"dataset={pl.dataset_action:9s} | inserts={pl.inserts:3d} | updates={pl.updates:3d} | "
            f"unchanged={pl.unchanged:3d} | rejected={pl.rejected}"
        )
        if pl.checksum_warning:
            print(f"    [WARN] {pl.checksum_warning}")

    print("\n=== CURRENT VS EXPECTED FINAL TABLE ROW COUNTS ===")
    for tbl in (
        "dataset_sources",
        "state_annual_casualties",
        "state_annual_road_category_stats",
        "state_urban_rural_statistics",
    ):
        print(f"  {tbl:33s}: current={before_counts[tbl]:3d} -> expected_after_commit={expected_final[tbl]:3d}")

    if any_failed:
        print("\nABORTING: One or more validation/reconciliation checks failed. Zero DB writes performed.")
        return 1

    if not args.commit:
        print("\nDRY-RUN COMPLETE: All checks PASSED. Zero database writes performed.")
        return 0

    results = commit_datasets(parsed_list, source_url_override=args.source_url)
    print("\n=== COMMIT COMPLETE ===")
    for res in results:
        print(
            f"  {res['key']:11s}: dataset_id={res['dataset_id']} "
            f"({res['dataset_action']}), inserted={res['rows_inserted']}, "
            f"updated={res['rows_updated']}, unchanged={res['rows_unchanged']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
