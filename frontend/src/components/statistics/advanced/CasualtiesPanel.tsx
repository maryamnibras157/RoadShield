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
  CompanionSourceMeta,
  StateCasualtiesResponse,
} from "../../../types/api";
import { Alert } from "../../ui/Alert";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../../ui/Panel";

function formatInt(val: number | null): string {
  if (val === null) return "N/A";
  return val.toLocaleString("en-IN");
}

function formatFloat(val: number | null, suffix = ""): string {
  if (val === null) return "N/A";
  return `${val.toFixed(1)}${suffix}`;
}

export function CompanionSourcesNotice({
  title,
  sources,
  disclaimer,
}: {
  title: string;
  sources: CompanionSourceMeta[];
  disclaimer: string;
}) {
  return (
    <Alert tone="info" title={title}>
      <div className="space-y-2 text-xs leading-relaxed">
        <p>{disclaimer}</p>
        <div className="space-y-1 border-t border-surface-line pt-2 font-mono text-[11px] text-navy-600">
          {sources.map((src) => (
            <p key={`${src.metric_group}-${src.dataset_id}`}>
              <span className="font-semibold uppercase text-navy-800">
                {src.metric_group}:
              </span>{" "}
              {src.source_filename ?? src.name}
              {src.sha256_checksum ? (
                <span title={src.sha256_checksum}>
                  {" "}
                  &middot; SHA-256: {src.sha256_checksum.slice(0, 12)}&hellip;
                </span>
              ) : null}
              {src.source_resource_id ? (
                <span> &middot; OGD: {src.source_resource_id}</span>
              ) : null}
            </p>
          ))}
        </div>
      </div>
    </Alert>
  );
}

export function CasualtiesPanel({
  data,
  loading,
  error,
  onRetry,
}: {
  data: StateCasualtiesResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const [selectedState, setSelectedState] = useState<string>("__all__");
  const [includeTotal, setIncludeTotal] = useState(true);

  const yearsDesc = useMemo(() => {
    if (!data) return [];
    return [...data.years_available].sort((a, b) => b - a);
  }, [data]);

  const effectiveYear = useMemo(() => {
    if (selectedYear !== "all" && yearsDesc.includes(selectedYear)) {
      return selectedYear;
    }
    return yearsDesc[0] ?? null;
  }, [selectedYear, yearsDesc]);

  const stateOptions = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.items.filter((r) => !r.is_national_total).map((r) => r.state))].sort(
      (a, b) => a.localeCompare(b),
    );
  }, [data]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    return data.items
      .filter((r) => (effectiveYear === null ? true : r.year === effectiveYear))
      .filter((r) => (includeTotal ? true : !r.is_national_total))
      .filter((r) =>
        selectedState === "__all__" ? true : r.state === selectedState,
      )
      .sort((a, b) => {
        if (a.is_national_total !== b.is_national_total) {
          return a.is_national_total ? 1 : -1;
        }
        return (b.total_killed ?? -1) - (a.total_killed ?? -1);
      });
  }, [data, effectiveYear, includeTotal, selectedState]);

  const nationalRow = useMemo(() => {
    if (!data || effectiveYear === null) return null;
    return (
      data.items.find((r) => r.is_national_total && r.year === effectiveYear) ??
      null
    );
  }, [data, effectiveYear]);

  const chartData = useMemo(() => {
    if (!data || effectiveYear === null) return [];
    return data.items
      .filter((r) => !r.is_national_total && r.year === effectiveYear)
      .sort((a, b) => (b.total_killed ?? -1) - (a.total_killed ?? -1))
      .slice(0, 10)
      .map((r) => ({
        state: r.state.length > 14 ? `${r.state.slice(0, 13)}…` : r.state,
        fullState: r.state,
        killed: r.total_killed,
        injured: r.total_injured,
      }));
  }, [data, effectiveYear]);

  if (loading && !data) {
    return (
      <div className="flex items-center gap-2 border border-surface-line bg-surface px-4 py-8 text-sm text-navy-600">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        <span>Loading verified MoRTH casualty statistics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert tone="warning" title="Casualty statistics could not be loaded">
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
        title="No verified casualty statistics available"
        description="Persons killed, injured, and severity index records appear after importing MoRTH Annexures 3, 4, and 6."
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
              aria-label="Select reporting year for casualty statistics"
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
            <span>State / UT</span>
            <select
              aria-label="Filter casualty statistics by State or UT"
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
            <span>Include National Total / Average</span>
          </label>
        </div>

        <Badge tone="neutral">
          Edition {data.edition_year} &middot; {filteredRows.length} rows
        </Badge>
      </div>

      {nationalRow ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="border border-surface-line bg-surface p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-navy-500">
              All-India Killed ({nationalRow.year})
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
              {formatInt(nationalRow.total_killed)}
            </p>
            <p className="mt-1 text-xs text-navy-600">
              Per lakh pop:{" "}
              <span className="font-mono">
                {formatFloat(nationalRow.killed_per_lakh_population)}
              </span>
              {nationalRow.killed_roads_rate_is_provisional ? (
                <span className="ml-2 text-severity-moderate">
                  (2022 road rate provisional)
                </span>
              ) : null}
            </p>
          </div>
          <div className="border border-surface-line bg-surface p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-navy-500">
              All-India Injured ({nationalRow.year})
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
              {formatInt(nationalRow.total_injured)}
            </p>
            <p className="mt-1 text-xs text-navy-600">
              Per lakh pop:{" "}
              <span className="font-mono">
                {formatFloat(nationalRow.injured_per_lakh_population)}
              </span>
              {nationalRow.injured_roads_rate_is_provisional ? (
                <span className="ml-2 text-severity-moderate">
                  (2022 road rate provisional)
                </span>
              ) : null}
            </p>
          </div>
          <div className="border border-surface-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-navy-500">
                Severity Index ({nationalRow.year})
              </p>
              {nationalRow.severity_source_label ? (
                <Badge tone="moderate">
                  {nationalRow.severity_source_label}
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
              {formatFloat(nationalRow.severity_index)}
            </p>
            <p className="mt-1 text-xs text-navy-600">
              Published ratio (killed per 100 accidents). Non-additive.
            </p>
          </div>
        </div>
      ) : null}

      {selectedState === "__all__" && chartData.length > 0 ? (
        <Panel>
          <PanelHeader
            title={`Top 10 States / UTs by Persons Killed (${effectiveYear})`}
            subtitle="Side-by-side comparison of persons killed and injured (excludes All-India Total row)."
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
                  <Bar dataKey="killed" name="Persons Killed" fill="#B91C1C" />
                  <Bar dataKey="injured" name="Persons Injured" fill="#1D4E89" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader
          title={`State / UT Casualty Table (${effectiveYear})`}
          subtitle="NULL source values render as N/A; genuine zeros (e.g. Lakshadweep 2024) render as 0. Provisional 2022 road-length rates are marked (P)."
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-line text-left text-xs">
            <thead className="bg-surface-subtle font-mono text-[11px] uppercase tracking-wider text-navy-600">
              <tr>
                <th className="px-4 py-2.5">State / UT</th>
                <th className="px-3 py-2.5 text-right">Killed</th>
                <th className="px-3 py-2.5 text-right">K. Rank</th>
                <th className="px-3 py-2.5 text-right">K. Share</th>
                <th className="px-3 py-2.5 text-right">K. / 1L Pop</th>
                {effectiveYear === 2022 ? (
                  <>
                    <th className="px-3 py-2.5 text-right">K. / 10k Veh</th>
                    <th className="px-3 py-2.5 text-right">K. / 10k km (P)</th>
                  </>
                ) : null}
                <th className="px-3 py-2.5 text-right">Injured</th>
                <th className="px-3 py-2.5 text-right">I. Rank</th>
                <th className="px-3 py-2.5 text-right">I. Share</th>
                <th className="px-3 py-2.5 text-right">I. / 1L Pop</th>
                {effectiveYear === 2022 ? (
                  <>
                    <th className="px-3 py-2.5 text-right">I. / 10k Veh</th>
                    <th className="px-3 py-2.5 text-right">I. / 10k km (P)</th>
                  </>
                ) : null}
                <th className="px-3 py-2.5 text-right">Severity</th>
                <th className="px-3 py-2.5 text-right">Sev. Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line bg-surface">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={effectiveYear === 2022 ? 15 : 11}
                    className="px-4 py-6 text-center text-navy-500"
                  >
                    No casualty records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={`${r.state}-${r.year}`}
                    className={
                      r.is_national_total
                        ? "bg-surface-subtle font-semibold text-navy-900"
                        : "hover:bg-surface-subtle/60"
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-2">
                      {r.state}
                      {r.is_national_total && r.severity_source_label ? (
                        <span className="ml-2 text-[10px] font-medium uppercase tracking-wider text-navy-500">
                          ({r.severity_source_label})
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.total_killed)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {r.killed_national_rank ?? "N/A"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatFloat(r.killed_share_pct, "%")}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatFloat(r.killed_per_lakh_population)}
                    </td>
                    {effectiveYear === 2022 ? (
                      <>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatFloat(r.killed_per_10k_vehicles)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatFloat(r.killed_per_10k_km_roads)}
                          {r.killed_roads_rate_is_provisional &&
                          r.killed_per_10k_km_roads !== null ? (
                            <span className="ml-1 text-[10px] text-severity-moderate">
                              (P)
                            </span>
                          ) : null}
                        </td>
                      </>
                    ) : null}
                    <td className="px-3 py-2 text-right font-mono">
                      {formatInt(r.total_injured)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {r.injured_national_rank ?? "N/A"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatFloat(r.injured_share_pct, "%")}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatFloat(r.injured_per_lakh_population)}
                    </td>
                    {effectiveYear === 2022 ? (
                      <>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatFloat(r.injured_per_10k_vehicles)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatFloat(r.injured_per_10k_km_roads)}
                          {r.injured_roads_rate_is_provisional &&
                          r.injured_per_10k_km_roads !== null ? (
                            <span className="ml-1 text-[10px] text-severity-moderate">
                              (P)
                            </span>
                          ) : null}
                        </td>
                      </>
                    ) : null}
                    <td className="px-3 py-2 text-right font-mono">
                      {formatFloat(r.severity_index)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-navy-600">
                      {r.severity_national_rank ?? "N/A"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <CompanionSourcesNotice
        title="MoRTH 2024 Companion Casualty Sources (Independent Ownership)"
        sources={data.sources}
        disclaimer={data.disclaimer}
      />
    </div>
  );
}
