"""Minimal geospatial helpers reserved for future authentic dataset ingestion."""

from .config import DEFAULT_CRS


def get_target_crs() -> str:
    """Return the canonical coordinate reference system for PostGIS storage."""
    return DEFAULT_CRS
