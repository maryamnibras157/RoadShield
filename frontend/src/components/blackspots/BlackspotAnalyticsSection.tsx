import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";
import { fetchBlackspotBreakdown } from "../../services/blackspots";
import type { BlackspotBreakdownResponse } from "../../types/api";

const MAX_CHART_ITEMS = 12;

interface BlackspotAnalyticsSectionProps {
  stateFilter: string;
  districtFilter: string;
  roadNumberFilter: string;
  refreshToken: number;
  onSelectState: (state: string) => void;
  onSelectRecord: (id: string) => void;
}

function fmtNum(val: number | null): string {
  if (val === null) return "N/A";
  return val.toLocaleString("en-IN");
}

function fmtAxis(val: number): string {
  if (val >= 1000) return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
  return String(val);
}

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  border: "1px solid #D7DEE6",
  fontSize: "12px",
  color: "#0F1F33",
};

export function BlackspotAnalyticsSection({
  stateFilter,
  districtFilter,
  roadNumberFilter,
  refreshToken,
  onSelectState,
  onSelectRecord,
}: BlackspotAnalyticsSectionProps) {
  const [data, setData] = useState<BlackspotBreakdownResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: { active: boolean }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchBlackspotBreakdown({
          state: stateFilter || undefined,
          district: districtFilter || undefined,
          roadNumber: roadNumberFilter || undefined,
          topLimit: 15,
        });
        if (signal.active) setData(res);
      } catch (err) {
        if (signal.active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load official blackspot analytics.",
          );
          setData(null);
        }
      } finally {
        if (signal.active) setLoading(false);
      }
    },
    [stateFilter, districtFilter, roadNumberFilter],
  );

  useEffect(() => {
    const signal = { active: true };
    void load(signal);
    return () => {
      signal.active = false;
    };
  }, [load, refreshToken]);

  const activeScopeParts = useMemo(() => {
    const parts: string[] = [];
    if (stateFilter) parts.push(`State: ${stateFilter}`);
    if (districtFilter) parts.push(`District: ${districtFilter}`);
    if (roadNumberFilter) parts.push(`Highway: ${roadNumberFilter}`);
    return parts;
  }, [stateFilter, districtFilter, roadNumberFilter]);

  const topStatesByAccidents = useMemo(() => {
    if (!data) return [];
    return [...data.state_breakdown]
      .sort(
        (a, b) =>
          b.total_reported_accidents - a.total_reported_accidents ||
          b.record_count - a.record_count ||
          a.state.localeCompare(b.state),
      )
      .slice(0, MAX_CHART_ITEMS);
  }, [data]);

  const topStatesByFatalities = useMemo(() => {
    if (!data) return [];
    return data.state_breakdown.slice(0, MAX_CHART_ITEMS);
  }, [data]);

  const topDistricts = useMemo(() => {
    if (!data) return [];
    return data.district_breakdown.slice(0, MAX_CHART_ITEMS).map((d) => ({
      ...d,
      label: stateFilter
        ? d.district_traffic_unit
        : `${d.district_traffic_unit} (${d.state})`,
      shortLabel:
        d.district_traffic_unit.length > 20
          ? `${d.district_traffic_unit.slice(0, 19)}...`
          : d.district_traffic_unit,
    }));
  }, [data, stateFilter]);

  const topHighways = useMemo(() => {
    if (!data) return [];
    return data.highway_breakdown.slice(0, MAX_CHART_ITEMS).map((h) => ({
      ...h,
      displayLabel: h.is_unspecified_number
        ? `${h.highway_label} (unspec.)`
        : h.highway_label,
    }));
  }, [data]);

  const chartHeight = (len: number, min = 260) =>
    Math.max(min, Math.min(420, len * 28 + 56));

  return (
    <section
      aria-labelledby="blackspot-analytics-heading"
      className="space-y-5 border-t border-surface-line pt-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
              Aggregated Reference Analytics
            </p>
            <Badge tone="neutral">2016–2018 · official_blackspots</Badge>
            {activeScopeParts.length > 0 ? (
              <Badge tone="blue">{activeScopeParts.join(" · ")}</Badge>
            ) : (
              <Badge tone="ok">National Scope</Badge>
            )}
          </div>
          <h2
            id="blackspot-analytics-heading"
            className="text-lg font-semibold tracking-tight text-navy-900"
          >
            State, District & Highway Breakdown
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-navy-600">
            Computed directly in PostgreSQL from historical MoRTH top-ten
            highway blackspot reference records. Reuses the State, District, and
            Highway filters above. Location search, mismatch, and precision
            filters apply only to the Registry table below.
          </p>
        </div>
        {loading && data ? (
          <span className="font-mono text-[11px] text-navy-500">
            Updating aggregations...
          </span>
        ) : null}
      </div>

      {error ? (
        <Alert tone="warning" title="Blackspot analytics unavailable">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              size="sm"
              onClick={() => void load({ active: true })}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : loading && !data ? (
        <DataState
          variant="loading"
          title="Loading blackspot analytics"
          description="Aggregating state, district, highway, and data-quality metrics in PostgreSQL."
        />
      ) : !data || data.data_quality.total_records === 0 ? (
        <DataState
          variant="empty"
          title="No matching records for analytics"
          description="Adjust or reset the State, District, or Highway filters above to view aggregated comparisons."
        />
      ) : (
        <div className="space-y-5">
          {/* 1. Data-Quality & Precision Summary */}
          <Panel>
            <PanelHeader
              title="Data-Quality & Geographic Precision Summary"
              subtitle={`Summary across ${fmtNum(data.data_quality.total_records)} matching official blackspot reference record(s).`}
            />
            <PanelBody className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  {
                    label: "Matching Records",
                    value: fmtNum(data.data_quality.total_records),
                    note: `${fmtNum(data.data_quality.distinct_states)} state(s) · ${fmtNum(data.data_quality.distinct_districts)} district(s)`,
                  },
                  {
                    label: "Reported Accidents",
                    value: fmtNum(data.data_quality.total_reported_accidents),
                    note: "2016–2018 reported sum",
                  },
                  {
                    label: "Reported Fatalities",
                    value: fmtNum(data.data_quality.total_reported_fatalities),
                    note: "2016–2018 reported sum",
                  },
                  {
                    label: "Acc. Sum Mismatches",
                    value: fmtNum(data.data_quality.accident_sum_mismatch_count),
                    note: "Annual sum != reported total",
                  },
                  {
                    label: "Fat. Sum Mismatches",
                    value: fmtNum(data.data_quality.fatality_sum_mismatch_count),
                    note: "Annual sum != reported total",
                  },
                  {
                    label: "Chainage Fmt Notes",
                    value: fmtNum(data.data_quality.chainage_format_note_count),
                    note: `${fmtNum(data.data_quality.unspecified_highway_count)} unspecified 'NH'`,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="border border-surface-line bg-surface-canvas p-3"
                  >
                    <p className="text-[10px] font-medium uppercase tracking-wider text-navy-500">
                      {item.label}
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-navy-900">
                      {item.value}
                    </p>
                    <p className="mt-0.5 text-[11px] text-navy-500">
                      {item.note}
                    </p>
                  </div>
                ))}
              </div>

              {/* Precision distribution bar */}
              {(() => {
                const chainage =
                  data.data_quality.geographic_precision_breakdown.chainage;
                const locName =
                  data.data_quality.geographic_precision_breakdown.location_name;
                const total = Math.max(1, chainage + locName);
                const chainPct = Math.round((chainage / total) * 1000) / 10;
                const locPct = Math.round((locName / total) * 1000) / 10;
                return (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-navy-700">
                      <span className="font-medium">
                        Geographic Precision Distribution (No GPS coordinates)
                      </span>
                      <span className="font-mono text-[11px] text-navy-600">
                        chainage: {fmtNum(chainage)} ({chainPct}%) · location_name:{" "}
                        {fmtNum(locName)} ({locPct}%)
                      </span>
                    </div>
                    <div className="flex h-3 w-full overflow-hidden border border-surface-line bg-surface-canvas">
                      <div
                        className="bg-accent transition-all"
                        style={{ width: `${(chainage / total) * 100}%` }}
                        title={`chainage: ${chainage} records`}
                      />
                      <div
                        className="bg-severity-moderate transition-all"
                        style={{ width: `${(locName / total) * 100}%` }}
                        title={`location_name: ${locName} records`}
                      />
                    </div>
                  </div>
                );
              })()}
            </PanelBody>
          </Panel>

          {/* 2 & 3. State-wise Accident & Fatality Comparisons */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                title="State-wise Reported Accidents"
                subtitle={`Top ${topStatesByAccidents.length} of ${data.state_breakdown.length} State(s) by reported accidents across official blackspot reference records.`}
              />
              <PanelBody className="space-y-2">
                <div
                  className="w-full"
                  style={{ height: chartHeight(topStatesByAccidents.length) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topStatesByAccidents}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 10, bottom: 18 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fill: "#4F6278", fontSize: 11 }}
                        tickLine={false}
                        tickFormatter={fmtAxis}
                        label={{
                          value: "Reported Accidents (2016–2018)",
                          position: "insideBottom",
                          offset: -10,
                          style: { fill: "#4F6278", fontSize: 11 },
                        }}
                      />
                      <YAxis
                        type="category"
                        dataKey="state"
                        width={122}
                        tick={{ fill: "#34475E", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: number, _name, props) => {
                          const recs = (
                            props.payload as { record_count?: number }
                          )?.record_count;
                          return [
                            `${fmtNum(value)} (${recs ?? 0} ref. records)`,
                            "Reported Accidents",
                          ];
                        }}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Bar
                        dataKey="total_reported_accidents"
                        name="Reported Accidents"
                        fill="#1D4E89"
                        maxBarSize={18}
                        cursor="pointer"
                        onClick={(entry: {
                          state?: string;
                          payload?: { state?: string };
                        }) => {
                          const st = entry.payload?.state ?? entry.state;
                          if (st) onSelectState(st);
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-navy-500">
                  Click a bar to filter the dashboard and registry by that State.
                </p>
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title="State-wise Reported Fatalities"
                subtitle={`Top ${topStatesByFatalities.length} of ${data.state_breakdown.length} State(s) by reported fatalities across official blackspot reference records.`}
              />
              <PanelBody className="space-y-2">
                <div
                  className="w-full"
                  style={{ height: chartHeight(topStatesByFatalities.length) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topStatesByFatalities}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 10, bottom: 18 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fill: "#4F6278", fontSize: 11 }}
                        tickLine={false}
                        tickFormatter={fmtAxis}
                        label={{
                          value: "Reported Fatalities (2016–2018)",
                          position: "insideBottom",
                          offset: -10,
                          style: { fill: "#4F6278", fontSize: 11 },
                        }}
                      />
                      <YAxis
                        type="category"
                        dataKey="state"
                        width={122}
                        tick={{ fill: "#34475E", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: number, _name, props) => {
                          const recs = (
                            props.payload as { record_count?: number }
                          )?.record_count;
                          return [
                            `${fmtNum(value)} (${recs ?? 0} ref. records)`,
                            "Reported Fatalities",
                          ];
                        }}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Bar
                        dataKey="total_reported_fatalities"
                        name="Reported Fatalities"
                        fill="#B42318"
                        maxBarSize={18}
                        cursor="pointer"
                        onClick={(entry: {
                          state?: string;
                          payload?: { state?: string };
                        }) => {
                          const st = entry.payload?.state ?? entry.state;
                          if (st) onSelectState(st);
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-navy-500">
                  Values reflect published totals verbatim; 8 Jammu and Kashmir
                  rows carry fatality sum-mismatch flags.
                </p>
              </PanelBody>
            </Panel>
          </div>

          {/* 4 & 5. District Record Distribution & Highway Comparison */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                title="District-wise Blackspot Reference Distribution"
                subtitle={`Top ${topDistricts.length} of ${data.district_breakdown.length} traffic-unit district(s) by reference record count (not crash count).`}
              />
              <PanelBody className="space-y-2">
                <div
                  className="w-full"
                  style={{ height: chartHeight(topDistricts.length) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topDistricts}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 10, bottom: 18 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: "#4F6278", fontSize: 11 }}
                        tickLine={false}
                        label={{
                          value: "Reference Record Count",
                          position: "insideBottom",
                          offset: -10,
                          style: { fill: "#4F6278", fontSize: 11 },
                        }}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortLabel"
                        width={132}
                        tick={{ fill: "#34475E", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        labelFormatter={(_label, payload) => {
                          const p = payload?.[0]?.payload as
                            | { label?: string }
                            | undefined;
                          return p?.label ?? String(_label);
                        }}
                        formatter={(value, _name, props) => {
                          const numericValue =
                            typeof value === "number"
                              ? value
                              : Number(value ?? NaN);
                          const row = props.payload as {
                            total_reported_accidents?: number;
                            total_reported_fatalities?: number;
                          };
                          return [
                            `${fmtNum(Number.isFinite(numericValue) ? numericValue : null)} ref. record(s) · ${fmtNum(
                              row?.total_reported_accidents ?? null,
                            )} acc. · ${fmtNum(
                              row?.total_reported_fatalities ?? null,
                            )} fat.`,
                            "Distribution",
                          ];
                        }}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Bar
                        dataKey="record_count"
                        name="Reference Records"
                        fill="#C25E00"
                        maxBarSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-navy-500">
                  Shows how many of the State&apos;s published top-ten blackspot
                  entries fall in each traffic-unit district. Record counts do
                  not measure crash rates or total district risk.
                </p>
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title="Highway-wise Accidents & Fatalities"
                subtitle={`Top ${topHighways.length} of ${data.highway_breakdown.length} highway label(s) ordered by reported fatalities across official blackspot reference records.`}
              />
              <PanelBody className="space-y-2">
                <div
                  className="w-full"
                  style={{ height: chartHeight(topHighways.length, 280) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topHighways}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 10, bottom: 18 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fill: "#4F6278", fontSize: 11 }}
                        tickLine={false}
                        tickFormatter={fmtAxis}
                        label={{
                          value: "Reported Count (2016–2018)",
                          position: "insideBottom",
                          offset: -10,
                          style: { fill: "#4F6278", fontSize: 11 },
                        }}
                      />
                      <YAxis
                        type="category"
                        dataKey="displayLabel"
                        width={106}
                        tick={{ fill: "#34475E", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: number, name: string, props) => {
                          const row = props.payload as {
                            record_count?: number;
                            is_unspecified_number?: boolean;
                          };
                          const suffix = row?.is_unspecified_number
                            ? ` [${row.record_count} unspecified 'NH' rows]`
                            : ` [${row?.record_count ?? 0} ref. records]`;
                          return [`${fmtNum(value)}${suffix}`, name];
                        }}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar
                        dataKey="total_reported_accidents"
                        name="Reported Accidents"
                        fill="#1D4E89"
                        maxBarSize={12}
                      />
                      <Bar
                        dataKey="total_reported_fatalities"
                        name="Reported Fatalities"
                        fill="#B42318"
                        maxBarSize={12}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-navy-500">
                  Entries labeled &ldquo;NH (unspec.)&rdquo; had no route number
                  in the published source. Distinct notations (e.g., &ldquo;NH-44&rdquo;
                  vs. &ldquo;44&rdquo;) are preserved without speculative merging.
                </p>
              </PanelBody>
            </Panel>
          </div>

          {/* 6. Highest-Fatality Blackspot Reference Records Table */}
          <Panel>
            <PanelHeader
              title="Highest-Fatality Official Blackspot Records"
              subtitle={`Top ${data.highest_fatality_records.length} matching reference record(s) ordered by reported fatalities (2016–2018). Click a row to inspect raw vs. normalized details.`}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-surface-line bg-surface-canvas text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      Row
                    </th>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      State
                    </th>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      District
                    </th>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      Highway
                    </th>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      Location
                    </th>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      Chainage (Raw)
                    </th>
                    <th className="px-3 py-2.5 text-right font-medium uppercase tracking-wider text-navy-500">
                      Acc.
                    </th>
                    <th className="px-3 py-2.5 text-right font-medium uppercase tracking-wider text-navy-500">
                      Fat.
                    </th>
                    <th className="px-3 py-2.5 font-medium uppercase tracking-wider text-navy-500">
                      Notes
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-line">
                  {data.highest_fatality_records.map((row) => {
                    const chainageText =
                      row.chainage_start_raw === null &&
                      row.chainage_end_raw === null
                        ? "N/A"
                        : `${row.chainage_start_raw ?? "N/A"} → ${row.chainage_end_raw ?? "N/A"}`;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => onSelectRecord(row.id)}
                        className="cursor-pointer transition-colors hover:bg-surface-canvas"
                      >
                        <td className="px-3 py-2 font-mono text-navy-500">
                          {row.source_row_number}
                        </td>
                        <td className="px-3 py-2 font-medium text-navy-900">
                          {row.state}
                        </td>
                        <td className="px-3 py-2 text-navy-700">
                          {row.district_traffic_unit}
                        </td>
                        <td className="px-3 py-2 font-mono text-navy-800 whitespace-nowrap">
                          {row.road_number_normalized ?? row.road_number_raw}
                        </td>
                        <td className="min-w-[180px] px-3 py-2 text-navy-800">
                          {row.location_name}
                        </td>
                        <td className="px-3 py-2 font-mono text-navy-600 whitespace-nowrap">
                          {chainageText}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-navy-900">
                          {fmtNum(row.accidents_total_reported)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-severity-high">
                          {fmtNum(row.fatalities_total_reported)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            <Badge tone="neutral">
                              {row.geographic_precision}
                            </Badge>
                            {row.has_accident_sum_mismatch ? (
                              <Badge tone="high">AM</Badge>
                            ) : null}
                            {row.has_fatality_sum_mismatch ? (
                              <Badge tone="high">FM</Badge>
                            ) : null}
                            {row.has_chainage_format_note ? (
                              <Badge tone="moderate">CF</Badge>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-surface-line bg-surface-canvas px-4 py-2.5 text-[11px] leading-relaxed text-navy-600">
              {data.methodology_note}
            </div>
          </Panel>
        </div>
      )}
    </section>
  );
}
