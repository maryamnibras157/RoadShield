import { ExternalLink, Loader2, X } from "lucide-react";
import type { BlackspotItem } from "../../types/api";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

function fmtCount(value: number | null): string {
  if (value === null) return "Unavailable";
  return value.toLocaleString("en-IN");
}

function fmtText(value: string | null): string {
  if (value === null || value === "") return "Unavailable";
  return value;
}

export function BlackspotDetailPanel({
  item,
  loading,
  error,
  onClose,
}: {
  item: BlackspotItem | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}) {
  if (!loading && !error && !item) return null;

  return (
    <Panel>
      <PanelHeader
        title={
          item
            ? `Blackspot Record #${item.source_row_number} — ${item.location_name}`
            : "Official Blackspot Details"
        }
        subtitle={
          item
            ? `${item.state} · ${item.district_traffic_unit} · Assessment period ${item.assessment_period} (no GPS coordinates)`
            : "Loading record from official_blackspots..."
        }
        action={
          <button
            type="button"
            onClick={onClose}
            aria-label="Close blackspot details"
            className="p-1 text-navy-500 transition-colors hover:bg-surface-subtle hover:text-navy-900"
          >
            <X className="h-4 w-4" />
          </button>
        }
      />
      <PanelBody className="space-y-5">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-navy-600">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            <span>Loading blackspot record details...</span>
          </div>
        ) : error ? (
          <Alert tone="warning" title="Could not load blackspot record">
            {error}
          </Alert>
        ) : item ? (
          <>
            {/* Status & Data-Quality Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">Precision: {item.geographic_precision}</Badge>
              <Badge tone="neutral">Period: {item.assessment_period}</Badge>
              <Badge tone={item.has_accident_sum_mismatch ? "high" : "ok"}>
                {item.has_accident_sum_mismatch
                  ? "Accident Sum Mismatch"
                  : "Accidents Reconciled"}
              </Badge>
              <Badge tone={item.has_fatality_sum_mismatch ? "high" : "ok"}>
                {item.has_fatality_sum_mismatch
                  ? "Fatality Sum Mismatch"
                  : "Fatalities Reconciled"}
              </Badge>
              {item.has_chainage_format_note ? (
                <Badge tone="moderate">Non-Plain-Numeric Chainage</Badge>
              ) : null}
            </div>

            {item.has_chainage_format_note ? (
              <Alert tone="info" title="Chainage format note">
                This record uses non-plain-numeric chainage text (such as
                conventional highway km+m notation like <code>114+750</code>,
                stone notation like <code>508/8</code>, or textual units). The
                original CSV string is preserved verbatim below without
                alteration.
              </Alert>
            ) : null}

            {/* Raw vs Normalized Fields */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="border border-surface-line bg-surface-canvas p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                  Location &amp; Road Reference
                </h3>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Normalized State</dt>
                    <dd className="font-medium text-navy-900">{item.state}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Original Source State</dt>
                    <dd className="font-mono text-navy-700">
                      {item.source_state}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">District / Traffic Unit</dt>
                    <dd className="text-right font-medium text-navy-900">
                      {item.district_traffic_unit}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Raw District</dt>
                    <dd className="text-right font-mono text-navy-600">
                      &quot;{item.district_raw}&quot;
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Police Station</dt>
                    <dd className="text-right text-navy-900">
                      {fmtText(item.police_station)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Highway (Normalized)</dt>
                    <dd className="font-mono font-medium text-navy-900">
                      {fmtText(item.road_number_normalized)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Highway (Original Raw)</dt>
                    <dd className="font-mono text-navy-700">
                      &quot;{item.road_number_raw}&quot;
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Chainage Start (Raw)</dt>
                    <dd className="font-mono text-navy-900">
                      {fmtText(item.chainage_start_raw)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-navy-500">Chainage End (Raw)</dt>
                    <dd className="font-mono text-navy-900">
                      {fmtText(item.chainage_end_raw)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Annual Accident & Fatality Counts */}
              <div className="border border-surface-line bg-surface">
                <div className="border-b border-surface-line bg-surface-canvas px-4 py-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                    Annual Reported Counts ({item.assessment_period})
                  </h3>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-surface-line text-navy-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Year</th>
                      <th className="px-4 py-2 text-right font-medium">
                        Accidents
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        Fatalities
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-line">
                    <tr>
                      <td className="px-4 py-2 font-mono text-navy-700">2016</td>
                      <td className="px-4 py-2 text-right font-mono text-navy-900">
                        {fmtCount(item.accidents_2016)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-navy-900">
                        {fmtCount(item.fatalities_2016)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-navy-700">2017</td>
                      <td className="px-4 py-2 text-right font-mono text-navy-900">
                        {fmtCount(item.accidents_2017)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-navy-900">
                        {fmtCount(item.fatalities_2017)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-navy-700">2018</td>
                      <td className="px-4 py-2 text-right font-mono text-navy-900">
                        {fmtCount(item.accidents_2018)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-navy-900">
                        {fmtCount(item.fatalities_2018)}
                      </td>
                    </tr>
                    <tr className="bg-surface-canvas font-semibold">
                      <td className="px-4 py-2.5 text-navy-900">
                        Reported Total
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-navy-900">
                        {fmtCount(item.accidents_total_reported)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-severity-high">
                        {fmtCount(item.fatalities_total_reported)}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p className="border-t border-surface-line px-4 py-2.5 text-[11px] text-navy-500">
                  Missing values remain &quot;Unavailable&quot; and are never
                  converted to zero. Reported totals are displayed verbatim from
                  MoRTH source data even when yearly sums differ.
                </p>
              </div>
            </div>

            {/* Source Attribution */}
            <div className="border-t border-surface-line pt-3 text-[11px] leading-relaxed text-navy-500">
              <p>
                <strong className="text-navy-700">Source:</strong>{" "}
                {item.source.name} &mdash; {item.source.source_agency} (
                {item.source.publication_year ?? "N/A"})
                {item.source.source_url ? (
                  <>
                    {" "}
                    &middot;{" "}
                    <a
                      href={item.source.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                    >
                      Official resource
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                ) : null}
              </p>
              {item.source.sha256_checksum ? (
                <p className="font-mono break-all">
                  SHA-256: {item.source.sha256_checksum}
                </p>
              ) : null}
            </div>
          </>
        ) : null}
      </PanelBody>
    </Panel>
  );
}
