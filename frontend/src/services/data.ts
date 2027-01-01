import { env } from "../config/env";
import { ApiError, apiRequest } from "../lib/api-client";
import { getStoredToken } from "../lib/auth-storage";
import type {
  CsvImportSummaryResponse,
  CsvPreviewResponse,
  DataGranularity,
  DatasetSourceItem,
  OfficialCatalogEntry,
} from "../types/api";

export function fetchOfficialCatalog(): Promise<OfficialCatalogEntry[]> {
  return apiRequest<OfficialCatalogEntry[]>("/data/catalog");
}

export function fetchImportedSources(): Promise<DatasetSourceItem[]> {
  return apiRequest<DatasetSourceItem[]>("/data/sources");
}

export function deleteDatasetSource(datasetId: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/data/sources/${datasetId}`, {
    method: "DELETE",
  });
}

async function postFormData<T>(path: string, formData: FormData): Promise<T> {
  const token = getStoredToken();
  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    method: "POST",
    body: formData,
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; details?: unknown } }
    | T
    | null;

  if (!response.ok) {
    const errBody = (payload as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiError(
      errBody?.message ?? `Request failed with status ${response.status}.`,
      response.status,
      errBody?.code ?? `http_${response.status}`,
      errBody?.details,
    );
  }
  return payload as T;
}

export function previewCsvDataset(
  file: File,
  dataGranularity: DataGranularity,
): Promise<CsvPreviewResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("data_granularity", dataGranularity);
  return postFormData<CsvPreviewResponse>("/data/upload/preview", form);
}

export function commitCsvDataset(params: {
  file: File;
  name: string;
  originalTitle: string;
  sourceAgency: string;
  sourceUrl: string;
  regionScope: string;
  dataGranularity: DataGranularity;
  publicationYear: string;
  dataLimitations: string;
  isVerified: boolean;
}): Promise<CsvImportSummaryResponse> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("name", params.name);
  form.append("original_title", params.originalTitle);
  form.append("source_agency", params.sourceAgency);
  form.append("source_url", params.sourceUrl);
  form.append("region_scope", params.regionScope);
  form.append("data_granularity", params.dataGranularity);
  if (params.publicationYear.trim()) {
    form.append("publication_year", params.publicationYear.trim());
  }
  form.append("data_limitations", params.dataLimitations);
  form.append("is_verified", String(params.isVerified));
  return postFormData<CsvImportSummaryResponse>("/data/upload/commit", form);
}
