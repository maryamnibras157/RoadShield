import type { OverviewSummary } from "../../types/api";

const EMPTY_MESSAGE = "No verified data available for the selected filters.";

function formatMetric(value: number | null): string {
  if (value === null) return "—";
  return value.toLocaleString("en-IN");
}

export function KeyIndicators({
  summary,
  dataAvailable,
  loading,
}: {
  summary: OverviewSummary;
  dataAvailable: boolean;
  loading: boolean;
}) {
  const items = [
    {
      label: "Total recorded accidents",
      value: summary.total_accidents,
      explanation: "Verified historical collision records matching the active filters.",
      accentClass: "bg-navy-900",
    },
    {
      label: "Total fatalities",
      value: summary.total_fatalities,
      explanation: "Lives lost across the verified accident records shown.",
      accentClass: "bg-severity-high",
    },
    {
      label: "Total injuries",
      value: summary.total_injuries,
      explanation: "Reported non-fatal injuries across the verified records shown.",
      accentClass: "bg-severity-moderate",
    },
    {
      label: "Identified accident hotspots",
      value: summary.total_hotspots,
      explanation: "High-risk stretches or junctions derived from verified data.",
      accentClass: "bg-accent",
    },
  ];

  return (
    <section aria-label="Key statistics" className="border border-surface-line bg-surface">
      <div className="grid grid-cols-1 divide-y divide-surface-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`flex flex-col justify-between p-5 ${
              idx >= 2 ? "sm:border-t sm:border-surface-line lg:border-t-0" : ""
            } ${idx % 2 === 1 ? "sm:border-l sm:border-surface-line lg:border-l-0" : ""}`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`inline-block h-2 w-2 shrink-0 ${item.accentClass}`}
                />
                <p className="text-xs font-medium uppercase tracking-wider text-navy-600">
                  {item.label}
                </p>
              </div>
              <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-navy-900">
                {loading ? "…" : formatMetric(dataAvailable ? item.value : null)}
              </p>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-navy-500">
              {loading
                ? "Loading verified records..."
                : dataAvailable
                  ? item.explanation
                  : EMPTY_MESSAGE}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
