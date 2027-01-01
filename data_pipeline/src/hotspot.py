"""Reproducible hotspot identification utilities using Haversine DBSCAN.

Documented method:
- Coordinate reference: EPSG:4326 (WGS 84)
- Distance metric: Haversine (great-circle distance on Earth radius 6,371,008.8 m)
- Algorithm: Density-Based Spatial Clustering of Applications with Noise (DBSCAN)
- Default parameters: eps_meters = 500.0, min_samples = 5
- Only accepts validated records with exact coordinates; never fabricates coordinates.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Iterable

EARTH_RADIUS_METERS = 6_371_008.8


@dataclass(frozen=True)
class HotspotDetectionParams:
    eps_meters: float = 500.0
    min_samples: int = 5

    @property
    def description(self) -> str:
        return (
            f"DBSCAN (haversine, eps={self.eps_meters:.0f}m, "
            f"min_samples={self.min_samples}, CRS=EPSG:4326)"
        )


def eps_meters_to_radians(eps_meters: float) -> float:
    """Convert a meter threshold to radians for scikit-learn haversine DBSCAN."""
    if eps_meters <= 0:
        raise ValueError("eps_meters must be positive.")
    return eps_meters / EARTH_RADIUS_METERS


def compute_centroid(points: Iterable[tuple[float, float]]) -> tuple[float, float]:
    """Return arithmetic mean (lat, lng) centroid for a non-empty collection of coordinates."""
    coords = list(points)
    if not coords:
        raise ValueError("Cannot compute centroid of an empty point set.")
    avg_lat = sum(lat for lat, _ in coords) / len(coords)
    avg_lng = sum(lng for _, lng in coords) / len(coords)
    return (round(avg_lat, 6), round(avg_lng, 6))


def haversine_distance_meters(
    lat1: float,
    lng1: float,
    lat2: float,
    lng2: float,
) -> float:
    """Compute great-circle distance in meters between two WGS 84 points."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * EARTH_RADIUS_METERS * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
