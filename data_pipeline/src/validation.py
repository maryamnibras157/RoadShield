"""Validation utilities for authentic incoming road accident datasets."""

from dataclasses import dataclass
from typing import Iterable

from .config import INDIA_BOUNDS, TAMIL_NADU_BOUNDS


@dataclass(frozen=True)
class CoordinateCheckResult:
    valid: bool
    reason: str | None = None


def check_required_columns(columns: Iterable[str], required: Iterable[str]) -> list[str]:
    """Return any required column names missing from a dataset."""
    present = {col.strip() for col in columns}
    return [col for col in required if col not in present]


def validate_coordinate(
    latitude: float | None,
    longitude: float | None,
    *,
    scope: str = "india",
) -> CoordinateCheckResult:
    """Validate geographic coordinates against the expected geographic bounds."""
    if latitude is None or longitude is None:
        return CoordinateCheckResult(valid=False, reason="Missing latitude or longitude.")

    if not (-90.0 <= latitude <= 90.0) or not (-180.0 <= longitude <= 180.0):
        return CoordinateCheckResult(valid=False, reason="Coordinates outside global WGS 84 range.")

    bounds = TAMIL_NADU_BOUNDS if scope == "tamil_nadu" else INDIA_BOUNDS
    min_lon, min_lat, max_lon, max_lat = bounds
    if not (min_lat <= latitude <= max_lat and min_lon <= longitude <= max_lon):
        return CoordinateCheckResult(
            valid=False,
            reason=f"Coordinates fall outside configured bounds for {scope}.",
        )

    return CoordinateCheckResult(valid=True)
