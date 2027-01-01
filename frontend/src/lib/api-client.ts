import { env } from "../config/env";
import { getStoredToken } from "./auth-storage";
import type { ApiErrorPayload } from "../types/api";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  authToken?: string | null;
}

function isErrorPayload(value: unknown): value is ApiErrorPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as ApiErrorPayload).error?.message === "string"
  );
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    timeoutMs = env.requestTimeoutMs,
    authToken = getStoredToken(),
    headers,
    ...init
  } = options;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${env.apiBaseUrl}${normalizedPath}`;

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
    });

    const contentType = response.headers.get("content-type") ?? "";
    const data: unknown = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      if (isErrorPayload(data)) {
        throw new ApiError(
          data.error.message,
          response.status,
          data.error.code,
          data.error.details,
        );
      }
      throw new ApiError(
        `Request failed with status ${response.status}.`,
        response.status,
        `http_${response.status}`,
      );
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(
        "The request timed out while contacting the backend server.",
        408,
        "request_timeout",
      );
    }
    throw new ApiError(
      "Could not reach the RoadShield backend API. Check that the server is running.",
      0,
      "network_error",
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}
