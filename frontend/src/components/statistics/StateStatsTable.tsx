import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import type {
  StateListResponse,
  StatisticsSortField,
  StatisticsSortOrder,
} from "../../types/api";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

function formatNumber(value: number | null, digits = 0): string {
  if (value === null) return "Unavailable";
  return digits > 0
    ? value.toFixed(digits)
    : value.toLocaleString("en-IN");
}

export function StateStatsTable({
  data,
  sortBy,
  sortOrder,
  selectedState,
  loading,
  onSortChange,
  onPageChange,
  onSelectState,
}: {
  data: StateListResponse | null;
  sortBy: StatisticsSortField;
  sortOrder: StatisticsSortOrder;
  selectedState: string | null;
  loading: boolean;
  onSortChange: (field: StatisticsSortField) => void;
  onPageChange: (nextOffset: number) => void;
  onSelectState: (state: string) => void;
}) {
  if (!data || data.items.length === 0) {
    return (
      <Panel>
        <PanelHeader
          title="State & UT Annual Table"
          subtitle="Click a row to inspect available historical annual records."
        />
        <PanelBody>
          <DataState
            variant="empty"
            title="No state records available"
            description="No verified State/UT records were returned for the selected year."
          />
        </PanelBody>
      </Panel>
    );
  }

  const start = data.offset + 1;
  const end = Math.min(data.offset + data.items.length, data.total_count);
  const canPrev = data.offset > 0;
  const canNext = data.offset + data.items.length < data.total_count;

  const sortableHeader = (label: string, field: StatisticsSortField, right = false) => {
    const active = sortBy === field;
    return (
      <th className={`px-4 py-3 font-medium ${right ? "text-right" : "text-left"}`}>
        <button
          type="button"
          onClick={() => onSortChange(field)}
          className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-navy-900 ${
            active ? "text-accent" : "text-navy-500"
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortOrder === "asc" ? (
              <ArrowUp className="h-3 w-3" />
            ) : (
              <ArrowDown className="h-3 w-3" />
            )
          ) : null}
        </button>
      </th>
    );
  };

  const hasProvisionalRoads = data.items.some(
    (item) => item.roads_rate_is_provisional && item.accidents_per_10k_km_roads !== null,
  );

  return (
    <Panel>
      <PanelHeader
        title={`State & UT Breakdown — ${data.year}`}
        subtitle={`Showing ${start}–${end} of ${data.total_count} States/UTs (All-India Total excluded). Click any State/UT row for historical details.`}
        action={
          hasProvisionalRoads ? (
            <Badge tone="moderate">{`${data.year} Road Rate Provisional`}</Badge>
          ) : null
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-surface-line bg-surface-canvas text-[11px]">
            <tr>
              {sortableHeader("State / UT", "state")}
              {sortableHeader("Accidents", "total_accidents", true)}
              {sortableHeader("Rank", "national_rank", true)}
              {sortableHeader("Share (%)", "share_of_total_pct", true)}
              {sortableHeader("Per Lakh Pop", "accidents_per_lakh_population", true)}
              <th className="px-4 py-3 text-right font-medium uppercase tracking-wider text-navy-500">
                Per 10k Vehicles
              </th>
              <th className="px-4 py-3 text-right font-medium uppercase tracking-wider text-navy-500">
                Per 10k Km Roads
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {data.items.map((row) => {
              const isSelected = selectedState === row.state;
              return (
                <tr
                  key={`${row.state}-${row.year}`}
                  onClick={() => onSelectState(row.state)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-accent-soft"
                      : "hover:bg-surface-canvas"
                  }`}
                >
                  <td className="px-4 py-2.5 font-medium text-navy-900">
                    {row.state}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-navy-900">
                    {formatNumber(row.total_accidents)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                    {row.national_rank === null ? "—" : `#${row.national_rank}`}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                    {row.share_of_total_pct === null
                      ? "Unavailable"
                      : `${row.share_of_total_pct.toFixed(1)}%`}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-navy-700">
                    {formatNumber(row.accidents_per_lakh_population, 1)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-navy-600">
                    {formatNumber(row.accidents_per_10k_vehicles, 1)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-navy-600">
                    <span>{formatNumber(row.accidents_per_10k_km_roads, 1)}</span>
                    {row.roads_rate_is_provisional &&
                    row.accidents_per_10k_km_roads !== null ? (
                      <span
                        title="Provisional value published by MoRTH"
                        aria-label="Provisional"
                        className="ml-1.5 inline-block border border-severity-moderate-border bg-severity-moderate-bg px-1 py-0.5 text-[10px] font-medium text-severity-moderate"
                      >
                        P
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-line bg-surface-canvas px-4 py-3 text-xs text-navy-600">
        <span>
          Page {Math.floor(data.offset / data.limit) + 1} of{" "}
          {Math.max(1, Math.ceil(data.total_count / data.limit))}
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!canPrev || loading}
            onClick={() => onPageChange(Math.max(0, data.offset - data.limit))}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!canNext || loading}
            onClick={() => onPageChange(data.offset + data.limit)}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </Panel>
  );
}
