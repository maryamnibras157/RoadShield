import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StateListResponse, StateStatRow } from "../../../types/api";
import { Alert } from "../../ui/Alert";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";

const MIN_STATES = 2;
const MAX_STATES = 4;
const BAR_COLORS = ["#1D4E89", "#C25E00", "#0F1F33", "#166534"];

function formatInt(val: number | null): string {
  if (val === null) return "N/A";
  return val.toLocaleString("en-IN");
}

function formatFloat(val: number | null, suffix = ""): string {
  if (val === null) return "N/A";
  return `${val.toFixed(1)}${suffix}`;
}

export function StateComparisonPanel({
  availableYears,
  selectedYear,
  onYearChange,
  statesData,
  loading,
  error,
  onRetry,
}: {
  availableYears: number[];
  selectedYear: number;
  onYearChange: (year: number) => void;
  statesData: StateListResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [candidate, setCandidate] = useState<string>("");

  const allStates = useMemo(() => {
    if (!statesData) return [];
    return [...statesData.items]
      .map((item) => item.state)
      .sort((a, b) => a.localeCompare(b));
  }, [statesData]);

  // Seed default selection dynamically from top 3 States/UTs returned by the API
  useEffect(() => {
    if (!statesData || statesData.items.length === 0) return;
    setSelectedStates((prev) => {
      const valid = prev.filter((name) =>
        statesData.items.some((item) => item.state === name),
      );
      if (valid.length >= MIN_STATES) return valid;
      const topDefaults = [...statesData.items]
        .sort((a, b) => (b.total_accidents ?? -1) - (a.total_accidents ?? -1))
        .slice(0, 3)
        .map((r) => r.state);
      return topDefaults;
    });
  }, [statesData]);

  const unselectedOptions = useMemo(
    () => allStates.filter((name) => !selectedStates.includes(name)),
    [allStates, selectedStates],
  );

  useEffect(() => {
    if (!unselectedOptions.includes(candidate)) {
      setCandidate(unselectedOptions[0] ?? "");
    }
  }, [unselectedOptions, candidate]);

  const selectedRows: StateStatRow[] = useMemo(() => {
    if (!statesData) return [];
    const lookup = new Map(statesData.items.map((row) => [row.state, row]));
    return selectedStates
      .map((name) => lookup.get(name))
      .filter((row): row is StateStatRow => Boolean(row));
  }, [statesData, selectedStates]);

  const hasOfficialRanks =
    selectedRows.length > 0 && selectedRows.every((r) => r.national_rank !== null);

  const handleAddState = () => {
    if (
      !candidate ||
      selectedStates.includes(candidate) ||
      selectedStates.length >= MAX_STATES
    ) {
      return;
    }
    setSelectedStates((prev) => [...prev, candidate]);
  };

  const handleRemoveState = (name: string) => {
    setSelectedStates((prev) => prev.filter((s) => s !== name));
  };

  if (loading && !statesData) {
    return (
      <DataState
        variant="loading"
        title="Loading State/UT comparison data"
        description={`Fetching verified records for ${selectedYear}.`}
      />
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Could not load State/UT comparison data">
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
        title="No State/UT data available"
        description="Verified annual records are required to compare States and Union Territories."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Selection Bar */}
      <Panel>
        <PanelHeader
          title="Compare States & Union Territories"
          subtitle={`Select ${MIN_STATES} to ${MAX_STATES} States/UTs for side-by-side volume, share, and population-normalized comparisons.`}
          action={
            <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
              <span>Year</span>
              <select
                aria-label="Comparison reporting year"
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
                  style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                />
                {name}
                <button
                  type="button"
                  onClick={() => handleRemoveState(name)}
                  aria-label={`Remove ${name} from comparison`}
                  className="text-navy-500 transition-colors hover:text-navy-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}

            {selectedStates.length < MAX_STATES && unselectedOptions.length > 0 ? (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add State or UT to comparison"
                  value={candidate}
                  onChange={(e) => setCandidate(e.target.value)}
                  className="border border-surface-line bg-surface px-2.5 py-1 text-xs text-navy-900 focus:border-accent focus:outline-none"
                >
                  {unselectedOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleAddState}
                  disabled={!candidate}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
            ) : null}
          </div>

          {selectedStates.length < MIN_STATES ? (
            <Alert tone="info" title="Select at least two States/UTs">
              Add {MIN_STATES - selectedStates.length} more State/UT to generate a side-by-side comparison.
            </Alert>
          ) : null}
        </PanelBody>
      </Panel>

      {selectedRows.length >= MIN_STATES ? (
        <>
          {/* Separate Volume and Rate Charts (never mixed on the same axis) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                title={`Total Reported Accidents — ${selectedYear}`}
                subtitle="Raw annual accident volume (count of reported accidents)."
                action={<Badge tone="neutral">Volume Axis</Badge>}
              />
              <PanelBody>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={selectedRows}
                      margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="state"
                        tick={{ fill: "#34475E", fontSize: 11 }}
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
                        formatter={(value: unknown) => [
                          typeof value === "number"
                            ? value.toLocaleString("en-IN")
                            : "N/A",
                          "Reported Accidents",
                        ]}
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #D7DEE6",
                          fontSize: "12px",
                          color: "#0F1F33",
                        }}
                      />
                      <Bar
                        dataKey="total_accidents"
                        name="Reported Accidents"
                        maxBarSize={56}
                      >
                        {selectedRows.map((row, idx) => (
                          <Cell
                            key={row.state}
                            fill={BAR_COLORS[idx % BAR_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title={`Accidents per Lakh Population — ${selectedYear}`}
                subtitle="Population-normalized annual frequency (separate scale from volume)."
                action={<Badge tone="blue">Rate Axis</Badge>}
              />
              <PanelBody>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={selectedRows}
                      margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="state"
                        tick={{ fill: "#34475E", fontSize: 11 }}
                        axisLine={{ stroke: "#D7DEE6" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#4F6278", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [
                          typeof value === "number" ? value.toFixed(1) : "N/A",
                          "Per Lakh Population",
                        ]}
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #D7DEE6",
                          fontSize: "12px",
                          color: "#0F1F33",
                        }}
                      />
                      <Bar
                        dataKey="accidents_per_lakh_population"
                        name="Per Lakh Population"
                        maxBarSize={56}
                      >
                        {selectedRows.map((row, idx) => (
                          <Cell
                            key={row.state}
                            fill={BAR_COLORS[idx % BAR_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </PanelBody>
            </Panel>
          </div>

          {/* Side-by-Side Comparison Table */}
          <Panel>
            <PanelHeader
              title={`Detailed Side-by-Side Metrics — ${selectedYear}`}
              subtitle="All figures shown verbatim from the verified MoRTH dataset. Missing exposure rates remain N/A."
              action={
                <Badge tone={hasOfficialRanks ? "ok" : "neutral"}>
                  {hasOfficialRanks
                    ? "Official MoRTH Rank"
                    : "Official Rank N/A for Year"}
                </Badge>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-surface-line bg-surface-canvas text-[11px] uppercase tracking-wider text-navy-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Metric</th>
                    {selectedRows.map((row) => (
                      <th
                        key={row.state}
                        className="px-4 py-3 text-right font-medium text-navy-900"
                      >
                        {row.state}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-line">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-navy-700">
                      Total Accidents (Volume)
                    </td>
                    {selectedRows.map((row) => (
                      <td
                        key={row.state}
                        className="px-4 py-2.5 text-right font-mono font-medium text-navy-900"
                      >
                        {formatInt(row.total_accidents)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-navy-700">
                      Share of National Total (%)
                    </td>
                    {selectedRows.map((row) => (
                      <td
                        key={row.state}
                        className="px-4 py-2.5 text-right font-mono text-navy-800"
                      >
                        {formatFloat(row.share_of_total_pct, "%")}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-navy-700">
                      Accidents per Lakh Population
                    </td>
                    {selectedRows.map((row) => (
                      <td
                        key={row.state}
                        className="px-4 py-2.5 text-right font-mono text-navy-800"
                      >
                        {formatFloat(row.accidents_per_lakh_population)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-navy-700">
                      Official MoRTH National Rank
                    </td>
                    {selectedRows.map((row) => (
                      <td
                        key={row.state}
                        className="px-4 py-2.5 text-right font-mono text-navy-700"
                      >
                        {row.national_rank === null ? "N/A" : `#${row.national_rank}`}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-navy-700">
                      Accidents per 10k Vehicles
                      <span className="ml-1.5 text-[11px] font-normal text-navy-500">
                        (single-year availability)
                      </span>
                    </td>
                    {selectedRows.map((row) => (
                      <td
                        key={row.state}
                        className="px-4 py-2.5 text-right font-mono text-navy-600"
                      >
                        {formatFloat(row.accidents_per_10k_vehicles)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-navy-700">
                      Accidents per 10k Km Roads
                      <span className="ml-1.5 text-[11px] font-normal text-navy-500">
                        (provisional in 2022)
                      </span>
                    </td>
                    {selectedRows.map((row) => (
                      <td
                        key={row.state}
                        className="px-4 py-2.5 text-right font-mono text-navy-600"
                      >
                        {row.accidents_per_10k_km_roads === null ? (
                          "N/A"
                        ) : (
                          <span>
                            {row.accidents_per_10k_km_roads.toFixed(1)}
                            {row.roads_rate_is_provisional ? (
                              <span
                                title="Provisional value published by MoRTH"
                                aria-label="Provisional"
                                className="ml-1.5 inline-block border border-severity-moderate-border bg-severity-moderate-bg px-1 py-0.5 text-[10px] font-medium text-severity-moderate"
                              >
                                P
                              </span>
                            ) : null}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      ) : null}
    </div>
  );
}
