"""Pydantic schemas for the RoadShield Accident Analysis module."""

from typing import Literal

from pydantic import BaseModel

DataLevel = Literal["incident", "district", "state"]
CompareType = Literal["year", "district", "category"]

NO_ANALYSIS_DATA_MESSAGE = (
    "No verified data is available for the selected data level and filters."
)


class DataLevelOption(BaseModel):
    key: DataLevel
    label: str
    description: str
    record_rows: int
    total_accidents: int


class AnalysisFiltersResponse(BaseModel):
    data_level: DataLevel
    data_available: bool
    message: str
    available_levels: list[DataLevelOption]
    countries: list[str]
    states: list[str]
    districts: list[str]
    years: list[int]
    severities: list[str]
    categories: list[str]


class TemporalPoint(BaseModel):
    label: str
    accidents: int
    fatalities: int
    injuries: int


class TemporalAnalysisPayload(BaseModel):
    yearly: list[TemporalPoint]
    monthly: list[TemporalPoint]
    day_of_week: list[TemporalPoint]
    time_of_day: list[TemporalPoint]
    timestamp_supported: bool
    timestamp_note: str


class SeverityBucket(BaseModel):
    key: Literal["fatal", "serious_injury", "minor_injury", "other"]
    label: str
    count: int
    percentage: float
    explanation: str


class FactorItem(BaseModel):
    value: str
    count: int
    percentage: float


class FactorGroup(BaseModel):
    key: Literal[
        "road_condition",
        "weather_condition",
        "vehicle_factor",
        "human_factor",
        "traffic_condition",
    ]
    label: str
    explanation: str
    total_labeled: int
    items: list[FactorItem]


class GeoComparisonItem(BaseModel):
    name: str
    level: Literal["state", "district"]
    accidents: int
    fatalities: int
    injuries: int
    share_percentage: float


class GeoTrendSeries(BaseModel):
    location: str
    yearly: list[TemporalPoint]


class GeographicAnalysisPayload(BaseModel):
    state_comparisons: list[GeoComparisonItem]
    district_comparisons: list[GeoComparisonItem]
    concentration_note: str | None = None
    trends: list[GeoTrendSeries]


class AnalysisResponse(BaseModel):
    data_level: DataLevel
    data_available: bool
    message: str
    total_accidents: int
    total_fatalities: int
    total_injuries: int
    temporal: TemporalAnalysisPayload
    severity_buckets: list[SeverityBucket]
    severity_raw: list[FactorItem]
    contributing_factors: list[FactorGroup]
    unavailable_factors: list[str]
    geography: GeographicAnalysisPayload


class ComparisonEntitySummary(BaseModel):
    label: str
    accidents: int
    fatalities: int
    injuries: int
    severity_breakdown: list[FactorItem]


class ComparisonResponse(BaseModel):
    data_level: DataLevel
    compare_type: CompareType
    data_available: bool
    message: str
    entity_a: ComparisonEntitySummary | None = None
    entity_b: ComparisonEntitySummary | None = None
    accident_diff: int | None = None
    accident_diff_pct: float | None = None
    summary_text: str | None = None
