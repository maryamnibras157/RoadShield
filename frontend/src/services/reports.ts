import { env } from "../config/env";
import { ApiError } from "../lib/api-client";
import { getStoredToken } from "../lib/auth-storage";

export type CsvDatasetKey =
  | "accidents-summary"
  | "severity-breakdown"
  | "hotspots"
  | "recommendations";

export type StateCsvDatasetKey =
  | "state-annual"
  | "growth"
  | "multi-year"
  | "insights";

export interface StateStatisticsExportParams {
  year?: number | null;
  fromYear?: number | null;
  toYear?: number | null;
  states?: string[];
}

function buildQuery(params: {
  country?: string;
  state?: string;
  district?: string;
  year?: string;
}): string {
  const search = new URLSearchParams();
  if (params.country) search.set("country", params.country);
  if (params.state) search.set("state", params.state);
  if (params.district) search.set("district", params.district);
  if (params.year) search.set("year", params.year);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function buildStateQuery(params: StateStatisticsExportParams): string {
  const search = new URLSearchParams();
  if (params.year !== undefined && params.year !== null) {
    search.set("year", String(params.year));
  }
  if (params.fromYear !== undefined && params.fromYear !== null) {
    search.set("from_year", String(params.fromYear));
  }
  if (params.toYear !== undefined && params.toYear !== null) {
    search.set("to_year", String(params.toYear));
  }
  const cleanedStates = params.states?.map((s) => s.trim()).filter(Boolean) ?? [];
  if (cleanedStates.length > 0) {
    search.set("states", cleanedStates.join(","));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function extractFilenameFromHeader(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename="?([^";]+)"?/i);
  return plainMatch?.[1]?.trim() || null;
}

async function downloadFile(
  path: string,
  fallbackFilename: string,
): Promise<string> {
  const token = getStoredToken();
  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    let message = `Download failed with status ${response.status}.`;
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      if (payload.error?.message) {
        message = payload.error.message;
      }
    } catch {
      // Ignore non-JSON error body.
    }
    throw new ApiError(message, response.status, `http_${response.status}`);
  }

  const resolvedFilename =
    extractFilenameFromHeader(response.headers.get("content-disposition")) ??
    fallbackFilename;

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = resolvedFilename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
  return resolvedFilename;
}

export function downloadPdfReport(params: {
  country?: string;
  state?: string;
  district?: string;
  year?: string;
}): Promise<string> {
  return downloadFile(
    `/reports/pdf${buildQuery(params)}`,
    "roadshield-safety-report.pdf",
  );
}

export function downloadCsvExport(
  dataset: CsvDatasetKey,
  params: {
    country?: string;
    state?: string;
    district?: string;
    year?: string;
  },
): Promise<string> {
  return downloadFile(
    `/reports/csv/${dataset}${buildQuery(params)}`,
    `roadshield-${dataset}.csv`,
  );
}

export function downloadStateStatisticsPdf(
  params: Omit<StateStatisticsExportParams, "states"> = {},
): Promise<string> {
  const fallback =
    params.year !== undefined && params.year !== null
      ? `roadshield-state-statistics-${params.year}.pdf`
      : "roadshield-state-statistics.pdf";
  return downloadFile(
    `/reports/state-statistics/pdf${buildStateQuery(params)}`,
    fallback,
  );
}

export function downloadStateStatisticsCsv(
  dataset: StateCsvDatasetKey,
  params: StateStatisticsExportParams = {},
): Promise<string> {
  let suffix = "";
  if (dataset === "state-annual" || dataset === "insights") {
    if (params.year !== undefined && params.year !== null) {
      suffix = `-${params.year}`;
    }
  } else if (dataset === "growth") {
    if (
      params.fromYear !== undefined &&
      params.fromYear !== null &&
      params.toYear !== undefined &&
      params.toYear !== null
    ) {
      suffix = `-${params.fromYear}-${params.toYear}`;
    }
  }
  return downloadFile(
    `/reports/state-statistics/csv/${dataset}${buildStateQuery(params)}`,
    `roadshield-${dataset}${suffix}.csv`,
  );
}

export interface BlackspotExportParams {
  state?: string;
  district?: string;
  roadNumber?: string;
  search?: string;
  hasAccidentSumMismatch?: boolean | null;
  hasFatalitySumMismatch?: boolean | null;
  geographicPrecision?: "chainage" | "location_name" | "";
}

function buildBlackspotQuery(params: BlackspotExportParams): string {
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
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

export function downloadBlackspotsPdf(
  params: BlackspotExportParams = {},
): Promise<string> {
  return downloadFile(
    `/reports/blackspots/pdf${buildBlackspotQuery(params)}`,
    "roadshield-official-blackspots-2016-2018.pdf",
  );
}

export function downloadBlackspotsCsv(
  params: BlackspotExportParams = {},
): Promise<string> {
  return downloadFile(
    `/reports/blackspots/csv${buildBlackspotQuery(params)}`,
    "roadshield-official-blackspots-2016-2018.csv",
  );
}
