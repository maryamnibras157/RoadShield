import { apiRequest } from "../lib/api-client";
import type {
  AuthStatusResponse,
  DatabaseHealthResponse,
  HealthResponse,
  PlatformMetaResponse,
} from "../types/api";

export function fetchApiHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health");
}

export async function fetchDatabaseHealth(): Promise<DatabaseHealthResponse> {
  const response = await fetch(
    `${(import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1").replace(/\/+$/, "")}/health/db`,
    { headers: { Accept: "application/json" } },
  );
  if (response.status === 200 || response.status === 503) {
    return (await response.json()) as DatabaseHealthResponse;
  }
  throw new Error(`Unexpected database health response (${response.status}).`);
}

export function fetchPlatformMeta(): Promise<PlatformMetaResponse> {
  return apiRequest<PlatformMetaResponse>("/meta");
}

export function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiRequest<AuthStatusResponse>("/auth/status");
}
