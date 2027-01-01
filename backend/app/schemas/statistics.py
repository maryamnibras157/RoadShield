"""Pydantic v2 response schemas for state-level annual road accident statistics."""

from typing import Literal

from pydantic import BaseModel

RankBasis = Literal["morth_official", "derived_from_total_accidents"]
GrowthDirection = Literal["increased", "decreased", "unchanged", "unavailable"]
TrajectoryType = Literal[
    "strictly_increasing",
    "strictly_decreasing",
    "mixed",
    "insufficient_data",
]
InsightCategory = Literal[
    "highest_volume",
    "lowest_volume",
    "highest_population_rate",
    "lowest_population_rate",
    "national_yoy_change",
    "state_growth_leader",
    "state_decline_leader",
    "share_concentration",
    "volume_vs_rate_divergence",
    "multi_year_trajectory",
]
SortField = Literal[
    "state",
    "total_accidents",
    "share_of_total_pct",
    "accidents_per_lakh_population",
    "national_rank",
]
SortOrder = Literal["asc", "desc"]


class StatisticsSourceMeta(BaseModel):
    dataset_id: str | None = None
    name: str
    source_agency: str
    source_url: str | None = None
    publication_year: int | None = None
    data_granularity: Literal["state"] = "state"
    available_metrics: list[str]
    unavailable_metrics: list[str]
    disclaimer: str


class StateStatRow(BaseModel):
    state: str
    country: str
    year: int
    source_sl_no: str | None = None
    is_national_total: bool
    total_accidents: int | None = None
    national_rank: int | None = None
    share_of_total_pct: float | None = None
    accidents_per_lakh_population: float | None = None
    accidents_per_10k_vehicles: float | None = None
    accidents_per_10k_km_roads: float | None = None
    roads_rate_is_provisional: bool


class StateExtreme(BaseModel):
    state: str
    total_accidents: int
    share_of_total_pct: float | None = None
    national_rank: int | None = None


class StatisticsOverviewResponse(BaseModel):
    latest_year: int
    national_total_accidents: int
    states_ut_count: int
    highest_state: StateExtreme
    lowest_state: StateExtreme
    source: StatisticsSourceMeta


class StateListResponse(BaseModel):
    year: int
    sort_by: SortField
    sort_order: SortOrder
    total_count: int
    limit: int
    offset: int
    items: list[StateStatRow]
    source: StatisticsSourceMeta


class StateDetailResponse(BaseModel):
    state: str
    country: str
    years_covered: list[int]
    records: list[StateStatRow]
    source: StatisticsSourceMeta


class AvailableYearsResponse(BaseModel):
    years: list[int]
    earliest_year: int | None = None
    latest_year: int | None = None
    source: StatisticsSourceMeta


class AnnualTrendPoint(BaseModel):
    year: int
    national_total_accidents: int
    yoy_change: int | None = None
    yoy_change_pct: float | None = None
    states_ut_count: int
    accidents_per_lakh_population: float | None = None


class StatisticsTrendsResponse(BaseModel):
    items: list[AnnualTrendPoint]
    source: StatisticsSourceMeta


class StateRankingItem(BaseModel):
    rank: int
    rank_basis: RankBasis
    state: str
    total_accidents: int
    share_of_total_pct: float | None = None
    accidents_per_lakh_population: float | None = None


class StatisticsRankingsResponse(BaseModel):
    year: int
    rank_basis: RankBasis
    highest: StateRankingItem | None = None
    lowest: StateRankingItem | None = None
    items: list[StateRankingItem]
    source: StatisticsSourceMeta


class GrowthStateItem(BaseModel):
    state: str
    from_year: int
    to_year: int
    previous_accidents: int | None = None
    current_accidents: int | None = None
    abs_change: int | None = None
    pct_change: float | None = None
    direction: GrowthDirection


class GrowthSummary(BaseModel):
    states_analyzed: int
    increased_count: int
    decreased_count: int
    unchanged_count: int
    unavailable_count: int
    national_previous_accidents: int | None = None
    national_current_accidents: int | None = None
    national_abs_change: int | None = None
    national_pct_change: float | None = None


class StatisticsGrowthResponse(BaseModel):
    from_year: int
    to_year: int
    summary: GrowthSummary
    items: list[GrowthStateItem]
    source: StatisticsSourceMeta


class MultiYearStateItem(BaseModel):
    state: str
    country: str
    accidents_by_year: dict[int, int | None]
    accidents_2021: int | None = None
    accidents_2022: int | None = None
    accidents_2023: int | None = None
    accidents_2024: int | None = None
    baseline_year: int | None = None
    latest_year: int | None = None
    abs_change_span: int | None = None
    pct_change_span: float | None = None
    mean_accidents: float | None = None
    mean_per_lakh_population: float | None = None
    years_with_data: int
    trajectory: TrajectoryType


class MultiYearSummary(BaseModel):
    total_states: int
    strictly_increasing_count: int
    strictly_decreasing_count: int
    mixed_count: int
    insufficient_data_count: int


class StatisticsMultiYearResponse(BaseModel):
    years: list[int]
    selected_states: list[str] | None = None
    summary: MultiYearSummary
    items: list[MultiYearStateItem]
    source: StatisticsSourceMeta


class AnalyticalInsight(BaseModel):
    id: str
    category: InsightCategory
    period: str
    title: str
    observation: str
    supporting_metric: str
    value: float | int | str
    state: str | None = None
    comparison_basis: str
    rank_basis: RankBasis | None = None
    limitation: str


class StatisticsInsightsResponse(BaseModel):
    year: int
    rank_basis: RankBasis
    insight_count: int
    insights: list[AnalyticalInsight]
    source: StatisticsSourceMeta


# --- Companion MoRTH 2024 State/UT aggregate schemas (Stage 7.7) ---

RoadCategory = Literal["national_highway", "state_highway", "other_roads"]
UrbanRuralAreaType = Literal["urban", "rural", "total"]


class CompanionSourceMeta(BaseModel):
    dataset_id: str
    metric_group: str
    name: str
    original_title: str | None = None
    source_agency: str
    source_url: str | None = None
    source_resource_id: str | None = None
    source_filename: str | None = None
    sha256_checksum: str | None = None
    source_updated_at: str | None = None
    publication_year: int | None = None
    data_granularity: Literal["state"] = "state"
    is_verified: bool


class StateCasualtyRow(BaseModel):
    country: str
    state: str
    year: int
    edition_year: int
    source_sl_no: str | None = None
    is_national_total: bool
    # Persons killed (Annexure 3)
    killed_dataset_id: str | None = None
    total_killed: int | None = None
    killed_national_rank: int | None = None
    killed_share_pct: float | None = None
    killed_per_lakh_population: float | None = None
    killed_per_10k_vehicles: float | None = None
    killed_per_10k_km_roads: float | None = None
    killed_roads_rate_is_provisional: bool
    # Persons injured (Annexure 4)
    injured_dataset_id: str | None = None
    total_injured: int | None = None
    injured_national_rank: int | None = None
    injured_share_pct: float | None = None
    injured_per_lakh_population: float | None = None
    injured_per_10k_vehicles: float | None = None
    injured_per_10k_km_roads: float | None = None
    injured_roads_rate_is_provisional: bool
    # Accident severity index (Annexure 6; non-additive ratio)
    severity_dataset_id: str | None = None
    severity_source_label: str | None = None
    severity_index: float | None = None
    severity_national_rank: int | None = None


class StateCasualtiesResponse(BaseModel):
    edition_year: int
    years_available: list[int]
    total_count: int
    limit: int
    offset: int
    items: list[StateCasualtyRow]
    sources: list[CompanionSourceMeta]
    disclaimer: str


class RoadCategoryStatRow(BaseModel):
    dataset_id: str
    country: str
    state: str
    year: int
    road_category: RoadCategory
    source_sl_no: str | None = None
    is_national_total: bool
    fatal_accidents: int | None = None
    total_accidents: int | None = None
    accidents_national_rank: int | None = None
    persons_killed: int | None = None
    killed_national_rank: int | None = None
    persons_injured: int | None = None
    injured_national_rank: int | None = None


class RoadCategoryStatsResponse(BaseModel):
    years_available: list[int]
    categories_available: list[RoadCategory]
    total_count: int
    limit: int
    offset: int
    items: list[RoadCategoryStatRow]
    sources: list[CompanionSourceMeta]
    disclaimer: str


class UrbanRuralStatRow(BaseModel):
    dataset_id: str
    country: str
    state: str
    year: int
    area_type: UrbanRuralAreaType
    source_sl_no: str | None = None
    is_national_total: bool
    total_accidents: int | None = None
    persons_killed: int | None = None
    grievously_injured: int | None = None
    minor_injured: int | None = None
    total_injured: int | None = None


class UrbanRuralStatsResponse(BaseModel):
    year: int
    years_available: list[int]
    total_count: int
    limit: int
    offset: int
    items: list[UrbanRuralStatRow]
    source: CompanionSourceMeta
    disclaimer: str
