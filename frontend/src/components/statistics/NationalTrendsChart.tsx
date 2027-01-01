import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnnualTrendPoint } from "../../types/api";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function NationalTrendsChart({
  items,
}: {
  items: AnnualTrendPoint[];
}) {
  return (
    <Panel>
      <PanelHeader
        title="Annual National Accident Trends"
        subtitle="Total reported road accidents across India with year-over-year percentage change."
      />
      <PanelBody className="space-y-4">
        {items.length === 0 ? (
          <DataState
            variant="empty"
            title="No trend records available"
            description="Annual trend records will appear when verified state-level data is loaded."
          />
        ) : (
          <>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={items}
                  margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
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
                    tick={{ fill: "#4F6278", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                    }
                  />
                  <Tooltip
                    formatter={(value: number) => [
                      value.toLocaleString("en-IN"),
                      "National Accidents",
                    ]}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #D7DEE6",
                      fontSize: "12px",
                      color: "#0F1F33",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="national_total_accidents"
                    name="National Accidents"
                    stroke="#1D4E89"
                    strokeWidth={2.4}
                    dot={{ r: 4, fill: "#1D4E89" }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto border border-surface-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-surface-line bg-surface-canvas text-navy-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Year</th>
                    <th className="px-3 py-2 text-right font-medium">
                      National Total
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      YoY Change
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      YoY (%)
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      Per Lakh Pop
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-line">
                  {items.map((point) => (
                    <tr key={point.year}>
                      <td className="px-3 py-2 font-mono font-medium text-navy-900">
                        {point.year}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-900">
                        {point.national_total_accidents.toLocaleString("en-IN")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-700">
                        {point.yoy_change === null
                          ? "—"
                          : `${point.yoy_change > 0 ? "+" : ""}${point.yoy_change.toLocaleString("en-IN")}`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-700">
                        {point.yoy_change_pct === null
                          ? "—"
                          : `${point.yoy_change_pct > 0 ? "+" : ""}${point.yoy_change_pct.toFixed(2)}%`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-navy-600">
                        {point.accidents_per_lakh_population === null
                          ? "—"
                          : point.accidents_per_lakh_population.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
