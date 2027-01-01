import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TemporalAnalysisPayload } from "../../types/api";
import { Alert } from "../ui/Alert";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

function EmptySlot({ message }: { message: string }) {
  return (
    <div className="flex h-[220px] items-center justify-center border border-dashed border-surface-line bg-surface-canvas px-6 text-center">
      <p className="max-w-sm text-sm text-navy-500">{message}</p>
    </div>
  );
}

export function TemporalTab({
  temporal,
}: {
  temporal: TemporalAnalysisPayload;
}) {
  return (
    <div className="space-y-5">
      <Alert tone="info" title="Timestamp support note">
        {temporal.timestamp_note}
      </Alert>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Yearly accident trends"
            subtitle="Shows whether recorded collisions are rising, falling, or stable across years."
          />
          <PanelBody>
            {temporal.yearly.length === 0 ? (
              <EmptySlot message="No yearly data available for the selected filters." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={temporal.yearly}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} />
                    <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }}
                    />
                    <Line type="monotone" dataKey="accidents" name="Accidents" stroke="#1D4E89" strokeWidth={2.2} dot={{ r: 3.5 }} />
                    <Line type="monotone" dataKey="fatalities" name="Fatalities" stroke="#B42318" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Monthly accident distribution"
            subtitle="Highlights seasonal peaks such as monsoon months or holiday travel periods."
          />
          <PanelBody>
            {!temporal.timestamp_supported || temporal.monthly.length === 0 ? (
              <EmptySlot message="Monthly patterns require timestamped incident-level records." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={temporal.monthly}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#4F6278", fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Bar dataKey="accidents" name="Accidents" fill="#1D4E89" maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Day-wise patterns"
            subtitle="Compares weekday commuter traffic against weekend travel patterns."
          />
          <PanelBody>
            {!temporal.timestamp_supported || temporal.day_of_week.length === 0 ? (
              <EmptySlot message="Day-of-week patterns require timestamped incident-level records." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={temporal.day_of_week}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} />
                    <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Bar dataKey="accidents" name="Accidents" fill="#34475E" maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Time-of-day patterns"
            subtitle="Groups collisions into four readable 6-hour windows across the day."
          />
          <PanelBody>
            {!temporal.timestamp_supported || temporal.time_of_day.length === 0 ? (
              <EmptySlot message="Time-of-day patterns require timestamped incident-level records." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={temporal.time_of_day}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#4F6278", fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Bar dataKey="accidents" name="Accidents" fill="#C25E00" maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
