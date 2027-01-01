import type { DistrictAggregate } from "../../types/api";
import { Panel, PanelHeader } from "../ui/Panel";

export function DistrictAggregatesPanel({
  aggregates,
}: {
  aggregates: DistrictAggregate[];
}) {
  if (aggregates.length === 0) {
    return null;
  }

  return (
    <Panel>
      <PanelHeader
        title="District-Level Aggregation"
        subtitle="Verified records without exact coordinates are summarized here rather than assigning artificial map pins."
      />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-surface-line bg-surface-canvas text-xs uppercase tracking-wider text-navy-500">
            <tr>
              <th className="px-5 py-3 font-medium">District</th>
              <th className="px-5 py-3 font-medium">State</th>
              <th className="px-5 py-3 text-right font-medium">Records</th>
              <th className="px-5 py-3 text-right font-medium">Fatalities</th>
              <th className="px-5 py-3 text-right font-medium">Injuries</th>
              <th className="px-5 py-3 font-medium">Years</th>
              <th className="px-5 py-3 font-medium">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {aggregates.map((item) => (
              <tr
                key={`${item.country}-${item.state}-${item.district}`}
                className="hover:bg-surface-canvas"
              >
                <td className="px-5 py-3 font-medium text-navy-900">
                  {item.district}
                </td>
                <td className="px-5 py-3 text-navy-700">{item.state}</td>
                <td className="px-5 py-3 text-right font-mono text-navy-900">
                  {item.record_count.toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3 text-right font-mono text-severity-high">
                  {item.fatalities.toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3 text-right font-mono text-severity-moderate">
                  {item.injuries.toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-navy-600">
                  {item.years.length > 1
                    ? `${item.years[0]}–${item.years[item.years.length - 1]}`
                    : item.years[0] ?? "—"}
                </td>
                <td className="px-5 py-3 text-xs text-navy-600">
                  {item.sources.join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
