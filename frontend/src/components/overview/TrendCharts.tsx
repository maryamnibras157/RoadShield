import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DistributionItem, TimeSeriesPoint } from "../../types/api";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

const EMPTY_MESSAGE = "No verified data available for the selected filters.";

function severityColor(key: string): string {
  const lower = key.toLowerCase();
  if (lower.includes("fatal")) return "#B42318";
  if (lower.includes("injur") || lower.includes("moderate") || lower.includes("grievous")) {
    return "#C25E00";
  }
  return "#1D4E89";
}

function EmptyChartFrame({ message = EMPTY_MESSAGE }: { message?: string }) {
  return (
    <div className="flex h-[240px] items-center justify-center border border-dashed border-surface-line bg-surface-canvas px-6 text-center">
      <p className="max-w-xs text-sm leading-relaxed text-navy-500">{message}</p>
    </div>
  );
}

export function TrendCharts({
  accidentsOverTime,
  fatalitiesOverTime,
  severityDistribution,
  categoryDistribution,
}: {
  accidentsOverTime: TimeSeriesPoint[];
  fatalitiesOverTime: TimeSeriesPoint[];
  severityDistribution: DistributionItem[];
  categoryDistribution: DistributionItem[];
}) {
  return (
    <section aria-label="Accident trends" className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-navy-900">
          Accident Trends
        </h2>
        <p className="mt-0.5 text-sm text-navy-600">
          Historical counts, severity share, and recorded accident categories.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Accidents over time */}
        <Panel>
          <PanelHeader
            title="Accidents over time"
            subtitle="Yearly count of verified collision records"
          />
          <PanelBody>
            {accidentsOverTime.length === 0 ? (
              <EmptyChartFrame />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={accidentsOverTime}
                    margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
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
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #D7DEE6",
                        fontSize: "12px",
                        color: "#0F1F33",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="accidents"
                      name="Accidents"
                      stroke="#1D4E89"
                      strokeWidth={2.2}
                      dot={{ r: 3.5, fill: "#1D4E89" }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>

        {/* 2. Fatalities over time */}
        <Panel>
          <PanelHeader
            title="Fatalities over time"
            subtitle="Yearly fatalities reported in verified records"
          />
          <PanelBody>
            {fatalitiesOverTime.length === 0 ? (
              <EmptyChartFrame />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={fatalitiesOverTime}
                    margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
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
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #D7DEE6",
                        fontSize: "12px",
                        color: "#0F1F33",
                      }}
                    />
                    <Bar
                      dataKey="fatalities"
                      name="Fatalities"
                      fill="#B42318"
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>

        {/* 3. Severity distribution */}
        <Panel>
          <PanelHeader
            title="Severity distribution"
            subtitle="Share of minor, injury, and fatal collisions"
          />
          <PanelBody>
            {severityDistribution.length === 0 ? (
              <EmptyChartFrame />
            ) : (
              <div className="grid h-[240px] grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={severityDistribution}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {severityDistribution.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={severityColor(entry.key)}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => value.toLocaleString("en-IN")}
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #D7DEE6",
                          fontSize: "12px",
                          color: "#0F1F33",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-2.5 text-sm">
                  {severityDistribution.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-3 border-b border-surface-line pb-2 last:border-b-0"
                    >
                      <span className="flex items-center gap-2 text-navy-800">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0"
                          style={{ backgroundColor: severityColor(item.key) }}
                        />
                        {item.label}
                      </span>
                      <span className="font-mono text-xs text-navy-600">
                        {item.count.toLocaleString("en-IN")} ({item.percentage}%)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </PanelBody>
        </Panel>

        {/* 4. Accident category distribution */}
        <Panel>
          <PanelHeader
            title="Accident category distribution"
            subtitle="Recorded collision categories from verified sources"
          />
          <PanelBody>
            {categoryDistribution.length === 0 ? (
              <EmptyChartFrame />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryDistribution}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: "#4F6278", fontSize: 12 }}
                      axisLine={{ stroke: "#D7DEE6" }}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={110}
                      tick={{ fill: "#34475E", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #D7DEE6",
                        fontSize: "12px",
                        color: "#0F1F33",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Accidents"
                      fill="#34475E"
                      maxBarSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>
      </div>
    </section>
  );
}
