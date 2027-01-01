import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  GrowthDirection,
  GrowthStateItem,
  StatisticsGrowthResponse,
} from "../../../types/api";
import { cn } from "../../../lib/cn";
import { Alert } from "../../ui/Alert";
import { Badge, type BadgeTone } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";

export interface YearPair {
  fromYear: number;
  toYear: number;
  label: string;
}

type GrowthMetric = "abs" | "pct";
type GrowthSortKey =
  | "state"
  | "previous_accidents"
  | "current_accidents"
  | "abs_change"
  | "pct_change";

const DIRECTION_META: Record<
  GrowthDirection,
  { label: string; tone: BadgeTone }
> = {
  increased: { label: "Increased", tone: "high" },
  decreased: { label: "Decreased", tone: "blue" },
  unchanged: { label: "Unchanged", tone: "neutral" },
  unavailable: { label: "Unavailable", tone: "moderate" },
};

function formatSignedInt(val: number | null): string {
  if (val === null) return "N/A";
  const prefix = val > 0 ? "+" : "";
  return `${prefix}${val.toLocaleString("en-IN")}`;
}

function formatSignedPct(val: number | null): string {
  if (val === null) return "N/A";
  const prefix = val > 0 ? "+" : "";
  return `${prefix}${val.toFixed(2)}%`;
}

export function YoYGrowthPanel({
  yearPairs,
  selectedPair,
  onPairChange,
  data,
  loading,
  error,
  onRetry,
}: {
  yearPairs: YearPair[];
  selectedPair: YearPair;
  onPairChange: (pair: YearPair) => void;
  data: StatisticsGrowthResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [metric, setMetric] = useState<GrowthMetric>("abs");
  const [sortKey, setSortKey] = useState<GrowthSortKey>("abs_change");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const dataKey = metric === "abs" ? "abs_change" : "pct_change";

  const chartData = useMemo(() => {
    if (!data) return [];
    return [...data.items]
      .filter((item) => item[dataKey] !== null)
      .sort((a, b) => (b[dataKey] ?? 0) - (a[dataKey] ?? 0));
  }, [data, dataKey]);

  const sortedRows = useMemo(() => {
    if (!data) return [];
    return [...data.items].sort((a, b) => {
      if (sortKey === "state") {
        return sortOrder === "asc"
          ? a.state.localeCompare(b.state)
          : b.state.localeCompare(a.state);
      }
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return a.state.localeCompare(b.state);
      if (av === null) return 1;
      if (bv === null) return -1;
      const diff = av - bv;
      if (diff === 0) return a.state.localeCompare(b.state);
      return sortOrder === "asc" ? diff : -diff;
    });
  }, [data, sortKey, sortOrder]);

  const handleSort = (key: GrowthSortKey) => {
    if (sortKey === key) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortOrder(key === "state" ? "asc" : "desc");
    }
  };

  if (loading && !data) {
    return (
      <DataState
        variant="loading"
        title="Loading year-over-year growth"
        description={`Calculating verified State/UT changes for ${selectedPair.label}.`}
      />
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Could not load growth statistics">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <Button size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </Alert>
    );
  }

  if (!data) {
    return (
      <DataState
        variant="empty"
        title="No growth data available"
        description="At least two verified reporting years are required to compute accident growth."
      />
    );
  }

  const { summary } = data;
  const chartHeight = Math.max(480, chartData.length * 24);

  const sortHeader = (label: string, key: GrowthSortKey, right = false) => {
    const active = sortKey === key;
    return (
      <th className={`px-4 py-3 font-medium ${right ? "text-right" : "text-left"}`}>
        <button
          type="button"
          onClick={() => handleSort(key)}
          className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-navy-900 ${
            active ? "text-accent" : "text-navy-500"
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortOrder === "asc" ? (
              <ArrowUp className="h-3 w-3" />
            ) : (
              <ArrowDown className="h-3 w-3" />
            )
          ) : null}
        </button>
      </th>
    );
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Panel>
        <PanelHeader
          title="Year-over-Year & Multi-Year Growth"
          subtitle="Compare reported State/UT accident count changes across consecutive years or the full reporting span."
          action={
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
                <span>Period</span>
                <select
                  aria-label="Growth comparison period"
                  value={`${selectedPair.fromYear}-${selectedPair.toYear}`}
                  disabled={loading}
                  onChange={(e) => {
                    const found = yearPairs.find(
                      (p) => `${p.fromYear}-${p.toYear}` === e.target.value,
                    );
                    if (found) onPairChange(found);
                  }}
                  className="border border-surface-line bg-surface px-2.5 py-1.5 font-mono text-xs text-navy-900 focus:border-accent focus:outline-none"
                >
                  {yearPairs.map((pair) => (
                    <option
                      key={`${pair.fromYear}-${pair.toYear}`}
                      value={`${pair.fromYear}-${pair.toYear}`}
                    >
                      {pair.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="inline-flex border border-surface-line bg-surface-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setMetric("abs")}
                  className={cn(
                    "px-2.5 py-1 text-xs font-medium transition-colors",
                    metric === "abs"
                      ? "bg-accent text-white"
                      : "text-navy-700 hover:bg-surface-subtle",
                  )}
                >
                  Absolute Change
                </button>
                <button
                  type="button"
                  onClick={() => setMetric("pct")}
                  className={cn(
                    "px-2.5 py-1 text-xs font-medium transition-colors",
                    metric === "pct"
                      ? "bg-accent text-white"
                      : "text-navy-700 hover:bg-surface-subtle",
                  )}
                >
                  Percentage Change
                </button>
              </div>
            </div>
          }
        />

        {/* Summary Strip */}
        <div className="grid grid-cols-2 divide-x divide-y divide-surface-line border-t border-surface-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              States / UTs Analyzed
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {summary.states_analyzed}
            </p>
            <p className="mt-1 text-xs text-navy-500">Excludes national Total</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-severity-high">
              Increased
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {summary.increased_count}
            </p>
            <p className="mt-1 text-xs text-navy-500">Higher count in {data.to_year}</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-accent">
              Decreased
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {summary.decreased_count}
            </p>
            <p className="mt-1 text-xs text-navy-500">Lower count in {data.to_year}</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Unchanged
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {summary.unchanged_count}
            </p>
            <p className="mt-1 text-xs text-navy-500">
              Unavailable: {summary.unavailable_count}
            </p>
          </div>
          <div className="col-span-2 p-4 sm:col-span-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-600">
              National Benchmark
            </p>
            <p className="mt-1.5 font-mono text-xl font-semibold text-navy-900">
              {formatSignedInt(summary.national_abs_change)}
            </p>
            <p className="mt-1 text-xs font-mono text-navy-600">
              {summary.national_previous_accidents !== null &&
              summary.national_current_accidents !== null
                ? `${summary.national_previous_accidents.toLocaleString("en-IN")} → ${summary.national_current_accidents.toLocaleString("en-IN")} (${formatSignedPct(summary.national_pct_change)})`
                : "N/A"}
            </p>
          </div>
        </div>
      </Panel>

      {metric === "pct" ? (
        <Alert tone="info" title="Interpreting percentage changes">
          Small baseline counts can produce large percentage swings (for example,
          a change from 4 to 0 accidents equals -100.00%). Always evaluate percentage
          changes alongside absolute counts in the tooltip and table below.
        </Alert>
      ) : null}

      {/* Diverging Horizontal Bar Chart */}
      <Panel>
        <PanelHeader
          title={`State/UT ${metric === "abs" ? "Absolute" : "Percentage"} Change (${data.from_year} → ${data.to_year})`}
          subtitle="Red bars indicate increases in reported accidents; blue bars indicate decreases."
        />
        <PanelBody>
          <div style={{ height: chartHeight }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 6, right: 24, left: 16, bottom: 6 }}
              >
                <CartesianGrid
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fill: "#4F6278", fontSize: 11 }}
                  tickFormatter={(v: number) =>
                    metric === "pct" ? `${v}%` : v.toLocaleString("en-IN")
                  }
                />
                <YAxis
                  type="category"
                  dataKey="state"
                  width={185}
                  tick={{ fill: "#34475E", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine x={0} stroke="#0F1F33" strokeWidth={1.2} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const item = payload[0].payload as GrowthStateItem;
                    return (
                      <div className="border border-surface-line bg-surface px-3 py-2 text-xs text-navy-900">
                        <p className="font-semibold">{item.state}</p>
                        <p className="mt-1 font-mono text-navy-700">
                          {item.from_year}:{" "}
                          {item.previous_accidents === null
                            ? "N/A"
                            : item.previous_accidents.toLocaleString("en-IN")}
                        </p>
                        <p className="font-mono text-navy-700">
                          {item.to_year}:{" "}
                          {item.current_accidents === null
                            ? "N/A"
                            : item.current_accidents.toLocaleString("en-IN")}
                        </p>
                        <p className="mt-1 font-mono font-medium">
                          Change: {formatSignedInt(item.abs_change)} (
                          {formatSignedPct(item.pct_change)})
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey={dataKey}
                  name={metric === "abs" ? "Absolute Change" : "Percentage Change"}
                  maxBarSize={16}
                >
                  {chartData.map((entry) => {
                    const val = entry[dataKey] ?? 0;
                    const fill =
                      val > 0 ? "#B42318" : val < 0 ? "#1D4E89" : "#6B7C90";
                    return <Cell key={entry.state} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </PanelBody>
      </Panel>

      {/* Sortable Growth Table */}
      <Panel>
        <PanelHeader
          title={`All States & UTs — Growth Breakdown (${data.from_year} → ${data.to_year})`}
          subtitle="Absolute change is always displayed alongside percentage change. Missing or zero-baseline percentages render as N/A."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-surface-line bg-surface-canvas text-[11px]">
              <tr>
                {sortHeader("State / UT", "state")}
                {sortHeader(String(data.from_year), "previous_accidents", true)}
                {sortHeader(String(data.to_year), "current_accidents", true)}
                {sortHeader("Abs Change", "abs_change", true)}
                {sortHeader("% Change", "pct_change", true)}
                <th className="px-4 py-3 text-right font-medium uppercase tracking-wider text-navy-500">
                  Direction
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line">
              {sortedRows.map((row) => {
                const meta = DIRECTION_META[row.direction];
                return (
                  <tr key={row.state} className="hover:bg-surface-canvas">
                    <td className="px-4 py-2.5 font-medium text-navy-900">
                      {row.state}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                      {row.previous_accidents === null
                        ? "N/A"
                        : row.previous_accidents.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-navy-900">
                      {row.current_accidents === null
                        ? "N/A"
                        : row.current_accidents.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-navy-900">
                      {formatSignedInt(row.abs_change)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                      {formatSignedPct(row.pct_change)}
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
      </Panel>
    </div>
  );
}
