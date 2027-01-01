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
import type { StatisticsRankingsResponse } from "../../types/api";
import { Badge } from "../ui/Badge";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function StateRankingsChart({
  rankings,
  onSelectState,
}: {
  rankings: StatisticsRankingsResponse | null;
  onSelectState: (state: string) => void;
}) {
  if (!rankings || rankings.items.length === 0) {
    return (
      <Panel>
        <PanelHeader
          title="State & UT Rankings"
          subtitle="Top 10 States/UTs by reported accident count."
        />
        <PanelBody>
          <DataState
            variant="empty"
            title="No rankings available"
            description="Rankings appear once verified annual records exist for the selected year."
          />
        </PanelBody>
      </Panel>
    );
  }

  const isOfficial = rankings.rank_basis === "morth_official";
  const topTen = rankings.items.slice(0, 10);

  return (
    <Panel>
      <PanelHeader
        title={`State & UT Rankings — ${rankings.year}`}
        subtitle={
          isOfficial
            ? "Top 10 States/UTs ordered by official MoRTH national rank."
            : "Top 10 States/UTs ordered by derived rank computed from total accidents."
        }
        action={
          <Badge tone={isOfficial ? "ok" : "blue"}>
            {isOfficial ? "Official MoRTH Rank" : "Derived Rank"}
          </Badge>
        }
      />
      <PanelBody className="space-y-4">
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topTen}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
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
                tickFormatter={(v: number) =>
                  v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                }
              />
              <YAxis
                type="category"
                dataKey="state"
                width={125}
                tick={{ fill: "#34475E", fontSize: 11 }}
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
                  color: "#0F1F33",
                }}
              />
              <Bar
                dataKey="total_accidents"
                name="Total Accidents"
                maxBarSize={20}
                cursor="pointer"
                onClick={(entry: { state?: string; payload?: { state?: string } }) => {
                  const stateName = entry.payload?.state ?? entry.state;
                  if (stateName) onSelectState(stateName);
                }}
              >
                {topTen.map((item, idx) => (
                  <Cell
                    key={item.state}
                    fill={
                      idx === 0
                        ? "#B42318"
                        : idx < 3
                          ? "#C25E00"
                          : "#1D4E89"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <p className="text-[11px] leading-relaxed text-navy-500">
          {isOfficial
            ? "Ranks reflect official MoRTH publication values for this reporting year. Click any bar to view historical records."
            : "MoRTH did not publish official rank columns for this earlier year in Annexure 2; ranks shown are derived strictly from total accident counts."}
        </p>
      </PanelBody>
    </Panel>
  );
}
