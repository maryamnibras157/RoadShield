"""Pydantic schemas for the Road Safety Overview dashboard API."""

from typing import Literal

from pydantic import BaseModel

NO_VERIFIED_DATA_MESSAGE = "No verified data available for the selected filters."


class OverviewFiltersApplied(BaseModel):
    country: str | None = None
    state: str | None = None
    district: str | None = None
    year: int | None = None
    severity: str | None = None


class OverviewFilterOptionsResponse(BaseModel):
    data_available: bool
    message: str
    countries: list[str]
    states: list[str]
    districts: list[str]
    years: list[int]
    severities: list[str]


class OverviewSummary(BaseModel):
    total_accidents: int | None = None
    total_fatalities: int | None = None
    total_injuries: int | None = None
    total_hotspots: int | None = None


class TimeSeriesPoint(BaseModel):
    year: int
    accidents: int
    fatalities: int
    injuries: int


class DistributionItem(BaseModel):
    key: str
    label: str
    count: int
    percentage: float


class MapPoint(BaseModel):
    id: str
    latitude: float
    longitude: float
    severity: str
    label: str | None = None
    district: str | None = None
    state: str
    year: int
    fatalities: int
    injuries: int


class InsightItem(BaseModel):
    category: Literal["trend", "severity", "geography", "distribution"]
    title: str
    description: str
    evidence: str


class DatasetAttribution(BaseModel):
    name: str
    source_agency: str
    region_scope: str
    publication_year: int | None = None


class OverviewResponse(BaseModel):
    data_available: bool
    message: str
    filters_applied: OverviewFiltersApplied
    summary: OverviewSummary
    accidents_over_time: list[TimeSeriesPoint]
    fatalities_over_time: list[TimeSeriesPoint]
    severity_distribution: list[DistributionItem]
    category_distribution: list[DistributionItem]
    map_points: list[MapPoint]
    insights: list[InsightItem]
    sources: list[DatasetAttribution]
