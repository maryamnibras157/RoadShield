"""Pydantic v2 response schemas for official MoRTH highway blackspot reference records."""

from typing import Literal

from pydantic import BaseModel

GeographicPrecision = Literal["chainage", "location_name"]
BlackspotSortField = Literal[
    "source_row_number",
    "state",
    "district_traffic_unit",
    "accidents_total_reported",
    "fatalities_total_reported",
]
BlackspotSortOrder = Literal["asc", "desc"]


class BlackspotSourceMeta(BaseModel):
    dataset_id: str | None = None
    name: str
    original_title: str | None = None
    source_agency: str
    source_url: str | None = None
    publication_year: int | None = None
    assessment_period: str = "2016-2018"
    data_granularity: Literal["blackspot"] = "blackspot"
    sha256_checksum: str | None = None
    disclaimer: str


class BlackspotItem(BaseModel):
    id: str
    source_row_number: int
    country: str
    source_state: str
    state: str
    district_raw: str
    district_traffic_unit: str
    police_station_raw: str | None = None
    police_station: str | None = None
    road_number_raw: str
    road_number_normalized: str | None = None
    location_name_raw: str
    location_name: str
    chainage_start_raw: str | None = None
    chainage_end_raw: str | None = None
    accidents_2016: int | None = None
    accidents_2017: int | None = None
    accidents_2018: int | None = None
    accidents_total_reported: int | None = None
    fatalities_2016: int | None = None
    fatalities_2017: int | None = None
    fatalities_2018: int | None = None
    fatalities_total_reported: int | None = None
    has_accident_sum_mismatch: bool
    has_fatality_sum_mismatch: bool
    has_chainage_format_note: bool
    geographic_precision: GeographicPrecision
    assessment_period: str
    source: BlackspotSourceMeta


class BlackspotListResponse(BaseModel):
    total_count: int
    limit: int
    offset: int
    sort_by: BlackspotSortField
    sort_order: BlackspotSortOrder
    items: list[BlackspotItem]
    source: BlackspotSourceMeta


class BlackspotStatesResponse(BaseModel):
    total_count: int
    states: list[str]
    source: BlackspotSourceMeta


class BlackspotDistrictsResponse(BaseModel):
    state_filter: str | None = None
    total_count: int
    districts: list[str]
    source: BlackspotSourceMeta


class BlackspotPrecisionBreakdown(BaseModel):
    chainage: int
    location_name: int


class BlackspotSummaryResponse(BaseModel):
    total_records: int
    distinct_source_states: int
    distinct_canonical_states: int
    assessment_period: str
    total_reported_accidents: int
    total_reported_fatalities: int
    accident_sum_mismatch_count: int
    fatality_sum_mismatch_count: int
    chainage_format_note_count: int
    geographic_precision_breakdown: BlackspotPrecisionBreakdown
    unreported_states_note: str
    source: BlackspotSourceMeta


class BlackspotBreakdownFilters(BaseModel):
    state: str | None = None
    district: str | None = None
    road_number: str | None = None


class BlackspotStateBreakdownItem(BaseModel):
    state: str
    record_count: int
    total_reported_accidents: int
    total_reported_fatalities: int
    accident_sum_mismatch_count: int
    fatality_sum_mismatch_count: int


class BlackspotDistrictBreakdownItem(BaseModel):
    state: str
    district_traffic_unit: str
    record_count: int
    total_reported_accidents: int
    total_reported_fatalities: int


class BlackspotHighwayBreakdownItem(BaseModel):
    highway_label: str
    is_unspecified_number: bool
    record_count: int
    total_reported_accidents: int
    total_reported_fatalities: int


class BlackspotTopFatalityItem(BaseModel):
    id: str
    source_row_number: int
    state: str
    district_traffic_unit: str
    road_number_raw: str
    road_number_normalized: str | None = None
    location_name: str
    chainage_start_raw: str | None = None
    chainage_end_raw: str | None = None
    accidents_total_reported: int | None = None
    fatalities_total_reported: int | None = None
    geographic_precision: GeographicPrecision
    has_accident_sum_mismatch: bool
    has_fatality_sum_mismatch: bool
    has_chainage_format_note: bool


class BlackspotDataQualitySummary(BaseModel):
    total_records: int
    distinct_states: int
    distinct_districts: int
    distinct_highways: int
    total_reported_accidents: int
    total_reported_fatalities: int
    accident_sum_mismatch_count: int
    fatality_sum_mismatch_count: int
    chainage_format_note_count: int
    unspecified_highway_count: int
    geographic_precision_breakdown: BlackspotPrecisionBreakdown


class BlackspotBreakdownResponse(BaseModel):
    assessment_period: str = "2016-2018"
    filters: BlackspotBreakdownFilters
    data_quality: BlackspotDataQualitySummary
    state_breakdown: list[BlackspotStateBreakdownItem]
    district_breakdown: list[BlackspotDistrictBreakdownItem]
    highway_breakdown: list[BlackspotHighwayBreakdownItem]
    highest_fatality_records: list[BlackspotTopFatalityItem]
    methodology_note: str
    source: BlackspotSourceMeta
