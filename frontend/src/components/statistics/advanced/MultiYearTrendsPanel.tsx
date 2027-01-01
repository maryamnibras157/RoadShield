import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  MultiYearStateItem,
  StatisticsMultiYearResponse,
  TrajectoryType,
} from "../../../types/api";
import { cn } from "../../../lib/cn";
import { Alert } from "../../ui/Alert";
import { Badge, type BadgeTone } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";

const LINE_COLORS = [
  "#1D4E89",
  "#B42318",
  "#C25E00",
  "#166534",
  "#0F1F33",
  "#6B7C90",
];
const MAX_LINES = 6;

const TRAJECTORY_META: Record<
  TrajectoryType,
  { label: string; tone: BadgeTone }
> = {
  strictly_increasing: { label: "Strictly Increasing", tone: "high" },
  strictly_decreasing: { label: "Strictly Decreasing", tone: "blue" },
  mixed: { label: "Mixed", tone: "neutral" },
  insufficient_data: { label: "Insufficient Data", tone: "moderate" },
};

type TrajectoryFilter = "all" | TrajectoryType;

export function MultiYearTrendsPanel({
  data,
  loading,
  error,
  onRetry,
}: {
  data: StatisticsMultiYearResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [filter, setFilter] = useState<TrajectoryFilter>("all");
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [candidate, setCandidate] = useState("");

  // Seed initial chart selection dynamically with top 4 States/UTs by mean_accidents
  useEffect(() => {
    if (!data || data.items.length === 0) return;
    setSelectedStates((prev) => {
      const valid = prev.filter((s) => data.items.some((i) => i.state === s));
      if (valid.length > 0) return valid;
      return [...data.items]
        .sort((a, b) => (b.mean_accidents ?? -1) - (a.mean_accidents ?? -1))
        .slice(0, 4)
        .map((i) => i.state);
    });
  }, [data]);

  const unselected = useMemo(() => {
    if (!data) return [];
    return data.items
      .map((i) => i.state)
      .filter((s) => !selectedStates.includes(s))
      .sort((a, b) => a.localeCompare(b));
  }, [data, selectedStates]);

  useEffect(() => {
    if (!unselected.includes(candidate)) {
      setCandidate(unselected[0] ?? "");
    }
  }, [unselected, candidate]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const byName = new Map(data.items.map((item) => [item.state, item]));
    return data.years.map((yr) => {
      const point: Record<string, number | string | null> = { year: String(yr) };
      for (const name of selectedStates) {
        const rec = byName.get(name);
        const val = rec?.accidents_by_year[String(yr)];
        point[name] = val === undefined ? null : val;
      }
      return point;
    });
  }, [data, selectedStates]);

  const filteredItems: MultiYearStateItem[] = useMemo(() => {
    if (!data) return [];
    const list =
      filter === "all"
        ? data.items
        : data.items.filter((item) => item.trajectory === filter);
    return [...list].sort(
      (a, b) => (b.mean_accidents ?? -1) - (a.mean_accidents ?? -1),
    );
  }, [data, filter]);

  const handleToggleState = (name: string) => {
    setSelectedStates((prev) => {
      if (prev.includes(name)) return prev.filter((s) => s !== name);
      if (prev.length >= MAX_LINES) return prev;
      return [...prev, name];
    });
  };

  if (loading && !data) {
    return (
      <DataState
        variant="loading"
        title="Loading multi-year State/UT trends"
        description="Fetching complete annual series and trajectory classifications."
      />
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Could not load multi-year trends">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <Button size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </Alert>
    );
  }

  if (!data || data.items.length === 0) {
    return (
      <DataState
        variant="empty"
        title="No multi-year trends available"
        description="Multi-year State/UT records will appear once verified data is loaded."
      />
    );
  }

  const { summary, years } = data;
  const spanLabel =
    years.length >= 2 ? `${years[0]}–${years[years.length - 1]}` : "Available";

  const filterButtons: Array<{
    key: TrajectoryFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All", count: summary.total_states },
    {
      key: "strictly_increasing",
      label: "Strictly Increasing",
      count: summary.strictly_increasing_count,
    },
    {
      key: "strictly_decreasing",
      label: "Strictly Decreasing",
      count: summary.strictly_decreasing_count,
    },
    { key: "mixed", label: "Mixed", count: summary.mixed_count },
    {
      key: "insufficient_data",
      label: "Insufficient Data",
      count: summary.insufficient_data_count,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Multi-line comparison */}
      <Panel>
        <PanelHeader
          title={`Multi-Year Accident Trajectories (${spanLabel})`}
          subtitle={`Compare up to ${MAX_LINES} States/UTs over time. Missing observations break the line (never connected as zero).`}
        />
        <PanelBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {selectedStates.map((name, idx) => (
              <span
                key={name}
                className="inline-flex items-center gap-2 border border-surface-line bg-surface-canvas px-2.5 py-1 text-xs font-medium text-navy-900"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0"
                  style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                />
                {name}
                <button
                  type="button"
                  onClick={() => handleToggleState(name)}
                  aria-label={`Remove ${name} from trend chart`}
                  className="text-navy-500 transition-colors hover:text-navy-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}

            {selectedStates.length < MAX_LINES && unselected.length > 0 ? (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add State or UT to multi-year trend chart"
                  value={candidate}
                  onChange={(e) => setCandidate(e.target.value)}
                  className="border border-surface-line bg-surface px-2.5 py-1 text-xs text-navy-900 focus:border-accent focus:outline-none"
                >
                  {unselected.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!candidate}
                  onClick={() => handleToggleState(candidate)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
            ) : null}
          </div>

          {selectedStates.length === 0 ? (
            <DataState
              variant="empty"
              title="No States/UTs selected"
              description="Add one or more States/UTs above or click rows in the table below to plot annual trajectories."
            />
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 20, left: 6, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="year"
                    tick={{ fill: "#4F6278", fontSize: 12 }}
                    axisLine={{ stroke: "#D7DEE6" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#4F6278", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                    }
                  />
                  <Tooltip
                    formatter={(value: unknown, name: string) => [
                      typeof value === "number"
                        ? value.toLocaleString("en-IN")
                        : "N/A",
                      name,
                    ]}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #D7DEE6",
                      fontSize: "12px",
                      color: "#0F1F33",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {selectedStates.map((name, idx) => (
                    <Line
                      key={name}
                      type="monotone"
                      dataKey={name}
                      name={name}
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth={2.2}
                      dot={{ r: 3.5 }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </PanelBody>
      </Panel>

      {/* Trajectory Filter + Table */}
      <Panel>
        <PanelHeader
          title={`All States & UTs — Trajectory Classification (${spanLabel})`}
          subtitle="Click any row to add or remove that State/UT from the line chart above (max 6 lines)."
          action={
            <div className="flex flex-wrap gap-1">
              {filterButtons.map((btn) => {
                const active = filter === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setFilter(btn.key)}
                    className={cn(
                      "border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-accent bg-accent text-white"
                        : "border-surface-line bg-surface-canvas text-navy-700 hover:bg-surface-subtle",
                    )}
                  >
                    {btn.label} ({btn.count})
                  </button>
                );
              })}
            </div>
          }
        />

        {filteredItems.length === 0 ? (
          <PanelBody>
            <DataState
              variant="empty"
              title="No States/UTs match this trajectory filter"
              description="Try selecting another trajectory classification above."
            />
          </PanelBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-surface-line bg-surface-canvas text-[11px] uppercase tracking-wider text-navy-500">
                <tr>
                  <th className="px-4 py-3 font-medium">State / UT</th>
                  {years.map((yr) => (
                    <th key={yr} className="px-3 py-3 text-right font-medium">
                      {yr}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-right font-medium">
                    Span Change
                  </th>
                  <th className="px-3 py-3 text-right font-medium">Mean / Yr</th>
                  <th className="px-3 py-3 text-right font-medium">
                    Mean / Lakh Pop
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    Trajectory
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-line">
                {filteredItems.map((row) => {
                  const meta = TRAJECTORY_META[row.trajectory];
                  const isSelected = selectedStates.includes(row.state);
                  return (
                    <tr
                      key={row.state}
                      onClick={() => handleToggleState(row.state)}
                      className={cn(
                        "cursor-pointer transition-colors",
                        isSelected ? "bg-accent-soft" : "hover:bg-surface-canvas",
                      )}
                    >
                      <td className="px-4 py-2.5 font-medium text-navy-900">
                        {row.state}
                      </td>
                      {years.map((yr) => {
                        const val = row.accidents_by_year[String(yr)];
                        return (
                          <td
                            key={yr}
                            className="px-3 py-2.5 text-right font-mono text-navy-800"
                          >
                            {val === null || val === undefined
                              ? "N/A"
                              : val.toLocaleString("en-IN")}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-right font-mono text-navy-900">
                        {row.abs_change_span === null
                          ? "N/A"
                          : `${row.abs_change_span > 0 ? "+" : ""}${row.abs_change_span.toLocaleString("en-IN")}`}
                        <span className="block text-[11px] text-navy-500">
                          {row.pct_change_span === null
                            ? "N/A"
                            : `${row.pct_change_span > 0 ? "+" : ""}${row.pct_change_span.toFixed(2)}%`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-navy-700">
                        {row.mean_accidents === null
                          ? "N/A"
                          : row.mean_accidents.toLocaleString("en-IN", {
                              maximumFractionDigits: 1,
                            })}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-navy-600">
                        {row.mean_per_lakh_population === null
                          ? "N/A"
                          : row.mean_per_lakh_population.toFixed(1)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
