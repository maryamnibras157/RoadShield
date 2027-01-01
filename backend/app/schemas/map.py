"""Pydantic schemas for the Interactive Road Accident Hotspot Map API."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

NO_VERIFIED_MAP_DATA_MESSAGE = (
    "No verified accident locations or district records match the selected filters."
)


class MapFilterOptionsResponse(BaseModel):
    data_available: bool
    message: str
    countries: list[str]
    states: list[str]
    districts: list[str]
    years: list[int]
    severities: list[str]
    categories: list[str]


class AccidentMapPoint(BaseModel):
    id: str
    latitude: float
    longitude: float
    location_label: str | None = None
    country: str
    state: str
    district: str | None = None
    year: int
    occurred_at: datetime | None = None
    severity: str
    category: str | None = None
    fatalities: int
    injuries: int
    contributing_factors: str | None = None
    source_name: str
    source_agency: str
    publication_year: int | None = None


class DistrictAggregate(BaseModel):
    country: str
    state: str
    district: str
    record_count: int
    fatalities: int
    injuries: int
    severity_distribution: dict[str, int]
    years: list[int]
    sources: list[str]


class HotspotFeature(BaseModel):
    id: str
    hotspot_code: str
    label: str
    country: str
    state: str
    district: str | None = None
    year: int | None = None
    severity: str | None = None
    accident_count: int
    center_lat: float
    center_lng: float
    boundary_geojson: dict[str, Any] | None = None
    severity_distribution: dict[str, int]
    analysis_period: str | None = None
    method: str | None = None
    source_name: str
    source_agency: str


class DensityCell(BaseModel):
    id: str
    lat_min: float
    lat_max: float
    lng_min: float
    lng_max: float
    center_lat: float
    center_lng: float
    count: int
    fatal_count: int
    intensity: float


class MapBounds(BaseModel):
    min_lat: float
    min_lng: float
    max_lat: float
    max_lng: float


class MapDataResponse(BaseModel):
    data_available: bool
    message: str
    precision_mode: Literal["none", "exact", "district", "mixed"]
    total_matching_records: int
    exact_coordinate_count: int
    district_only_count: int
    points: list[AccidentMapPoint]
    points_truncated: bool
    district_aggregates: list[DistrictAggregate]
    hotspots: list[HotspotFeature]
    density_cells: list[DensityCell]
    bounds: MapBounds | None = None
    density_grid_degrees: float
    methodology_note: str


from app.schemas.statistics import RankBasis, StatisticsSourceMeta


class StateChoroplethProperties(BaseModel):
    canonical_state: str
    source_name: str
    iso_code: str | None = None
    year: int
    total_accidents: int | None = None
    rank: int | None = None
    rank_basis: RankBasis
    national_rank_official: int | None = None
    share_of_total_pct: float | None = None
    accidents_per_lakh_population: float | None = None
    accidents_per_10k_vehicles: float | None = None
    accidents_per_10k_km_roads: float | None = None
    roads_rate_is_provisional: bool
    rank_by_year: dict[str, int | None]


class StateChoroplethFeature(BaseModel):
    type: Literal["Feature"] = "Feature"
    geometry: dict[str, Any]
    properties: StateChoroplethProperties


class StateChoroplethResponse(BaseModel):
    label: str
    year: int
    available_years: list[int]
    rank_basis: RankBasis
    rank_basis_by_year: dict[str, RankBasis]
    feature_count: int
    national_total_accidents: int | None = None
    min_accidents: int | None = None
    max_accidents: int | None = None
    color_breaks: list[int]
    features: list[StateChoroplethFeature]
    source: StatisticsSourceMeta
    boundary_attribution: str
    boundary_license: str
    boundary_year_note: str | None = None
    boundary_sha256: str
    simplification_tolerance_deg: float
    disclaimer: str
