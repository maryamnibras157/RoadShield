import { Loader2, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StateDetailResponse } from "../../types/api";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function StateDetailPanel({
  detail,
  loading,
  error,
  onClose,
}: {
  detail: StateDetailResponse | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}) {
  if (!loading && !error && !detail) {
    return null;
  }

  return (
    <Panel>
      <PanelHeader
        title={
          detail
            ? `${detail.state} — Historical Annual Comparison`
            : "State / UT Historical Details"
        }
        subtitle={
          detail
            ? `${detail.country} · Years covered: ${detail.years_covered.join(", ")}`
            : "Loading verified annual statistics..."
        }
        action={
          <button
            type="button"
            onClick={onClose}
            aria-label="Close state details"
            className="p-1 text-navy-500 transition-colors hover:bg-surface-subtle hover:text-navy-900"
          >
            <X className="h-4 w-4" />
          </button>
        }
      />
      <PanelBody className="space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-navy-600">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            <span>Loading annual state statistics...</span>
          </div>
        ) : error ? (
          <Alert tone="warning" title="Could not load state details">
            {error}
          </Alert>
        ) : detail ? (
          <>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={detail.records}>
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="year"
                    tick={{ fill: "#4F6278", fontSize: 12 }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#4F6278", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [
                      value.toLocaleString("en-IN"),
                      "Accidents",
                    ]}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #D7DEE6",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="total_accidents"
                    name="Total Accidents"
                    fill="#1D4E89"
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto border border-surface-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-surface-line bg-surface-canvas text-navy-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Year</th>
                    <th className="px-3 py-2 text-right font-medium">Accidents</th>
                    <th className="px-3 py-2 text-right font-medium">Official Rank</th>
                    <th className="px-3 py-2 text-right font-medium">Share (%)</th>
                    <th className="px-3 py-2 text-right font-medium">Per Lakh Pop</th>
                    <th className="px-3 py-2 text-right font-medium">Per 10k Vehicles</th>
                    <th className="px-3 py-2 text-right font-medium">Per 10k Km Roads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-line">
                  {detail.records.map((rec) => (
                    <tr key={rec.year}>
                      <td className="px-3 py-2 font-mono font-medium text-navy-900">
                        {rec.year}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-900">
                        {rec.total_accidents === null
                          ? "Unavailable"
                          : rec.total_accidents.toLocaleString("en-IN")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-700">
                        {rec.national_rank === null ? "—" : `#${rec.national_rank}`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-700">
                        {rec.share_of_total_pct === null
                          ? "Unavailable"
                          : `${rec.share_of_total_pct.toFixed(1)}%`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-700">
                        {rec.accidents_per_lakh_population === null
                          ? "Unavailable"
                          : rec.accidents_per_lakh_population.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-600">
                        {rec.accidents_per_10k_vehicles === null
                          ? "Unavailable"
                          : rec.accidents_per_10k_vehicles.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-600">
                        {rec.accidents_per_10k_km_roads === null ? (
                          "Unavailable"
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            {rec.accidents_per_10k_km_roads.toFixed(1)}
                            {rec.roads_rate_is_provisional ? (
                              <Badge tone="moderate">Provisional</Badge>
                            ) : null}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </PanelBody>
    </Panel>
  );
}
