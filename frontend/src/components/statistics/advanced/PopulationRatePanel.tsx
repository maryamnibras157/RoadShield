import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { StateListResponse, StateStatRow } from "../../../types/api";
import { Alert } from "../../ui/Alert";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";

type PopSortKey =
  | "state"
  | "accidents_per_lakh_population"
  | "total_accidents"
  | "share_of_total_pct";

export function PopulationRatePanel({
  availableYears,
  selectedYear,
  onYearChange,
  statesData,
  nationalPopRate,
  loading,
  error,
  onRetry,
}: {
  availableYears: number[];
  selectedYear: number;
  onYearChange: (year: number) => void;
  statesData: StateListResponse | null;
  nationalPopRate: number | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [sortKey, setSortKey] = useState<PopSortKey>(
    "accidents_per_lakh_population",
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const validRateRows = useMemo(() => {
    if (!statesData) return [];
    return [...statesData.items]
      .filter((r) => r.accidents_per_lakh_population !== null)
      .sort(
        (a, b) =>
          (b.accidents_per_lakh_population ?? 0) -
          (a.accidents_per_lakh_population ?? 0),
      );
  }, [statesData]);

  const highest = validRateRows[0] ?? null;
  const lowest = validRateRows[validRateRows.length - 1] ?? null;
  const barRows = showAll ? validRateRows : validRateRows.slice(0, 15);

  const scatterRows = useMemo(() => {
    if (!statesData) return [];
    return statesData.items
      .filter(
        (r) =>
          r.total_accidents !== null && r.accidents_per_lakh_population !== null,
      )
      .map((r) => ({
        state: r.state,
        total_accidents: r.total_accidents as number,
        accidents_per_lakh_population: r.accidents_per_lakh_population as number,
      }));
  }, [statesData]);

  const sortedTableRows = useMemo(() => {
    if (!statesData) return [];
    return [...statesData.items].sort((a, b) => {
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
  }, [statesData, sortKey, sortOrder]);

  const handleSort = (key: PopSortKey) => {
    if (sortKey === key) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortOrder(key === "state" ? "asc" : "desc");
    }
  };

  if (loading && !statesData) {
    return (
      <DataState
        variant="loading"
        title="Loading population-normalized rates"
        description={`Fetching accidents per lakh population for ${selectedYear}.`}
      />
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Could not load population-normalized data">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <Button size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </Alert>
    );
  }

  if (!statesData || statesData.items.length === 0) {
    return (
      <DataState
        variant="empty"
        title="No population-normalized records available"
        description="No verified State/UT population rates were returned for this reporting year."
      />
    );
  }

  const barHeight = Math.max(360, barRows.length * 24);

  const sortHeader = (label: string, key: PopSortKey, right = false) => {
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
      <Panel>
        <PanelHeader
          title="Population-Normalized Analysis"
          subtitle="Compare reported accidents per lakh population alongside raw accident volume."
          action={
            <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
              <span>Year</span>
              <select
                aria-label="Population rate reporting year"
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
          }
        />

        <div className="grid grid-cols-1 divide-y divide-surface-line border-t border-surface-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-severity-moderate">
              Highest Available Rate ({selectedYear})
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {highest && highest.accidents_per_lakh_population !== null
                ? highest.accidents_per_lakh_population.toFixed(1)
                : "N/A"}
            </p>
            <p className="mt-1 text-xs text-navy-600">
              {highest
                ? `${highest.state} (${highest.total_accidents !== null ? highest.total_accidents.toLocaleString("en-IN") : "N/A"} accidents)`
                : "No records"}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-accent">
              Lowest Available Rate ({selectedYear})
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {lowest && lowest.accidents_per_lakh_population !== null
                ? lowest.accidents_per_lakh_population.toFixed(1)
                : "N/A"}
            </p>
            <p className="mt-1 text-xs text-navy-600">
              {lowest
                ? `${lowest.state} (${lowest.total_accidents !== null ? lowest.total_accidents.toLocaleString("en-IN") : "N/A"} accidents)`
                : "No records"}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-600">
              National Benchmark ({selectedYear})
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
              {nationalPopRate !== null ? nationalPopRate.toFixed(1) : "N/A"}
            </p>
            <p className="mt-1 text-xs text-navy-500">
              Accidents per lakh population (national Total row)
            </p>
          </div>
        </div>
      </Panel>

      <Alert tone="info" title="Metric definition">
        Accidents per lakh population represents population-normalized accident
        frequency. It is not an individual person&apos;s probability of being
        involved in an accident. It does not adjust for registered vehicles, road
        length, transit traffic, or crash severity.
      </Alert>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Horizontal Bar Chart */}
        <Panel>
          <PanelHeader
            title={`${showAll ? "All" : "Top 15"} States/UTs by Rate — ${selectedYear}`}
            subtitle="Accidents per lakh population with national reference line."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowAll((prev) => !prev)}
              >
                {showAll ? "Show Top 15" : `Show All ${validRateRows.length}`}
              </Button>
            }
          />
          <PanelBody>
            <div style={{ height: barHeight }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barRows}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
                >
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{ fill: "#4F6278", fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="state"
                    width={165}
                    tick={{ fill: "#34475E", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  {nationalPopRate !== null ? (
                    <ReferenceLine
                      x={nationalPopRate}
                      stroke="#0F1F33"
                      strokeDasharray="4 4"
                      label={{
                        value: `Nat: ${nationalPopRate.toFixed(1)}`,
                        position: "top",
                        fill: "#0F1F33",
                        fontSize: 10,
                      }}
                    />
                  ) : null}
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload as StateStatRow;
                      return (
                        <div className="border border-surface-line bg-surface px-3 py-2 text-xs text-navy-900">
                          <p className="font-semibold">{row.state}</p>
                          <p className="mt-1 font-mono">
                            Rate:{" "}
                            {row.accidents_per_lakh_population !== null
                              ? row.accidents_per_lakh_population.toFixed(1)
                              : "N/A"}{" "}
                            / lakh pop
                          </p>
                          <p className="font-mono text-navy-600">
                            Volume:{" "}
                            {row.total_accidents !== null
                              ? row.total_accidents.toLocaleString("en-IN")
                              : "N/A"}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="accidents_per_lakh_population"
                    name="Per Lakh Population"
                    maxBarSize={16}
                  >
                    {barRows.map((row) => {
                      const aboveNat =
                        nationalPopRate !== null &&
                        (row.accidents_per_lakh_population ?? 0) > nationalPopRate;
                      return (
                        <Cell
                          key={row.state}
                          fill={aboveNat ? "#C25E00" : "#1D4E89"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </PanelBody>
        </Panel>

        {/* Volume vs Rate Scatter Chart */}
        <Panel>
          <PanelHeader
            title={`Volume vs. Population Rate — ${selectedYear}`}
            subtitle="Separate scales showing how total counts diverge from normalized frequency."
            action={<Badge tone="neutral">2D Comparison</Badge>}
          />
          <PanelBody>
            <div className="h-[360px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 20, left: 6, bottom: 18 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="total_accidents"
                    name="Total Accidents"
                    tick={{ fill: "#4F6278", fontSize: 11 }}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                    }
                    label={{
                      value: "Total Reported Accidents (Volume)",
                      position: "insideBottom",
                      offset: -10,
                      fill: "#4F6278",
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="accidents_per_lakh_population"
                    name="Per Lakh Pop"
                    tick={{ fill: "#4F6278", fontSize: 11 }}
                    label={{
                      value: "Per Lakh Pop",
                      angle: -90,
                      position: "insideLeft",
                      fill: "#4F6278",
                      fontSize: 11,
                    }}
                  />
                  <ZAxis range={[45, 45]} />
                  {nationalPopRate !== null ? (
                    <ReferenceLine
                      y={nationalPopRate}
                      stroke="#0F1F33"
                      strokeDasharray="4 4"
                    />
                  ) : null}
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0].payload as {
                        state: string;
                        total_accidents: number;
                        accidents_per_lakh_population: number;
                      };
                      return (
                        <div className="border border-surface-line bg-surface px-3 py-2 text-xs text-navy-900">
                          <p className="font-semibold">{pt.state}</p>
                          <p className="mt-1 font-mono">
                            Volume: {pt.total_accidents.toLocaleString("en-IN")}
                          </p>
                          <p className="font-mono text-navy-700">
                            Rate: {pt.accidents_per_lakh_population.toFixed(1)} / lakh pop
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    name="States / UTs"
                    data={scatterRows}
                    fill="#1D4E89"
                    fillOpacity={0.8}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-navy-500">
              Dashed horizontal line marks the national population-normalized rate (
              {nationalPopRate !== null ? nationalPopRate.toFixed(1) : "N/A"} per
              lakh population). Points in the upper-left show higher per-lakh
              frequency with comparatively lower total volume.
            </p>
          </PanelBody>
        </Panel>
      </div>

      {/* Sortable Rate Table */}
      <Panel>
        <PanelHeader
          title={`State/UT Population-Normalized Table — ${selectedYear}`}
          subtitle="Orange bars above denote rates exceeding the national benchmark; blue denotes at or below benchmark."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-surface-line bg-surface-canvas text-[11px]">
              <tr>
                {sortHeader("State / UT", "state")}
                {sortHeader("Per Lakh Pop", "accidents_per_lakh_population", true)}
                {sortHeader("Total Accidents", "total_accidents", true)}
                {sortHeader("Share (%)", "share_of_total_pct", true)}
                <th className="px-4 py-3 text-right font-medium uppercase tracking-wider text-navy-500">
                  vs. National Rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line">
              {sortedTableRows.map((row) => {
                const rate = row.accidents_per_lakh_population;
                const diff =
                  rate !== null && nationalPopRate !== null
                    ? rate - nationalPopRate
                    : null;
                return (
                  <tr key={row.state} className="hover:bg-surface-canvas">
                    <td className="px-4 py-2.5 font-medium text-navy-900">
                      {row.state}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-navy-900">
                      {rate === null ? "N/A" : rate.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                      {row.total_accidents === null
                        ? "N/A"
                        : row.total_accidents.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                      {row.share_of_total_pct === null
                        ? "N/A"
                        : `${row.share_of_total_pct.toFixed(1)}%`}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-navy-600">
                      {diff === null
                        ? "N/A"
                        : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`}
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
