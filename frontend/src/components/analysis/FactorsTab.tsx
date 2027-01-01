import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FactorGroup } from "../../types/api";
import { Alert } from "../ui/Alert";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function FactorsTab({
  groups,
  unavailableFactors,
}: {
  groups: FactorGroup[];
  unavailableFactors: string[];
}) {
  if (groups.length === 0) {
    return (
      <DataState
        variant="empty"
        title="No contributing factor fields recorded"
        description="RoadShield only shows factors present in the verified dataset (road, weather, vehicle, human, or traffic conditions)."
      />
    );
  }

  return (
    <div className="space-y-5">
      {unavailableFactors.length > 0 ? (
        <Alert tone="info" title="Some factor groups are not recorded in this dataset">
          Not available for the current selection:{" "}
          {unavailableFactors.join(", ")}.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {groups.map((group) => (
          <Panel key={group.key}>
            <PanelHeader
              title={group.label}
              subtitle={`${group.explanation} (${group.total_labeled.toLocaleString("en-IN")} labeled records)`}
            />
            <PanelBody>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={group.items}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="value"
                      width={130}
                      tick={{ fill: "#34475E", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Bar dataKey="count" name="Accidents" fill="#1D4E89" maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </PanelBody>
          </Panel>
        ))}
      </div>
    </div>
  );
}
