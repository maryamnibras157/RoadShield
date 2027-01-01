import { apiRequest } from "../lib/api-client";
import type {
  OverviewFilterOptionsResponse,
  OverviewFilterState,
  OverviewResponse,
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

export function fetchOverviewFilters(
  filters: Pick<OverviewFilterState, "country" | "state" | "district">,
): Promise<OverviewFilterOptionsResponse> {
  const query = buildQuery({
    country: filters.country,
    state: filters.state,
    district: filters.district,
  });
  return apiRequest<OverviewFilterOptionsResponse>(`/overview/filters${query}`);
}

export function fetchOverviewData(
  filters: OverviewFilterState,
): Promise<OverviewResponse> {
  const query = buildQuery({
    country: filters.country,
    state: filters.state,
    district: filters.district,
    year: filters.year,
    severity: filters.severity,
  });
  return apiRequest<OverviewResponse>(`/overview${query}`);
}
