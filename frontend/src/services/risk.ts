import { apiRequest } from "../lib/api-client";
import type { RiskAnalysisResponse } from "../types/api";

export function fetchRiskAnalysis(): Promise<RiskAnalysisResponse> {
  return apiRequest<RiskAnalysisResponse>("/risk/analysis");
}
