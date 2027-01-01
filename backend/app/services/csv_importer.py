"""Deterministic CSV validation, preview, and normalization for RoadShield imports."""

from __future__ import annotations

import csv
from dataclasses import dataclass, field
from datetime import datetime, timezone
from io import StringIO
from typing import Any

from app.schemas.data_management import ValidationIssue

MAX_CSV_BYTES = 15 * 1024 * 1024  # 15 MB
REQUIRED_COLUMNS = ("year", "country", "state", "severity")

INDIA_BOUNDS = (68.0, 6.0, 97.5, 37.5)
TAMIL_NADU_BOUNDS = (76.2, 8.0, 80.4, 13.6)

COLUMN_ALIASES: dict[str, str] = {
    "accident_year": "year",
    "yr": "year",
    "state_ut": "state",
    "state_name": "state",
    "district_name": "district",
    "accident_severity": "severity",
    "accident_type": "category",
    "collision_type": "category",
    "killed": "fatalities",
    "deaths": "fatalities",
    "total_fatalities": "fatalities",
    "injured": "injuries",
    "total_injuries": "injuries",
    "accidents": "record_count",
    "total_accidents": "record_count",
    "count": "record_count",
    "lat": "latitude",
    "lon": "longitude",
    "lng": "longitude",
    "long": "longitude",
    "location": "location_label",
    "date": "occurred_at",
    "timestamp": "occurred_at",
    "datetime": "occurred_at",
    "weather": "weather_condition",
    "road": "road_condition",
}


def normalize_header(raw: str) -> str:
    cleaned = raw.strip().lower().replace(" ", "_").replace("-", "_").replace("/", "_")
    return COLUMN_ALIASES.get(cleaned, cleaned)


def _parse_int(value: str | None, *, default: int | None = None, min_value: int | None = None) -> tuple[int | None, str | None]:
    if value is None or value.strip() == "":
        return (default, None)
    try:
        parsed = int(float(value.strip().replace(",", "")))
    except ValueError:
        return (None, f"Expected an integer, got '{value}'.")
    if min_value is not None and parsed < min_value:
        return (None, f"Value must be at least {min_value}, got {parsed}.")
    return (parsed, None)


def _parse_float(value: str | None) -> tuple[float | None, str | None]:
    if value is None or value.strip() == "":
        return (None, None)
    try:
        return (float(value.strip()), None)
    except ValueError:
        return (None, f"Expected a decimal number, got '{value}'.")


def _parse_datetime(value: str | None) -> tuple[datetime | None, str | None]:
    if value is None or value.strip() == "":
        return (None, None)
    raw = value.strip()
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return (dt, None)
    except ValueError:
        for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%Y-%m-%d %H:%M:%S"):
            try:
                return (datetime.strptime(raw, fmt).replace(tzinfo=timezone.utc), None)
            except ValueError:
                continue
    return (None, f"Unrecognized date/time format '{raw}'. Use ISO YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS.")


@dataclass
class ParsedCsvResult:
    file_valid: bool
    detected_columns: list[str]
    missing_required_columns: list[str]
    total_rows: int = 0
    valid_records: list[dict[str, Any]] = field(default_factory=list)
    invalid_row_count: int = 0
    duplicate_row_count: int = 0
    geographic_warnings: int = 0
    missing_values: dict[str, int] = field(default_factory=dict)
    errors: list[ValidationIssue] = field(default_factory=list)
    warnings: list[ValidationIssue] = field(default_factory=list)


def validate_and_parse_csv(
    raw_bytes: bytes,
    filename: str,
    *,
    data_granularity: str = "district",
) -> ParsedCsvResult:
    """Validate CSV structure, types, duplicates, missing values, and coordinates."""
    if not filename.lower().endswith(".csv"):
        return ParsedCsvResult(
            file_valid=False,
            detected_columns=[],
            missing_required_columns=list(REQUIRED_COLUMNS),
            errors=[ValidationIssue(row=0, column="file", message="Only .csv files are supported.")],
        )

    if len(raw_bytes) == 0:
        return ParsedCsvResult(
            file_valid=False,
            detected_columns=[],
            missing_required_columns=list(REQUIRED_COLUMNS),
            errors=[ValidationIssue(row=0, column="file", message="Uploaded CSV file is empty.")],
        )

    if len(raw_bytes) > MAX_CSV_BYTES:
        return ParsedCsvResult(
            file_valid=False,
            detected_columns=[],
            missing_required_columns=list(REQUIRED_COLUMNS),
            errors=[ValidationIssue(row=0, column="file", message="CSV file exceeds the 15 MB limit.")],
        )

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw_bytes.decode("latin-1", errors="replace")

    reader = csv.DictReader(StringIO(text))
    if not reader.fieldnames:
        return ParsedCsvResult(
            file_valid=False,
            detected_columns=[],
            missing_required_columns=list(REQUIRED_COLUMNS),
            errors=[ValidationIssue(row=0, column="header", message="CSV file has no header row.")],
        )

    header_map = {orig: normalize_header(orig) for orig in reader.fieldnames}
    detected_columns = list(dict.fromkeys(header_map.values()))
    missing_required = [col for col in REQUIRED_COLUMNS if col not in detected_columns]

    result = ParsedCsvResult(
        file_valid=len(missing_required) == 0,
        detected_columns=detected_columns,
        missing_required_columns=missing_required,
    )
    if missing_required:
        result.errors.append(
            ValidationIssue(
                row=1,
                column=",".join(missing_required),
                message=f"Missing required column(s): {', '.join(missing_required)}.",
            )
        )
        return result

    seen_signatures: set[tuple[Any, ...]] = set()
    missing_counts: dict[str, int] = {col: 0 for col in detected_columns}

    for row_index, raw_row in enumerate(reader, start=2):
        result.total_rows += 1
        row = {header_map[k]: (v.strip() if isinstance(v, str) else "") for k, v in raw_row.items() if k is not None}

        for col in detected_columns:
            if not row.get(col):
                missing_counts[col] = missing_counts.get(col, 0) + 1

        row_errors: list[ValidationIssue] = []

        year_val, year_err = _parse_int(row.get("year"), min_value=1900)
        if year_err or year_val is None:
            row_errors.append(ValidationIssue(row=row_index, column="year", message=year_err or "Year is required."))
        elif year_val > datetime.now(timezone.utc).year + 1:
            row_errors.append(ValidationIssue(row=row_index, column="year", message=f"Year {year_val} is in the future."))

        country = row.get("country", "")
        state = row.get("state", "")
        severity = row.get("severity", "").lower().replace(" ", "_")
        if not country:
            row_errors.append(ValidationIssue(row=row_index, column="country", message="Country is required."))
        if not state:
            row_errors.append(ValidationIssue(row=row_index, column="state", message="State is required."))
        if not severity:
            row_errors.append(ValidationIssue(row=row_index, column="severity", message="Severity is required."))

        fatalities, fat_err = _parse_int(row.get("fatalities"), default=0, min_value=0)
        if fat_err:
            row_errors.append(ValidationIssue(row=row_index, column="fatalities", message=fat_err))

        injuries, inj_err = _parse_int(row.get("injuries"), default=0, min_value=0)
        if inj_err:
            row_errors.append(ValidationIssue(row=row_index, column="injuries", message=inj_err))

        rec_count, cnt_err = _parse_int(row.get("record_count"), default=1, min_value=1)
        if cnt_err:
            row_errors.append(ValidationIssue(row=row_index, column="record_count", message=cnt_err))

        occurred_at, dt_err = _parse_datetime(row.get("occurred_at"))
        if dt_err:
            row_errors.append(ValidationIssue(row=row_index, column="occurred_at", message=dt_err))

        lat, lat_err = _parse_float(row.get("latitude"))
        lng, lng_err = _parse_float(row.get("longitude"))
        if lat_err:
            row_errors.append(ValidationIssue(row=row_index, column="latitude", message=lat_err))
        if lng_err:
            row_errors.append(ValidationIssue(row=row_index, column="longitude", message=lng_err))

        geometry_precision = "exact" if (lat is not None and lng is not None) else ("state" if data_granularity == "state" else "district")
        if (lat is None) ^ (lng is None):
            row_errors.append(
                ValidationIssue(
                    row=row_index,
                    column="latitude/longitude",
                    message="Both latitude and longitude must be provided together (or leave both blank).",
                )
            )
        elif lat is not None and lng is not None:
            if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lng <= 180.0):
                row_errors.append(
                    ValidationIssue(
                        row=row_index,
                        column="latitude/longitude",
                        message="Coordinates fall outside valid WGS 84 bounds.",
                    )
                )
            elif country.lower() == "india":
                min_lng, min_lat, max_lng, max_lat = (
                    TAMIL_NADU_BOUNDS if "tamil nadu" in state.lower() else INDIA_BOUNDS
                )
                if not (min_lat <= lat <= max_lat and min_lng <= lng <= max_lng):
                    result.geographic_warnings += 1
                    if len(result.warnings) < 50:
                        result.warnings.append(
                            ValidationIssue(
                                row=row_index,
                                column="latitude/longitude",
                                message=f"Coordinates ({lat:.4f}, {lng:.4f}) lie outside expected bounds for {state or country}.",
                            )
                        )

        if row_errors:
            result.invalid_row_count += 1
            if len(result.errors) < 50:
                result.errors.extend(row_errors[: max(1, 50 - len(result.errors))])
            continue

        district = row.get("district") or None
        category = row.get("category") or None
        signature = (
            year_val,
            country.lower(),
            state.lower(),
            (district or "").lower(),
            severity,
            (category or "").lower(),
            fatalities,
            injuries,
            rec_count,
            round(lat, 6) if lat is not None else None,
            round(lng, 6) if lng is not None else None,
            occurred_at.isoformat() if occurred_at else None,
        )
        if signature in seen_signatures:
            result.duplicate_row_count += 1
            continue
        seen_signatures.add(signature)

        result.valid_records.append(
            {
                "year": year_val,
                "country": country,
                "state": state,
                "district": district,
                "severity": severity,
                "category": category,
                "fatalities": fatalities or 0,
                "injuries": injuries or 0,
                "record_count": rec_count or 1,
                "occurred_at": occurred_at,
                "latitude": lat,
                "longitude": lng,
                "geometry_precision": geometry_precision,
                "location_label": row.get("location_label") or None,
                "contributing_factors": row.get("contributing_factors") or None,
                "road_condition": row.get("road_condition") or None,
                "weather_condition": row.get("weather_condition") or None,
                "vehicle_factor": row.get("vehicle_factor") or None,
                "human_factor": row.get("human_factor") or None,
                "traffic_condition": row.get("traffic_condition") or None,
                "data_level": data_granularity,
            }
        )

    result.missing_values = {k: v for k, v in missing_counts.items() if v > 0}
    return result
