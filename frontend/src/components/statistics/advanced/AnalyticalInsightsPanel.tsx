import type {
  InsightCategory,
  StatisticsInsightsResponse,
} from "../../../types/api";
import { Alert } from "../../ui/Alert";
import { Badge, type BadgeTone } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";

const CATEGORY_META: Record<
  InsightCategory,
  { label: string; tone: BadgeTone }
> = {
  highest_volume: { label: "Highest Volume", tone: "high" },
  lowest_volume: { label: "Lowest Volume", tone: "neutral" },
  highest_population_rate: { label: "Population Rate High", tone: "moderate" },
  lowest_population_rate: { label: "Population Rate Low", tone: "blue" },
  national_yoy_change: { label: "National YoY", tone: "blue" },
  state_growth_leader: { label: "Growth Leader", tone: "high" },
  state_decline_leader: { label: "Decline Leader", tone: "ok" },
  share_concentration: { label: "Share Concentration", tone: "moderate" },
  volume_vs_rate_divergence: { label: "Volume vs. Rate", tone: "blue" },
  multi_year_trajectory: { label: "Multi-Year Pattern", tone: "neutral" },
};

function formatInsightValue(value: number | string, metric: string): string {
  if (typeof value === "string") return value;
  if (metric === "share_of_total_pct") return `${value.toFixed(1)}%`;
  if (metric === "yoy_abs_change" || metric === "national_total_accidents") {
    return `${value > 0 ? "+" : ""}${value.toLocaleString("en-IN")}`;
  }
  if (Number.isInteger(value)) return value.toLocaleString("en-IN");
  return value.toFixed(1);
}

export function AnalyticalInsightsPanel({
  availableYears,
  selectedYear,
  onYearChange,
  data,
  loading,
  error,
  onRetry,
}: {
  availableYears: number[];
  selectedYear: number;
  onYearChange: (year: number) => void;
  data: StatisticsInsightsResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading && !data) {
    return (
      <DataState
        variant="loading"
        title="Loading evidence-based insights"
        description={`Retrieving deterministic observations from verified records for ${selectedYear}.`}
      />
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Could not load analytical insights">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <Button size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </Alert>
    );
  }

  if (!data || data.insights.length === 0) {
    return (
      <DataState
        variant="empty"
        title="No analytical insights available"
        description="Deterministic insights are returned only when verified metrics exist for the selected year."
      />
    );
  }

  const isOfficial = data.rank_basis === "morth_official";

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHeader
          title={`Evidence-Based Analytical Insights — ${data.year}`}
          subtitle={`${data.insight_count} deterministic observations computed directly by the backend from verified MoRTH State/UT records.`}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={isOfficial ? "ok" : "blue"}>
                {isOfficial ? "Official MoRTH Rank" : "Derived Rank Basis"}
              </Badge>
              <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
                <span>Year</span>
                <select
                  aria-label="Insights reporting year"
                  value={selectedYear}
                  onChange={(e) => onYearChange(Number(e.target.value))}
                  disabled={loading}
                  className="border border-surface-line bg-surface px-2.5 py-1.5 font-mono text-xs text-navy-900 focus:border-accent focus:outline-none"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          }
        />
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.insights.map((insight) => {
          const catMeta = CATEGORY_META[insight.category] ?? {
            label: insight.category.replace(/_/g, " "),
            tone: "neutral" as BadgeTone,
          };
          return (
            <Panel key={insight.id} className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-line bg-surface-canvas px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={catMeta.tone}>{catMeta.label}</Badge>
                  <span className="font-mono text-[11px] text-navy-500">
                    {insight.period}
                  </span>
                </div>
                {insight.rank_basis ? (
                  <Badge
                    tone={
                      insight.rank_basis === "morth_official" ? "ok" : "blue"
                    }
                  >
                    {insight.rank_basis === "morth_official"
                      ? "Official Rank"
                      : "Derived Rank"}
                  </Badge>
                ) : null}
              </div>

              <PanelBody className="flex flex-1 flex-col justify-between gap-4 p-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold text-navy-900">
                      {insight.title}
                    </h3>
                    <span className="shrink-0 font-mono text-base font-semibold text-navy-900">
                      {formatInsightValue(
                        insight.value,
                        insight.supporting_metric,
                      )}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-navy-700">
                    {insight.observation}
                  </p>
                </div>

                <div className="space-y-1.5 border-t border-surface-line pt-3 text-[11px] leading-relaxed text-navy-500">
                  <p>
                    <strong className="text-navy-700">Metric:</strong>{" "}
                    <span className="font-mono">
                      {insight.supporting_metric}
                    </span>
                    {insight.state ? (
                      <>
                        {" "}
                        &middot;{" "}
                        <strong className="text-navy-700">State/UT:</strong>{" "}
                        {insight.state}
                      </>
                    ) : null}
                  </p>
                  <p>
                    <strong className="text-navy-700">Basis:</strong>{" "}
                    {insight.comparison_basis}
                  </p>
                  <p>
                    <strong className="text-navy-700">Limitation:</strong>{" "}
                    {insight.limitation}
                  </p>
                </div>
              </PanelBody>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
