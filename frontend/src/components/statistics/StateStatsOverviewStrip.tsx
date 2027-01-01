import type { StatisticsOverviewResponse } from "../../types/api";

export function StateStatsOverviewStrip({
  overview,
}: {
  overview: StatisticsOverviewResponse;
}) {
  const items = [
    {
      label: "Latest reporting year",
      value: String(overview.latest_year),
      detail: "Most recent verified annual cycle",
      accentClass: "bg-accent",
    },
    {
      label: "National accident total",
      value: overview.national_total_accidents.toLocaleString("en-IN"),
      detail: `Reported total for ${overview.latest_year}`,
      accentClass: "bg-navy-900",
    },
    {
      label: "States / UTs covered",
      value: String(overview.states_ut_count),
      detail: "Excludes All-India Total aggregate row",
      accentClass: "bg-navy-600",
    },
    {
      label: "Highest state count",
      value: overview.highest_state.total_accidents.toLocaleString("en-IN"),
      detail: `${overview.highest_state.state}${
        overview.highest_state.share_of_total_pct !== null
          ? ` (${overview.highest_state.share_of_total_pct.toFixed(1)}%)`
          : ""
      }`,
      accentClass: "bg-severity-high",
    },
    {
      label: "Lowest state / UT count",
      value: overview.lowest_state.total_accidents.toLocaleString("en-IN"),
      detail: `${overview.lowest_state.state}${
        overview.lowest_state.share_of_total_pct !== null
          ? ` (${overview.lowest_state.share_of_total_pct.toFixed(1)}%)`
          : ""
      }`,
      accentClass: "bg-severity-moderate",
    },
  ];

  return (
    <section
      aria-label="State and UT overview metrics"
      className="border border-surface-line bg-surface"
    >
      <div className="grid grid-cols-1 divide-y divide-surface-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`flex flex-col justify-between p-4 ${
              idx >= 2 ? "sm:border-t sm:border-surface-line lg:border-t-0" : ""
            } ${idx % 2 === 1 ? "sm:border-l sm:border-surface-line lg:border-l-0" : ""}`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`inline-block h-2 w-2 shrink-0 ${item.accentClass}`}
                />
                <p className="text-[11px] font-medium uppercase tracking-wider text-navy-600">
                  {item.label}
                </p>
              </div>
              <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight text-navy-900">
                {item.value}
              </p>
            </div>
            <p className="mt-1.5 text-xs text-navy-500">{item.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
