import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  RoadCategory,
  RoadCategoryStatsResponse,
} from "../../../types/api";
import { Alert } from "../../ui/Alert";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";
import { CompanionSourcesNotice } from "./CasualtiesPanel";

const CATEGORY_LABELS: Record<RoadCategory, string> = {
  national_highway: "National Highways",
  state_highway: "State Highways",
  other_roads: "Other Roads",
};

function formatInt(val: number | null): string {
  if (val === null) return "N/A";
  return val.toLocaleString("en-IN");
}

export function RoadCategoriesPanel({
  data,
  loading,
  error,
  onRetry,
}: {
  data: RoadCategoryStatsResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [selectedYear, setSelectedYear] = useState<number | "latest">("latest");
  const [selectedCategory, setSelectedCategory] = useState<
    RoadCategory | "all"
  >("all");
  const [selectedState, setSelectedState] = useState<string>("__all__");
  const [includeTotal, setIncludeTotal] = useState(true);

  const yearsDesc = useMemo(() => {
    if (!data) return [];
    return [...data.years_available].sort((a, b) => b - a);
  }, [data]);

  const effectiveYear = useMemo(() => {
    if (selectedYear !== "latest" && yearsDesc.includes(selectedYear)) {
      return selectedYear;
    }
    return yearsDesc[0] ?? null;
  }, [selectedYear, yearsDesc]);

  const stateOptions = useMemo(() => {
    if (!data) return [];
    return [
      ...new Set(
        data.items.filter((r) => !r.is_national_total).map((r) => r.state),
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [data]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    return data.items
      .filter((r) => (effectiveYear === null ? true : r.year === effectiveYear))
      .filter((r) =>
        selectedCategory === "all" ? true : r.road_category === selectedCategory,
      )
      .filter((r) => (includeTotal ? true : !r.is_national_total))
      .filter((r) =>
        selectedState === "__all__" ? true : r.state === selectedState,
      )
      .sort((a, b) => {
        if (a.is_national_total !== b.is_national_total) {
          return a.is_national_total ? 1 : -1;
        }
        if (a.state !== b.state) {
          return a.state.localeCompare(b.state);
        }
        return a.road_category.localeCompare(b.road_category);
      });
  }, [data, effectiveYear, selectedCategory, includeTotal, selectedState]);

  const nationalByCategory = useMemo(() => {
    const map = new Map<RoadCategory, number | null>();
    if (!data || effectiveYear === null) return map;
    data.items
      .filter((r) => r.is_national_total && r.year === effectiveYear)
      .forEach((r) => map.set(r.road_category, r.persons_killed));
    return map;
  }, [data, effectiveYear]);

  const chartData = useMemo(() => {
    if (!data || effectiveYear === null || selectedCategory !== "all") {
      return [];
    }
    const byState = new Map<
      string,
      {
        national_highway: number;
        state_highway: number;
        other_roads: number;
        total: number;
      }
    >();
    data.items
      .filter((r) => !r.is_national_total && r.year === effectiveYear)
      .forEach((r) => {
        const entry = byState.get(r.state) ?? {
          national_highway: 0,
          state_highway: 0,
          other_roads: 0,
          total: 0,
        };
        const killed = r.persons_killed ?? 0;
        entry[r.road_category] = killed;
        entry.total += killed;
        byState.set(r.state, entry);
      });
    return [...byState.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 10)
      .map(([st, vals]) => ({
        state: st.length > 14 ? `${st.slice(0, 13)}…` : st,
        fullState: st,
        ...vals,
      }));
  }, [data, effectiveYear, selectedCategory]);

  if (loading && !data) {
    return (
      <div className="flex items-center gap-2 border border-surface-line bg-surface px-4 py-8 text-sm text-navy-600">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        <span>Loading verified MoRTH road-category statistics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Road-category statistics could not be loaded">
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
        title="No verified road-category statistics available"
        description="National Highway, State Highway, and Other Roads statistics appear after importing MoRTH Annexures 10, 15, and 19."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-surface-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
            <span>Year</span>
            <select
              aria-label="Select reporting year for road-category statistics"
              value={effectiveYear ?? ""}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="border border-surface-line bg-surface px-2.5 py-1.5 font-mono text-xs text-navy-900 focus:border-accent focus:outline-none"
            >
              {yearsDesc.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
            <span>Category</span>
            <select
              aria-label="Filter by road category"
              value={selectedCategory}
              onChange={(e) =>
                setSelectedCategory(e.target.value as RoadCategory | "all")
              }
              className="border border-surface-line bg-surface px-2.5 py-1.5 text-xs text-navy-900 focus:border-accent focus:outline-none"
            >
              <option value="all">All categories</option>
              {data.categories_available.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
            <span>State / UT</span>
            <select
              aria-label="Filter road-category statistics by State or UT"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="border border-surface-line bg-surface px-2.5 py-1.5 text-xs text-navy-900 focus:border-accent focus:outline-none"
            >
              <option value="__all__">All States / UTs</option>
              {stateOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-navy-700">
            <input
              type="checkbox"
              checked={includeTotal}
              onChange={(e) => setIncludeTotal(e.target.checked)}
              className="accent-accent"
            />
            <span>Include National Total</span>
          </label>
        </div>

        <Badge tone="neutral">{filteredRows.length} rows</Badge>
      </div>

      {effectiveYear !== null ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(
            ["national_highway", "state_highway", "other_roads"] as RoadCategory[]
          ).map((cat) => (
            <div key={cat} className="border border-surface-line bg-surface p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-navy-500">
                All-India {CATEGORY_LABELS[cat]} Killed ({effectiveYear})
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
                {formatInt(nationalByCategory.get(cat) ?? null)}
              </p>
              <p className="mt-1 text-xs text-navy-600">
                {cat === "other_roads"
                  ? "Includes fatal accidents, total accidents, and injured."
                  : "Persons killed only (accidents & injured not in source)."}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {selectedCategory === "all" &&
      selectedState === "__all__" &&
      chartData.length > 0 ? (
        <Panel>
          <PanelHeader
            title={`Persons Killed by Road Category — Top 10 States / UTs (${effectiveYear})`}
            subtitle="Stacked persons-killed breakdown across mutually exclusive road categories (excludes All-India Total)."
          />
          <PanelBody>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 16, left: 4, bottom: 32 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="state"
                    tick={{ fontSize: 11, fill: "#334155" }}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
                  <Tooltip
                    formatter={(value: unknown) =>
                      typeof value === "number"
                        ? value.toLocaleString("en-IN")
                        : "N/A"
                    }
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullState ?? ""
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="national_highway"
                    stackId="killed"
                    name="National Highways"
                    fill="#B91C1C"
                  />
                  <Bar
                    dataKey="state_highway"
                    stackId="killed"
                    name="State Highways"
                    fill="#C25E00"
                  />
                  <Bar
                    dataKey="other_roads"
                    stackId="killed"
                    name="Other Roads"
                    fill="#1D4E89"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader
          title={`Road Category Breakdown (${effectiveYear})`}
          subtitle="Extended accident and injury columns remain N/A on National and State Highways; genuine zeros (e.g. Delhi & Chandigarh SH) render as 0."
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-line text-left text-xs">
            <thead className="bg-surface-subtle font-mono text-[11px] uppercase tracking-wider text-navy-600">
              <tr>
                <th className="px-4 py-2.5">State / UT</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5 text-right">Persons Killed</th>
                <th className="px-3 py-2.5 text-right">Killed Rank</th>
                <th className="px-3 py-2.5 text-right">Fatal Acc.</th>
                <th className="px-3 py-2.5 text-right">Total Acc.</th>
                <th className="px-3 py-2.5 text-right">Acc. Rank</th>
                <th className="px-3 py-2.5 text-right">Injured</th>
                <th className="px-3 py-2.5 text-right">Inj. Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line bg-surface">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-navy-500">
                    No road-category records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={`${r.state}-${r.year}-${r.road_category}`}
                    className={
                      r.is_national_total
                        ? "bg-surface-subtle font-semibold text-navy-900"
                        : "hover:bg-surface-subtle/60"
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-2">{r.state}</td>
                    <td className="px-3 py-2">
                      <Badge
                        tone={
                          r.road_category === "national_highway"
                            ? "high"
                            : r.road_category === "state_highway"
                              ? "moderate"
                              : "blue"
                        }
                      >
                        {CATEGORY_LABELS[r.road_category]}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.persons_killed)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {r.killed_national_rank ?? "N/A"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {formatInt(r.fatal_accidents)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {formatInt(r.total_accidents)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {r.accidents_national_rank ?? "N/A"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {formatInt(r.persons_injured)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {r.injured_national_rank ?? "N/A"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <CompanionSourcesNotice
        title="MoRTH 2024 Road-Category Sources"
        sources={data.sources}
        disclaimer={data.disclaimer}
      />
    </div>
  );
}
