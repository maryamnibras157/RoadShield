import { apiRequest } from "../lib/api-client";
import type {
  MapDataResponse,
  MapFilterOptionsResponse,
  MapFilterState,
  StateChoroplethResponse,
} from "../types/api";

function buildQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && value.trim()) {
      search.set(key, value.trim());
    }
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export function fetchMapFilters(
  filters: Pick<MapFilterState, "country" | "state" | "district">,
): Promise<MapFilterOptionsResponse> {
  const query = buildQuery({
    country: filters.country,
    state: filters.state,
    district: filters.district,
  });
  return apiRequest<MapFilterOptionsResponse>(`/map/filters${query}`);
}

export function fetchMapData(filters: MapFilterState): Promise<MapDataResponse> {
  const query = buildQuery({
    country: filters.country,
    state: filters.state,
    district: filters.district,
    year: filters.year,
    severity: filters.severity,
    category: filters.category,
  });
  return apiRequest<MapDataResponse>(`/map/data${query}`);
}

export function fetchStateChoropleth(
  year?: number | null,
): Promise<StateChoroplethResponse> {
  const qs = year !== undefined && year !== null ? `?year=${year}` : "";
  return apiRequest<StateChoroplethResponse>(`/map/state-choropleth${qs}`);
}
