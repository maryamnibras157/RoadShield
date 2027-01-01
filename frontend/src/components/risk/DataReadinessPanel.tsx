import type { DataReadinessSummary } from "../../types/api";
import { Badge } from "../ui/Badge";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function DataReadinessPanel({
  readiness,
}: {
  readiness: DataReadinessSummary;
}) {
  const missingEntries = Object.entries(readiness.missing_values);
  const classEntries = Object.entries(readiness.severity_class_distribution);

  return (
    <Panel>
      <PanelHeader
        title="Pre-Training Data Audit & Readiness"
        subtitle={readiness.status_message}
        action={
          <Badge tone={readiness.ready_for_training ? "ok" : "moderate"}>
            {readiness.ready_for_training ? "Ready for training" : "Not ready"}
          </Badge>
        }
      />
      <PanelBody className="space-y-5">
        <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div className="border-l-2 border-navy-900 pl-3">
            <p className="text-xs uppercase tracking-wider text-navy-500">
              Verified incident rows
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
              {readiness.verified_incident_rows.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="border-l-2 border-accent pl-3">
            <p className="text-xs uppercase tracking-wider text-navy-500">
              Inconsistent records
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
              {readiness.inconsistent_records.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="border-l-2 border-severity-moderate pl-3">
            <p className="text-xs uppercase tracking-wider text-navy-500">
              Distinct target classes
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-navy-900">
              {classEntries.length}
            </p>
          </div>
        </div>

        {readiness.blocking_reasons.length > 0 ? (
          <div className="border border-severity-moderate-border bg-severity-moderate-bg px-4 py-3 text-xs text-navy-800">
            <p className="font-semibold text-navy-900">
              Why prediction is currently unavailable
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              {readiness.blocking_reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 text-xs lg:grid-cols-2">
          <div className="border-t border-surface-line pt-3">
            <p className="font-semibold uppercase tracking-wider text-navy-600">
              Leakage columns excluded
            </p>
            <p className="mt-1 text-navy-700">
              Outcome fields excluded when predicting severity:{" "}
              <span className="font-mono">
                {readiness.excluded_leakage_columns.join(", ")}
              </span>
            </p>
          </div>
          <div className="border-t border-surface-line pt-3">
            <p className="font-semibold uppercase tracking-wider text-navy-600">
              Missing value inspection
            </p>
            <p className="mt-1 text-navy-700">
              {missingEntries.length > 0
                ? missingEntries
                    .map(([col, cnt]) => `${col}: ${cnt.toLocaleString("en-IN")}`)
                    .join(" · ")
                : "No missing-value counts reported yet."}
            </p>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
