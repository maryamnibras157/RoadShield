import { apiRequest } from "../lib/api-client";
import type {
  AvailableYearsResponse,
  RoadCategory,
  RoadCategoryStatsResponse,
  StateCasualtiesResponse,
  StateDetailResponse,
  StateListResponse,
  StatisticsGrowthResponse,
  StatisticsInsightsResponse,
  StatisticsMultiYearResponse,
  StatisticsOverviewResponse,
  StatisticsRankingsResponse,
  StatisticsSortField,
  StatisticsSortOrder,
  StatisticsTrendsResponse,
  UrbanRuralAreaType,
  UrbanRuralStatsResponse,
} from "../types/api";

export interface FetchStatesParams {
  year?: number | null;
  sortBy?: StatisticsSortField;
  order?: StatisticsSortOrder;
  limit?: number;
  offset?: number;
}

export function fetchStatisticsOverview(): Promise<StatisticsOverviewResponse> {
  return apiRequest<StatisticsOverviewResponse>("/statistics/overview");
}

export function fetchStatisticsYears(): Promise<AvailableYearsResponse> {
  return apiRequest<AvailableYearsResponse>("/statistics/years");
}

export function fetchStatisticsTrends(): Promise<StatisticsTrendsResponse> {
  return apiRequest<StatisticsTrendsResponse>("/statistics/trends");
}

export function fetchStatisticsStates(
  params: FetchStatesParams = {},
): Promise<StateListResponse> {
  const search = new URLSearchParams();
  if (params.year !== undefined && params.year !== null) {
    search.set("year", String(params.year));
  }
  if (params.sortBy) {
    search.set("sort_by", params.sortBy);
  }
  if (params.order) {
    search.set("order", params.order);
  }
  if (params.limit !== undefined) {
    search.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    search.set("offset", String(params.offset));
  }
  const qs = search.toString();
  return apiRequest<StateListResponse>(`/statistics/states${qs ? `?${qs}` : ""}`);
}

export function fetchStatisticsStateDetail(
  state: string,
): Promise<StateDetailResponse> {
  return apiRequest<StateDetailResponse>(
    `/statistics/states/${encodeURIComponent(state.trim())}`,
  );
}

export function fetchStatisticsRankings(
  year?: number | null,
): Promise<StatisticsRankingsResponse> {
  const qs = year !== undefined && year !== null ? `?year=${year}` : "";
  return apiRequest<StatisticsRankingsResponse>(`/statistics/rankings${qs}`);
}

export interface FetchGrowthParams {
  fromYear?: number | null;
  toYear?: number | null;
}

export function getStatisticsGrowth(
  params: FetchGrowthParams = {},
): Promise<StatisticsGrowthResponse> {
  const search = new URLSearchParams();
  if (params.fromYear !== undefined && params.fromYear !== null) {
    search.set("from_year", String(params.fromYear));
  }
  if (params.toYear !== undefined && params.toYear !== null) {
    search.set("to_year", String(params.toYear));
  }
  const qs = search.toString();
  return apiRequest<StatisticsGrowthResponse>(
    `/statistics/growth${qs ? `?${qs}` : ""}`,
  );
}

export function getMultiYearStatistics(
  states?: string[],
): Promise<StatisticsMultiYearResponse> {
  const cleaned = states?.map((s) => s.trim()).filter(Boolean) ?? [];
  const qs =
    cleaned.length > 0 ? `?states=${encodeURIComponent(cleaned.join(","))}` : "";
  return apiRequest<StatisticsMultiYearResponse>(`/statistics/multi-year${qs}`);
}

export function getStatisticsInsights(
  year?: number | null,
): Promise<StatisticsInsightsResponse> {
  const qs = year !== undefined && year !== null ? `?year=${year}` : "";
  return apiRequest<StatisticsInsightsResponse>(`/statistics/insights${qs}`);
}

export interface FetchCasualtiesParams {
  state?: string | null;
  year?: number | null;
  editionYear?: number | null;
  includeNationalTotal?: boolean;
  limit?: number;
  offset?: number;
}

export function fetchStateCasualties(
  params: FetchCasualtiesParams = {},
): Promise<StateCasualtiesResponse> {
  const search = new URLSearchParams();
  if (params.state && params.state.trim()) {
    search.set("state", params.state.trim());
  }
  if (params.year !== undefined && params.year !== null) {
    search.set("year", String(params.year));
  }
  if (params.editionYear !== undefined && params.editionYear !== null) {
    search.set("edition_year", String(params.editionYear));
  }
  if (params.includeNationalTotal !== undefined) {
    search.set("include_national_total", String(params.includeNationalTotal));
  }
  if (params.limit !== undefined) {
    search.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    search.set("offset", String(params.offset));
  }
  const qs = search.toString();
  return apiRequest<StateCasualtiesResponse>(
    `/statistics/casualties${qs ? `?${qs}` : ""}`,
  );
}

export interface FetchRoadCategoryParams {
  state?: string | null;
  year?: number | null;
  roadCategory?: RoadCategory | null;
  includeNationalTotal?: boolean;
  limit?: number;
  offset?: number;
}

export function fetchRoadCategoryStats(
  params: FetchRoadCategoryParams = {},
): Promise<RoadCategoryStatsResponse> {
  const search = new URLSearchParams();
  if (params.state && params.state.trim()) {
    search.set("state", params.state.trim());
  }
  if (params.year !== undefined && params.year !== null) {
    search.set("year", String(params.year));
  }
  if (params.roadCategory) {
    search.set("road_category", params.roadCategory);
  }
  if (params.includeNationalTotal !== undefined) {
    search.set("include_national_total", String(params.includeNationalTotal));
  }
  if (params.limit !== undefined) {
    search.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    search.set("offset", String(params.offset));
  }
  const qs = search.toString();
  return apiRequest<RoadCategoryStatsResponse>(
    `/statistics/road-categories${qs ? `?${qs}` : ""}`,
  );
}

export interface FetchUrbanRuralParams {
  state?: string | null;
  year?: number | null;
  areaType?: UrbanRuralAreaType | null;
  includeNationalTotal?: boolean;
  limit?: number;
  offset?: number;
}

export function fetchUrbanRuralStats(
  params: FetchUrbanRuralParams = {},
): Promise<UrbanRuralStatsResponse> {
  const search = new URLSearchParams();
  if (params.state && params.state.trim()) {
    search.set("state", params.state.trim());
  }
  if (params.year !== undefined && params.year !== null) {
    search.set("year", String(params.year));
  }
  if (params.areaType) {
    search.set("area_type", params.areaType);
  }
  if (params.includeNationalTotal !== undefined) {
    search.set("include_national_total", String(params.includeNationalTotal));
  }
  if (params.limit !== undefined) {
    search.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    search.set("offset", String(params.offset));
  }
  const qs = search.toString();
  return apiRequest<UrbanRuralStatsResponse>(
    `/statistics/urban-rural${qs ? `?${qs}` : ""}`,
  );
}
