import { apiRequest } from "../lib/api-client";
import type {
  AnalysisFilterState,
  AnalysisFiltersResponse,
  AnalysisResponse,
  CompareType,
  ComparisonResponse,
  DataLevel,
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

export function fetchAnalysisFilters(
  filters: Pick<AnalysisFilterState, "dataLevel" | "country" | "state" | "district">,
): Promise<AnalysisFiltersResponse> {
  const query = buildQuery({
    data_level: filters.dataLevel,
    country: filters.country,
    state: filters.state,
    district: filters.district,
  });
  return apiRequest<AnalysisFiltersResponse>(`/analysis/filters${query}`);
}

export function fetchAnalysisData(
  filters: AnalysisFilterState,
): Promise<AnalysisResponse> {
  const query = buildQuery({
    data_level: filters.dataLevel,
    country: filters.country,
    state: filters.state,
    district: filters.district,
    year: filters.year,
    severity: filters.severity,
    category: filters.category,
  });
  return apiRequest<AnalysisResponse>(`/analysis${query}`);
}

export function fetchComparison(params: {
  dataLevel: DataLevel;
  compareType: CompareType;
  valueA: string;
  valueB: string;
  country?: string;
  state?: string;
}): Promise<ComparisonResponse> {
  const query = buildQuery({
    data_level: params.dataLevel,
    compare_type: params.compareType,
    value_a: params.valueA,
    value_b: params.valueB,
    country: params.country,
    state: params.state,
  });
  return apiRequest<ComparisonResponse>(`/analysis/compare${query}`);
}
