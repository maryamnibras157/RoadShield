import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DataLevel, GeographicAnalysisPayload } from "../../types/api";
import { Alert } from "../ui/Alert";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

const TREND_COLORS = ["#1D4E89", "#C25E00", "#B42318"];

export function GeographyTab({
  geography,
  dataLevel,
}: {
  geography: GeographicAnalysisPayload;
  dataLevel: DataLevel;
}) {
  if (
    geography.state_comparisons.length === 0 &&
    geography.district_comparisons.length === 0
  ) {
    return (
      <DataState
        variant="empty"
        title="No geographic comparisons available"
        description="State and district comparisons appear once verified records exist for the selected data level."
      />
    );
  }

  // Merge top-3 location trends by year label for multi-line Recharts display
  const yearSet = new Set<string>();
  geography.trends.forEach((s) => s.yearly.forEach((p) => yearSet.add(p.label)));
  const mergedTrendData = Array.from(yearSet)
    .sort()
    .map((yr) => {
      const row: Record<string, string | number> = { year: yr };
      geography.trends.forEach((series) => {
        const match = series.yearly.find((p) => p.label === yr);
        if (match) row[series.location] = match.accidents;
      });
      return row;
    });

  return (
    <div className="space-y-5">
      {geography.concentration_note ? (
        <Alert tone="info" title="Accident concentration">
          {geography.concentration_note}
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="State-level comparison"
            subtitle={`Aggregated strictly from ${dataLevel}-level records.`}
          />
          <PanelBody>
            {geography.state_comparisons.length === 0 ? (
              <p className="text-sm text-navy-500">No state comparisons available.</p>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={geography.state_comparisons}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fill: "#34475E", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Bar dataKey="accidents" name="Accidents" fill="#1D4E89" maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="District-level comparison"
            subtitle={
              dataLevel === "state"
                ? "Not available in state-level aggregate datasets."
                : "Top districts ranked by recorded accident count."
            }
          />
          <PanelBody>
            {geography.district_comparisons.length === 0 ? (
              <div className="flex h-[260px] items-center justify-center border border-dashed border-surface-line bg-surface-canvas px-6 text-center">
                <p className="text-sm text-navy-500">
                  {dataLevel === "state"
                    ? "Switch to Incident-level or District-level data to compare districts."
                    : "No district names recorded for the current filters."}
                </p>
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={geography.district_comparisons}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fill: "#34475E", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Bar dataKey="accidents" name="Accidents" fill="#34475E" maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>
      </div>

      {mergedTrendData.length > 0 ? (
        <Panel>
          <PanelHeader
            title="Geographic trends over time"
            subtitle="Yearly comparison across the three highest-volume locations in this selection."
          />
          <PanelBody>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mergedTrendData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} />
                  <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {geography.trends.map((series, idx) => (
                    <Line
                      key={series.location}
                      type="monotone"
                      dataKey={series.location}
                      stroke={TREND_COLORS[idx % TREND_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 3.5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </PanelBody>
        </Panel>
      ) : null}
    </div>
  );
}
