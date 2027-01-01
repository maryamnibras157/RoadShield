export const env = {
  apiBaseUrl: (
    import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1"
  ).replace(/\/+$/, ""),
  appName: import.meta.env.VITE_APP_NAME ?? "RoadShield",
  defaultRegion:
    import.meta.env.VITE_DEFAULT_REGION === "tamil_nadu" ? "tamil_nadu" : "india",
  requestTimeoutMs: Number(import.meta.env.VITE_REQUEST_TIMEOUT_MS ?? 8000),
} as const;
