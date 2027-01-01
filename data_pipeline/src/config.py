"""Central path and coordinate reference configuration for data processing."""

from pathlib import Path

PIPELINE_ROOT = Path(__file__).resolve().parent.parent
RAW_DATA_DIR = PIPELINE_ROOT / "raw"
INTERIM_DATA_DIR = PIPELINE_ROOT / "interim"
PROCESSED_DATA_DIR = PIPELINE_ROOT / "processed"

# Standard storage coordinate reference system (WGS 84)
DEFAULT_CRS = "EPSG:4326"

# Broad geographic bounding boxes (min_lon, min_lat, max_lon, max_lat)
INDIA_BOUNDS = (68.0, 6.0, 97.5, 37.5)
TAMIL_NADU_BOUNDS = (76.2, 8.0, 80.4, 13.6)
