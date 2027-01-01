export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiErrorPayload {
  error: ApiErrorBody;
}

export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface DatabaseHealthResponse {
  status: "ok" | "unavailable";
  connected: boolean;
  postgis_available: boolean;
  postgis_version: string | null;
  message: string;
}

export interface PlatformMetaResponse {
  name: string;
  full_title: string;
  version: string;
  environment: string;
  api_prefix: string;
  focus_country: string;
  focus_state: string;
  jwt_enabled: boolean;
  data_status: "not_loaded";
  dataset_count: number;
}

export interface AuthStatusResponse {
  jwt_enabled: boolean;
  algorithm: string;
  token_expiry_minutes: number;
  status: string;
  message: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember_me: boolean;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface MessageResponse {
  message: string;
}

export interface OverviewFilterState {
  country: string;
  state: string;
  district: string;
  year: string;
  severity: string;
}

export interface OverviewFilterOptionsResponse {
  data_available: boolean;
  message: string;
  countries: string[];
  states: string[];
  districts: string[];
  years: number[];
  severities: string[];
}

export interface OverviewSummary {
  total_accidents: number | null;
  total_fatalities: number | null;
  total_injuries: number | null;
  total_hotspots: number | null;
}

export interface TimeSeriesPoint {
  year: number;
  accidents: number;
  fatalities: number;
  injuries: number;
}

export interface DistributionItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
}

export interface MapPoint {
  id: string;
  latitude: number;
  longitude: number;
  severity: string;
  label: string | null;
  district: string | null;
  state: string;
  year: number;
  fatalities: number;
  injuries: number;
}

export interface InsightItem {
  category: "trend" | "severity" | "geography" | "distribution";
  title: string;
  description: string;
  evidence: string;
}

export interface DatasetAttribution {
  name: string;
  source_agency: string;
  region_scope: string;
  publication_year: number | null;
}

export interface OverviewResponse {
  data_available: boolean;
  message: string;
  filters_applied: {
    country: string | null;
    state: string | null;
    district: string | null;
    year: number | null;
    severity: string | null;
  };
  summary: OverviewSummary;
  accidents_over_time: TimeSeriesPoint[];
  fatalities_over_time: TimeSeriesPoint[];
  severity_distribution: DistributionItem[];
  category_distribution: DistributionItem[];
  map_points: MapPoint[];
  insights: InsightItem[];
  sources: DatasetAttribution[];
}

export interface MapFilterState {
  country: string;
  state: string;
  district: string;
  year: string;
  severity: string;
  category: string;
}

export interface MapFilterOptionsResponse {
  data_available: boolean;
  message: string;
  countries: string[];
  states: string[];
  districts: string[];
  years: number[];
  severities: string[];
  categories: string[];
}

export interface AccidentMapPoint {
  id: string;
  latitude: number;
  longitude: number;
  location_label: string | null;
  country: string;
  state: string;
  district: string | null;
  year: number;
  occurred_at: string | null;
  severity: string;
  category: string | null;
  fatalities: number;
  injuries: number;
  contributing_factors: string | null;
  source_name: string;
  source_agency: string;
  publication_year: number | null;
}

export interface DistrictAggregate {
  country: string;
  state: string;
  district: string;
  record_count: number;
  fatalities: number;
  injuries: number;
  severity_distribution: Record<string, number>;
  years: number[];
  sources: string[];
}

export interface HotspotFeature {
  id: string;
  hotspot_code: string;
  label: string;
  country: string;
  state: string;
  district: string | null;
  year: number | null;
  severity: string | null;
  accident_count: number;
  center_lat: number;
  center_lng: number;
  boundary_geojson: Record<string, unknown> | null;
  severity_distribution: Record<string, number>;
  analysis_period: string | null;
  method: string | null;
  source_name: string;
  source_agency: string;
}

export interface DensityCell {
  id: string;
  lat_min: number;
  lat_max: number;
  lng_min: number;
  lng_max: number;
  center_lat: number;
  center_lng: number;
  count: number;
  fatal_count: number;
  intensity: number;
}

export interface MapBounds {
  min_lat: number;
  min_lng: number;
  max_lat: number;
  max_lng: number;
}

export interface MapDataResponse {
  data_available: boolean;
  message: string;
  precision_mode: "none" | "exact" | "district" | "mixed";
  total_matching_records: number;
  exact_coordinate_count: number;
  district_only_count: number;
  points: AccidentMapPoint[];
  points_truncated: boolean;
  district_aggregates: DistrictAggregate[];
  hotspots: HotspotFeature[];
  density_cells: DensityCell[];
  bounds: MapBounds | null;
  density_grid_degrees: number;
  methodology_note: string;
}

export type DataLevel = "incident" | "district" | "state";
export type CompareType = "year" | "district" | "category";

export interface AnalysisFilterState {
  dataLevel: DataLevel;
  country: string;
  state: string;
  district: string;
  year: string;
  severity: string;
  category: string;
}

export interface DataLevelOption {
  key: DataLevel;
  label: string;
  description: string;
  record_rows: number;
  total_accidents: number;
}

export interface AnalysisFiltersResponse {
  data_level: DataLevel;
  data_available: boolean;
  message: string;
  available_levels: DataLevelOption[];
  countries: string[];
  states: string[];
  districts: string[];
  years: number[];
  severities: string[];
  categories: string[];
}

export interface TemporalPoint {
  label: string;
  accidents: number;
  fatalities: number;
  injuries: number;
}

export interface TemporalAnalysisPayload {
  yearly: TemporalPoint[];
  monthly: TemporalPoint[];
  day_of_week: TemporalPoint[];
  time_of_day: TemporalPoint[];
  timestamp_supported: boolean;
  timestamp_note: string;
}

export interface SeverityBucket {
  key: "fatal" | "serious_injury" | "minor_injury" | "other";
  label: string;
  count: number;
  percentage: number;
  explanation: string;
}

export interface FactorItem {
  value: string;
  count: number;
  percentage: number;
}

export interface FactorGroup {
  key:
    | "road_condition"
    | "weather_condition"
    | "vehicle_factor"
    | "human_factor"
    | "traffic_condition";
  label: string;
  explanation: string;
  total_labeled: number;
  items: FactorItem[];
}

export interface GeoComparisonItem {
  name: string;
  level: "state" | "district";
  accidents: number;
  fatalities: number;
  injuries: number;
  share_percentage: number;
}

export interface GeoTrendSeries {
  location: string;
  yearly: TemporalPoint[];
}

export interface GeographicAnalysisPayload {
  state_comparisons: GeoComparisonItem[];
  district_comparisons: GeoComparisonItem[];
  concentration_note: string | null;
  trends: GeoTrendSeries[];
}

export interface AnalysisResponse {
  data_level: DataLevel;
  data_available: boolean;
  message: string;
  total_accidents: number;
  total_fatalities: number;
  total_injuries: number;
  temporal: TemporalAnalysisPayload;
  severity_buckets: SeverityBucket[];
  severity_raw: FactorItem[];
  contributing_factors: FactorGroup[];
  unavailable_factors: string[];
  geography: GeographicAnalysisPayload;
}

export interface ComparisonEntitySummary {
  label: string;
  accidents: number;
  fatalities: number;
  injuries: number;
  severity_breakdown: FactorItem[];
}

export interface ComparisonResponse {
  data_level: DataLevel;
  compare_type: CompareType;
  data_available: boolean;
  message: string;
  entity_a: ComparisonEntitySummary | null;
  entity_b: ComparisonEntitySummary | null;
  accident_diff: number | null;
  accident_diff_pct: number | null;
  summary_text: string | null;
}

export type RiskBand = "high" | "moderate" | "lower";

export interface DataReadinessSummary {
  verified_incident_rows: number;
  verified_aggregate_rows: number;
  missing_values: Record<string, number>;
  inconsistent_records: number;
  inconsistency_notes: string[];
  severity_class_distribution: Record<string, number>;
  excluded_leakage_columns: string[];
  ready_for_training: boolean;
  blocking_reasons: string[];
  status_message: string;
}

export interface GeographicRiskItem {
  location: string;
  state: string;
  accident_count: number;
  fatalities: number;
  injuries: number;
  fatal_share_pct: number;
  historical_concentration_score: number;
  historical_band: RiskBand;
  data_basis: string;
}

export interface HistoricalRiskTrendPoint {
  year: number;
  accidents: number;
  fatalities: number;
  fatal_share_pct: number;
}

export interface HighPriorityArea {
  identifier: string;
  label: string;
  state: string;
  district: string | null;
  verified_records: number;
  analysis_period: string | null;
  method: string;
  basis: "identified_hotspot" | "historical_concentration";
}

export interface ModelEvaluationSummary {
  id: string;
  model_name: string;
  task_type: string;
  training_methodology: string;
  testing_methodology: string;
  preprocessing_summary: string;
  training_rows: number;
  testing_rows: number;
  accuracy: number;
  precision_weighted: number;
  recall_weighted: number;
  f1_weighted: number;
  confusion_labels: string[];
  confusion_matrix: number[][];
  trained_at: string;
  notes: string | null;
}

export interface RiskAnalysisResponse {
  data_available: boolean;
  message: string;
  readiness: DataReadinessSummary;
  geographic_risk: GeographicRiskItem[];
  historical_patterns: HistoricalRiskTrendPoint[];
  high_priority_areas: HighPriorityArea[];
  model_evaluation: ModelEvaluationSummary | null;
  methodology_steps: string[];
  limitations: string[];
}

export type PriorityLevel = "high" | "medium" | "low";

export interface RecommendationItem {
  id: string;
  category: string;
  identified_issue: string;
  supporting_data: string;
  geographic_area: string;
  suggested_intervention: string;
  reason_for_recommendation: string;
  priority_level: PriorityLevel;
  data_limitations: string;
}

export interface DecisionSupportResponse {
  data_available: boolean;
  message: string;
  evidence_notice: string;
  recommendation_count: number;
  recommendations: RecommendationItem[];
}

export type DataGranularity = "incident" | "district" | "state";

export interface OfficialCatalogEntry {
  key: string;
  source_name: string;
  original_title: string;
  source_agency: string;
  source_url: string;
  publication_year: string;
  geographic_coverage: string;
  data_granularity: string;
  available_fields: string[];
  format_notes: string;
  data_limitations: string;
  import_status: "reference_only";
}

export type DatasetStorageTable =
  | "accident_records"
  | "state_annual_statistics"
  | "official_blackspots"
  | "state_annual_casualties"
  | "state_annual_road_category_stats"
  | "state_urban_rural_statistics"
  | "both"
  | "none";

export interface DatasetSourceItem {
  id: string;
  name: string;
  original_title: string | null;
  source_agency: string;
  source_url: string | null;
  source_resource_id: string | null;
  source_filename: string | null;
  sha256_checksum: string | null;
  source_updated_at: string | null;
  region_scope: string;
  data_granularity: string;
  publication_year: number | null;
  available_fields: string[];
  imported_at: string | null;
  notes: string | null;
  is_verified: boolean;
  record_rows: number;
  total_accidents: number;
  state_stat_rows: number;
  state_ut_stat_rows: number;
  national_total_stat_rows: number;
  official_blackspot_rows: number;
  casualty_stat_rows: number;
  road_category_stat_rows: number;
  urban_rural_stat_rows: number;
  storage_table: DatasetStorageTable;
}

export interface ValidationIssue {
  row: number;
  column: string;
  message: string;
}

export interface CsvPreviewResponse {
  filename: string;
  file_size_bytes: number;
  file_valid: boolean;
  total_rows: number;
  valid_row_count: number;
  invalid_row_count: number;
  duplicate_row_count: number;
  geographic_warnings: number;
  detected_columns: string[];
  missing_required_columns: string[];
  missing_values: Record<string, number>;
  preview_rows: Array<Record<string, unknown>>;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  ready_to_import: boolean;
}

export interface CsvImportSummaryResponse {
  dataset_id: string;
  dataset_name: string;
  data_granularity: DataGranularity;
  rows_total: number;
  rows_imported: number;
  rows_skipped_invalid: number;
  rows_skipped_duplicate: number;
  exact_coordinate_rows: number;
  district_or_state_rows: number;
  imported_at: string;
  message: string;
}

export type RankBasis = "morth_official" | "derived_from_total_accidents";
export type StatisticsSortField =
  | "state"
  | "total_accidents"
  | "share_of_total_pct"
  | "accidents_per_lakh_population"
  | "national_rank";
export type StatisticsSortOrder = "asc" | "desc";

export interface StatisticsSourceMeta {
  dataset_id: string | null;
  name: string;
  source_agency: string;
  source_url: string | null;
  publication_year: number | null;
  data_granularity: "state";
  available_metrics: string[];
  unavailable_metrics: string[];
  disclaimer: string;
}

export interface StateStatRow {
  state: string;
  country: string;
  year: number;
  source_sl_no: string | null;
  is_national_total: boolean;
  total_accidents: number | null;
  national_rank: number | null;
  share_of_total_pct: number | null;
  accidents_per_lakh_population: number | null;
  accidents_per_10k_vehicles: number | null;
  accidents_per_10k_km_roads: number | null;
  roads_rate_is_provisional: boolean;
}

export interface StateExtreme {
  state: string;
  total_accidents: number;
  share_of_total_pct: number | null;
  national_rank: number | null;
}

export interface StatisticsOverviewResponse {
  latest_year: number;
  national_total_accidents: number;
  states_ut_count: number;
  highest_state: StateExtreme;
  lowest_state: StateExtreme;
  source: StatisticsSourceMeta;
}

export interface StateListResponse {
  year: number;
  sort_by: StatisticsSortField;
  sort_order: StatisticsSortOrder;
  total_count: number;
  limit: number;
  offset: number;
  items: StateStatRow[];
  source: StatisticsSourceMeta;
}

export interface StateDetailResponse {
  state: string;
  country: string;
  years_covered: number[];
  records: StateStatRow[];
  source: StatisticsSourceMeta;
}

export interface AvailableYearsResponse {
  years: number[];
  earliest_year: number | null;
  latest_year: number | null;
  source: StatisticsSourceMeta;
}

export interface AnnualTrendPoint {
  year: number;
  national_total_accidents: number;
  yoy_change: number | null;
  yoy_change_pct: number | null;
  states_ut_count: number;
  accidents_per_lakh_population: number | null;
}

export interface StatisticsTrendsResponse {
  items: AnnualTrendPoint[];
  source: StatisticsSourceMeta;
}

export interface StateRankingItem {
  rank: number;
  rank_basis: RankBasis;
  state: string;
  total_accidents: number;
  share_of_total_pct: number | null;
  accidents_per_lakh_population: number | null;
}

export interface StatisticsRankingsResponse {
  year: number;
  rank_basis: RankBasis;
  highest: StateRankingItem | null;
  lowest: StateRankingItem | null;
  items: StateRankingItem[];
  source: StatisticsSourceMeta;
}

export type GrowthDirection =
  | "increased"
  | "decreased"
  | "unchanged"
  | "unavailable";

export type TrajectoryType =
  | "strictly_increasing"
  | "strictly_decreasing"
  | "mixed"
  | "insufficient_data";

export type InsightCategory =
  | "highest_volume"
  | "lowest_volume"
  | "highest_population_rate"
  | "lowest_population_rate"
  | "national_yoy_change"
  | "state_growth_leader"
  | "state_decline_leader"
  | "share_concentration"
  | "volume_vs_rate_divergence"
  | "multi_year_trajectory";

export interface GrowthStateItem {
  state: string;
  from_year: number;
  to_year: number;
  previous_accidents: number | null;
  current_accidents: number | null;
  abs_change: number | null;
  pct_change: number | null;
  direction: GrowthDirection;
}

export interface GrowthSummary {
  states_analyzed: number;
  increased_count: number;
  decreased_count: number;
  unchanged_count: number;
  unavailable_count: number;
  national_previous_accidents: number | null;
  national_current_accidents: number | null;
  national_abs_change: number | null;
  national_pct_change: number | null;
}

export interface StatisticsGrowthResponse {
  from_year: number;
  to_year: number;
  summary: GrowthSummary;
  items: GrowthStateItem[];
  source: StatisticsSourceMeta;
}

export interface MultiYearStateItem {
  state: string;
  country: string;
  accidents_by_year: Record<string, number | null>;
  accidents_2021: number | null;
  accidents_2022: number | null;
  accidents_2023: number | null;
  accidents_2024: number | null;
  baseline_year: number | null;
  latest_year: number | null;
  abs_change_span: number | null;
  pct_change_span: number | null;
  mean_accidents: number | null;
  mean_per_lakh_population: number | null;
  years_with_data: number;
  trajectory: TrajectoryType;
}

export interface MultiYearSummary {
  total_states: number;
  strictly_increasing_count: number;
  strictly_decreasing_count: number;
  mixed_count: number;
  insufficient_data_count: number;
}

export interface StatisticsMultiYearResponse {
  years: number[];
  selected_states: string[] | null;
  summary: MultiYearSummary;
  items: MultiYearStateItem[];
  source: StatisticsSourceMeta;
}

export interface AnalyticalInsight {
  id: string;
  category: InsightCategory;
  period: string;
  title: string;
  observation: string;
  supporting_metric: string;
  value: number | string;
  state: string | null;
  comparison_basis: string;
  rank_basis: RankBasis | null;
  limitation: string;
}

export interface StatisticsInsightsResponse {
  year: number;
  rank_basis: RankBasis;
  insight_count: number;
  insights: AnalyticalInsight[];
  source: StatisticsSourceMeta;
}

// --- Companion MoRTH 2024 State/UT aggregate types (Stage 7.8) ---

export type RoadCategory = "national_highway" | "state_highway" | "other_roads";
export type UrbanRuralAreaType = "urban" | "rural" | "total";

export interface CompanionSourceMeta {
  dataset_id: string;
  metric_group: string;
  name: string;
  original_title: string | null;
  source_agency: string;
  source_url: string | null;
  source_resource_id: string | null;
  source_filename: string | null;
  sha256_checksum: string | null;
  source_updated_at: string | null;
  publication_year: number | null;
  data_granularity: "state";
  is_verified: boolean;
}

export interface StateCasualtyRow {
  country: string;
  state: string;
  year: number;
  edition_year: number;
  source_sl_no: string | null;
  is_national_total: boolean;
  killed_dataset_id: string | null;
  total_killed: number | null;
  killed_national_rank: number | null;
  killed_share_pct: number | null;
  killed_per_lakh_population: number | null;
  killed_per_10k_vehicles: number | null;
  killed_per_10k_km_roads: number | null;
  killed_roads_rate_is_provisional: boolean;
  injured_dataset_id: string | null;
  total_injured: number | null;
  injured_national_rank: number | null;
  injured_share_pct: number | null;
  injured_per_lakh_population: number | null;
  injured_per_10k_vehicles: number | null;
  injured_per_10k_km_roads: number | null;
  injured_roads_rate_is_provisional: boolean;
  severity_dataset_id: string | null;
  severity_source_label: string | null;
  severity_index: number | null;
  severity_national_rank: number | null;
}

export interface StateCasualtiesResponse {
  edition_year: number;
  years_available: number[];
  total_count: number;
  limit: number;
  offset: number;
  items: StateCasualtyRow[];
  sources: CompanionSourceMeta[];
  disclaimer: string;
}

export interface RoadCategoryStatRow {
  dataset_id: string;
  country: string;
  state: string;
  year: number;
  road_category: RoadCategory;
  source_sl_no: string | null;
  is_national_total: boolean;
  fatal_accidents: number | null;
  total_accidents: number | null;
  accidents_national_rank: number | null;
  persons_killed: number | null;
  killed_national_rank: number | null;
  persons_injured: number | null;
  injured_national_rank: number | null;
}

export interface RoadCategoryStatsResponse {
  years_available: number[];
  categories_available: RoadCategory[];
  total_count: number;
  limit: number;
  offset: number;
  items: RoadCategoryStatRow[];
  sources: CompanionSourceMeta[];
  disclaimer: string;
}

export interface UrbanRuralStatRow {
  dataset_id: string;
  country: string;
  state: string;
  year: number;
  area_type: UrbanRuralAreaType;
  source_sl_no: string | null;
  is_national_total: boolean;
  total_accidents: number | null;
  persons_killed: number | null;
  grievously_injured: number | null;
  minor_injured: number | null;
  total_injured: number | null;
}

export interface UrbanRuralStatsResponse {
  year: number;
  years_available: number[];
  total_count: number;
  limit: number;
  offset: number;
  items: UrbanRuralStatRow[];
  source: CompanionSourceMeta;
  disclaimer: string;
}

export type BlackspotGeographicPrecision = "chainage" | "location_name";
export type BlackspotSortField =
  | "source_row_number"
  | "state"
  | "district_traffic_unit"
  | "accidents_total_reported"
  | "fatalities_total_reported";
export type BlackspotSortOrder = "asc" | "desc";

export interface BlackspotSourceMeta {
  dataset_id: string | null;
  name: string;
  original_title: string | null;
  source_agency: string;
  source_url: string | null;
  publication_year: number | null;
  assessment_period: string;
  data_granularity: "blackspot";
  sha256_checksum: string | null;
  disclaimer: string;
}

export interface BlackspotItem {
  id: string;
  source_row_number: number;
  country: string;
  source_state: string;
  state: string;
  district_raw: string;
  district_traffic_unit: string;
  police_station_raw: string | NoneOrString;
  police_station: string | null;
  road_number_raw: string;
  road_number_normalized: string | null;
  location_name_raw: string;
  location_name: string;
  chainage_start_raw: string | null;
  chainage_end_raw: string | null;
  accidents_2016: number | null;
  accidents_2017: number | null;
  accidents_2018: number | null;
  accidents_total_reported: number | null;
  fatalities_2016: number | null;
  fatalities_2017: number | null;
  fatalities_2018: number | null;
  fatalities_total_reported: number | null;
  has_accident_sum_mismatch: boolean;
  has_fatality_sum_mismatch: boolean;
  has_chainage_format_note: boolean;
  geographic_precision: BlackspotGeographicPrecision;
  assessment_period: string;
  source: BlackspotSourceMeta;
}

type NoneOrString = string | null;

export interface BlackspotListResponse {
  total_count: number;
  limit: number;
  offset: number;
  sort_by: BlackspotSortField;
  sort_order: BlackspotSortOrder;
  items: BlackspotItem[];
  source: BlackspotSourceMeta;
}

export interface BlackspotStatesResponse {
  total_count: number;
  states: string[];
  source: BlackspotSourceMeta;
}

export interface BlackspotDistrictsResponse {
  state_filter: string | null;
  total_count: number;
  districts: string[];
  source: BlackspotSourceMeta;
}

export interface BlackspotPrecisionBreakdown {
  chainage: number;
  location_name: number;
}

export interface BlackspotSummaryResponse {
  total_records: number;
  distinct_source_states: number;
  distinct_canonical_states: number;
  assessment_period: string;
  total_reported_accidents: number;
  total_reported_fatalities: number;
  accident_sum_mismatch_count: number;
  fatality_sum_mismatch_count: number;
  chainage_format_note_count: number;
  geographic_precision_breakdown: BlackspotPrecisionBreakdown;
  unreported_states_note: string;
  source: BlackspotSourceMeta;
}

export interface BlackspotBreakdownFilters {
  state: string | null;
  district: string | null;
  road_number: string | null;
}

export interface BlackspotStateBreakdownItem {
  state: string;
  record_count: number;
  total_reported_accidents: number;
  total_reported_fatalities: number;
  accident_sum_mismatch_count: number;
  fatality_sum_mismatch_count: number;
}

export interface BlackspotDistrictBreakdownItem {
  state: string;
  district_traffic_unit: string;
  record_count: number;
  total_reported_accidents: number;
  total_reported_fatalities: number;
}

export interface BlackspotHighwayBreakdownItem {
  highway_label: string;
  is_unspecified_number: boolean;
  record_count: number;
  total_reported_accidents: number;
  total_reported_fatalities: number;
}

export interface BlackspotTopFatalityItem {
  id: string;
  source_row_number: number;
  state: string;
  district_traffic_unit: string;
  road_number_raw: string;
  road_number_normalized: string | null;
  location_name: string;
  chainage_start_raw: string | null;
  chainage_end_raw: string | null;
  accidents_total_reported: number | null;
  fatalities_total_reported: number | null;
  geographic_precision: BlackspotGeographicPrecision;
  has_accident_sum_mismatch: boolean;
  has_fatality_sum_mismatch: boolean;
  has_chainage_format_note: boolean;
}

export interface BlackspotDataQualitySummary {
  total_records: number;
  distinct_states: number;
  distinct_districts: number;
  distinct_highways: number;
  total_reported_accidents: number;
  total_reported_fatalities: number;
  accident_sum_mismatch_count: number;
  fatality_sum_mismatch_count: number;
  chainage_format_note_count: number;
  unspecified_highway_count: number;
  geographic_precision_breakdown: BlackspotPrecisionBreakdown;
}

export interface BlackspotBreakdownResponse {
  assessment_period: string;
  filters: BlackspotBreakdownFilters;
  data_quality: BlackspotDataQualitySummary;
  state_breakdown: BlackspotStateBreakdownItem[];
  district_breakdown: BlackspotDistrictBreakdownItem[];
  highway_breakdown: BlackspotHighwayBreakdownItem[];
  highest_fatality_records: BlackspotTopFatalityItem[];
  methodology_note: string;
  source: BlackspotSourceMeta;
}

export interface StateChoroplethProperties {
  canonical_state: string;
  source_name: string;
  iso_code: string | null;
  year: number;
  total_accidents: number | null;
  rank: number | null;
  rank_basis: RankBasis;
  national_rank_official: number | null;
  share_of_total_pct: number | null;
  accidents_per_lakh_population: number | null;
  accidents_per_10k_vehicles: number | null;
  accidents_per_10k_km_roads: number | null;
  roads_rate_is_provisional: boolean;
  rank_by_year: Record<string, number | null>;
}

export interface StateChoroplethFeature {
  type: "Feature";
  geometry: Record<string, unknown>;
  properties: StateChoroplethProperties;
}

export interface StateChoroplethResponse {
  label: string;
  year: number;
  available_years: number[];
  rank_basis: RankBasis;
  rank_basis_by_year: Record<string, RankBasis>;
  feature_count: number;
  national_total_accidents: number | null;
  min_accidents: number | null;
  max_accidents: number | null;
  color_breaks: number[];
  features: StateChoroplethFeature[];
  source: StatisticsSourceMeta;
  boundary_attribution: string;
  boundary_license: string;
  boundary_year_note: string | null;
  boundary_sha256: string;
  simplification_tolerance_deg: number;
  disclaimer: string;
}
