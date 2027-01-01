import { apiRequest } from "../lib/api-client";
import type {
  BlackspotBreakdownResponse,
  BlackspotDistrictsResponse,
  BlackspotGeographicPrecision,
  BlackspotItem,
  BlackspotListResponse,
  BlackspotSortField,
  BlackspotSortOrder,
  BlackspotStatesResponse,
  BlackspotSummaryResponse,
} from "../types/api";

export interface FetchBlackspotsParams {
  state?: string;
  district?: string;
  roadNumber?: string;
  search?: string;
  hasAccidentSumMismatch?: boolean | null;
  hasFatalitySumMismatch?: boolean | null;
  geographicPrecision?: BlackspotGeographicPrecision | "";
  sortBy?: BlackspotSortField;
  order?: BlackspotSortOrder;
  limit?: number;
  offset?: number;
}

export function fetchBlackspots(
  params: FetchBlackspotsParams = {},
): Promise<BlackspotListResponse> {
  const qs = new URLSearchParams();
  if (params.state?.trim()) qs.set("state", params.state.trim());
  if (params.district?.trim()) qs.set("district", params.district.trim());
  if (params.roadNumber?.trim()) qs.set("road_number", params.roadNumber.trim());
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (
    params.hasAccidentSumMismatch !== undefined &&
    params.hasAccidentSumMismatch !== null
  ) {
    qs.set(
      "has_accident_sum_mismatch",
      String(params.hasAccidentSumMismatch),
    );
  }
  if (
    params.hasFatalitySumMismatch !== undefined &&
    params.hasFatalitySumMismatch !== null
  ) {
    qs.set(
      "has_fatality_sum_mismatch",
      String(params.hasFatalitySumMismatch),
    );
  }
  if (params.geographicPrecision) {
    qs.set("geographic_precision", params.geographicPrecision);
  }
  if (params.sortBy) qs.set("sort_by", params.sortBy);
  if (params.order) qs.set("order", params.order);
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const encoded = qs.toString();
  return apiRequest<BlackspotListResponse>(
    `/blackspots${encoded ? `?${encoded}` : ""}`,
  );
}

export function fetchBlackspotById(id: string): Promise<BlackspotItem> {
  return apiRequest<BlackspotItem>(`/blackspots/${encodeURIComponent(id)}`);
}

export function fetchBlackspotStates(): Promise<BlackspotStatesResponse> {
  return apiRequest<BlackspotStatesResponse>("/blackspots/states");
}

export function fetchBlackspotDistricts(
  state?: string,
): Promise<BlackspotDistrictsResponse> {
  const qs = state?.trim() ? `?state=${encodeURIComponent(state.trim())}` : "";
  return apiRequest<BlackspotDistrictsResponse>(`/blackspots/districts${qs}`);
}

export function fetchBlackspotSummary(): Promise<BlackspotSummaryResponse> {
  return apiRequest<BlackspotSummaryResponse>("/blackspots/summary");
}

export interface FetchBlackspotBreakdownParams {
  state?: string;
  district?: string;
  roadNumber?: string;
  topLimit?: number;
}

export function fetchBlackspotBreakdown(
  params: FetchBlackspotBreakdownParams = {},
): Promise<BlackspotBreakdownResponse> {
  const qs = new URLSearchParams();
  if (params.state?.trim()) qs.set("state", params.state.trim());
  if (params.district?.trim()) qs.set("district", params.district.trim());
  if (params.roadNumber?.trim()) qs.set("road_number", params.roadNumber.trim());
  if (params.topLimit !== undefined) qs.set("top_limit", String(params.topLimit));
  const encoded = qs.toString();
  return apiRequest<BlackspotBreakdownResponse>(
    `/blackspots/breakdown${encoded ? `?${encoded}` : ""}`,
  );
}
