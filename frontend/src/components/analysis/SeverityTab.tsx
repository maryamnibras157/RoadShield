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
import type { FactorItem, SeverityBucket } from "../../types/api";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

const BUCKET_COLORS: Record<SeverityBucket["key"], string> = {
  fatal: "#B42318",
  serious_injury: "#C25E00",
  minor_injury: "#2A69AC",
  other: "#5D6E82",
};

export function SeverityTab({
  buckets,
  rawItems,
}: {
  buckets: SeverityBucket[];
  rawItems: FactorItem[];
}) {
  if (buckets.length === 0) {
    return (
      <DataState
        variant="empty"
        title="No severity breakdown available"
        description="Severity categories will appear here once verified records exist for the selected data level and filters."
      />
    );
  }

  return (
    <div className="space-y-5">
      <Panel>
        <PanelHeader
          title="Severity distribution overview"
          subtitle="Separates fatal, serious injury, minor injury, and other recorded collision outcomes."
        />
        <PanelBody className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={buckets}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
              >
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="label" width={145} tick={{ fill: "#34475E", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                <Bar dataKey="count" name="Accidents" maxBarSize={28}>
                  {buckets.map((bucket) => (
                    <Cell key={bucket.key} fill={BUCKET_COLORS[bucket.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-surface-line">
            {buckets.map((bucket) => (
              <div key={bucket.key} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0"
                      style={{ backgroundColor: BUCKET_COLORS[bucket.key] }}
                    />
                    {bucket.label}
                  </span>
                  <span className="font-mono text-xs text-navy-700">
                    {bucket.count.toLocaleString("en-IN")} ({bucket.percentage}%)
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-navy-600">
                  {bucket.explanation}
                </p>
              </div>
            ))}
          </div>
        </PanelBody>
      </Panel>

      {rawItems.length > 0 ? (
        <Panel>
          <PanelHeader
            title="Exact source severity labels"
            subtitle="Preserves the original wording reported in the verified dataset."
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-surface-line bg-surface-canvas text-xs uppercase tracking-wider text-navy-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Category Label</th>
                  <th className="px-5 py-3 text-right font-medium">Accidents</th>
                  <th className="px-5 py-3 text-right font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-line">
                {rawItems.map((item) => (
                  <tr key={item.value}>
                    <td className="px-5 py-3 font-medium text-navy-900">{item.value}</td>
                    <td className="px-5 py-3 text-right font-mono text-navy-900">
                      {item.count.toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-navy-600">
                      {item.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
