import { apiRequest } from "../lib/api-client";
import type { DecisionSupportResponse } from "../types/api";

export function fetchRecommendations(params?: {
  country?: string;
  state?: string;
  district?: string;
}): Promise<DecisionSupportResponse> {
  const search = new URLSearchParams();
  if (params?.country) search.set("country", params.country);
  if (params?.state) search.set("state", params.state);
  if (params?.district) search.set("district", params.district);
  const qs = search.toString();
  return apiRequest<DecisionSupportResponse>(
    `/decision-support/recommendations${qs ? `?${qs}` : ""}`,
  );
}
