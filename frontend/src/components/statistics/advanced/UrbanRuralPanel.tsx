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
  UrbanRuralAreaType,
  UrbanRuralStatsResponse,
} from "../../../types/api";
import { Alert } from "../../ui/Alert";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";
import { CompanionSourcesNotice } from "./CasualtiesPanel";

const AREA_LABELS: Record<UrbanRuralAreaType, string> = {
  urban: "Urban",
  rural: "Rural",
  total: "Total",
};

function formatInt(val: number | null): string {
  if (val === null) return "N/A";
  return val.toLocaleString("en-IN");
}

export function UrbanRuralPanel({
  data,
  loading,
  error,
  onRetry,
}: {
  data: UrbanRuralStatsResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [selectedArea, setSelectedArea] = useState<UrbanRuralAreaType | "all">(
    "all",
  );
  const [selectedState, setSelectedState] = useState<string>("__all__");
  const [includeTotal, setIncludeTotal] = useState(true);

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
      .filter((r) => (selectedArea === "all" ? true : r.area_type === selectedArea))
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
        const order: Record<UrbanRuralAreaType, number> = {
          urban: 0,
          rural: 1,
          total: 2,
        };
        return order[a.area_type] - order[b.area_type];
      });
  }, [data, selectedArea, includeTotal, selectedState]);

  const nationalByArea = useMemo(() => {
    const map = new Map<
      UrbanRuralAreaType,
      { acc: number | null; killed: number | null; injured: number | null }
    >();
    if (!data) return map;
    data.items
      .filter((r) => r.is_national_total)
      .forEach((r) =>
        map.set(r.area_type, {
          acc: r.total_accidents,
          killed: r.persons_killed,
          injured: r.total_injured,
        }),
      );
    return map;
  }, [data]);

  const chartData = useMemo(() => {
    if (!data || selectedArea !== "all") return [];
    const byState = new Map<
      string,
      { urban: number; rural: number; total: number }
    >();
    data.items
      .filter((r) => !r.is_national_total)
      .forEach((r) => {
        const entry = byState.get(r.state) ?? { urban: 0, rural: 0, total: 0 };
        if (r.area_type === "urban") entry.urban = r.total_accidents ?? 0;
        if (r.area_type === "rural") entry.rural = r.total_accidents ?? 0;
        if (r.area_type === "total") entry.total = r.total_accidents ?? 0;
        byState.set(r.state, entry);
      });
    return [...byState.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 10)
      .map(([st, vals]) => ({
        state: st.length > 14 ? `${st.slice(0, 13)}…` : st,
        fullState: st,
        urban: vals.urban,
        rural: vals.rural,
      }));
  }, [data, selectedArea]);

  if (loading && !data) {
    return (
      <div className="flex items-center gap-2 border border-surface-line bg-surface px-4 py-8 text-sm text-navy-600">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        <span>Loading verified MoRTH urban/rural statistics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Urban/rural statistics could not be loaded">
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
        title="No verified urban/rural statistics available"
        description="Urban, rural, and total breakdown records appear after importing MoRTH Annexure 39."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-surface-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="blue">Year {data.year}</Badge>

          <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
            <span>Area type</span>
            <select
              aria-label="Filter by area type"
              value={selectedArea}
              onChange={(e) =>
                setSelectedArea(e.target.value as UrbanRuralAreaType | "all")
              }
              className="border border-surface-line bg-surface px-2.5 py-1.5 text-xs text-navy-900 focus:border-accent focus:outline-none"
            >
              <option value="all">All (Urban, Rural &amp; Total)</option>
              <option value="urban">Urban</option>
              <option value="rural">Rural</option>
              <option value="total">Total</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
            <span>State / UT</span>
            <select
              aria-label="Filter urban/rural statistics by State or UT"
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(["urban", "rural", "total"] as UrbanRuralAreaType[]).map((area) => {
          const vals = nationalByArea.get(area);
          return (
            <div key={area} className="border border-surface-line bg-surface p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-navy-500">
                All-India {AREA_LABELS[area]} ({data.year})
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
                {formatInt(vals?.acc ?? null)}
              </p>
              <p className="mt-1 text-xs text-navy-600">
                Killed:{" "}
                <span className="font-mono">{formatInt(vals?.killed ?? null)}</span>{" "}
                &middot; Injured:{" "}
                <span className="font-mono">{formatInt(vals?.injured ?? null)}</span>
              </p>
            </div>
          );
        })}
      </div>

      {selectedArea === "all" &&
      selectedState === "__all__" &&
      chartData.length > 0 ? (
        <Panel>
          <PanelHeader
            title={`Urban vs. Rural Accidents — Top 10 States / UTs (${data.year})`}
            subtitle="Side-by-side total accident comparison (excludes combined Total rows and All-India summary)."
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
                  <Bar dataKey="urban" name="Urban Accidents" fill="#1D4E89" />
                  <Bar dataKey="rural" name="Rural Accidents" fill="#166534" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader
          title={`Urban, Rural & Total Breakdown (${data.year})`}
          subtitle="Genuine zero counts (e.g. Lakshadweep, Tripura rural minor injury, Chandigarh rural fatalities) render as 0; missing values render as N/A."
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-line text-left text-xs">
            <thead className="bg-surface-subtle font-mono text-[11px] uppercase tracking-wider text-navy-600">
              <tr>
                <th className="px-4 py-2.5">State / UT</th>
                <th className="px-3 py-2.5">Area</th>
                <th className="px-3 py-2.5 text-right">Total Acc.</th>
                <th className="px-3 py-2.5 text-right">Persons Killed</th>
                <th className="px-3 py-2.5 text-right">Grievously Inj.</th>
                <th className="px-3 py-2.5 text-right">Minor Inj.</th>
                <th className="px-3 py-2.5 text-right">Total Inj.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line bg-surface">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-navy-500">
                    No urban/rural records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={`${r.state}-${r.year}-${r.area_type}`}
                    className={
                      r.is_national_total || r.area_type === "total"
                        ? "bg-surface-subtle font-medium text-navy-900"
                        : "hover:bg-surface-subtle/60"
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-2">{r.state}</td>
                    <td className="px-3 py-2">
                      <Badge
                        tone={
                          r.area_type === "urban"
                            ? "blue"
                            : r.area_type === "rural"
                              ? "ok"
                              : "neutral"
                        }
                      >
                        {AREA_LABELS[r.area_type]}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.total_accidents)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.persons_killed)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.grievously_injured)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.minor_injured)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.total_injured)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <CompanionSourcesNotice
        title="MoRTH 2024 Urban & Rural Source"
        sources={[data.source]}
        disclaimer={data.disclaimer}
      />
    </div>
  );
}
