import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
  fetchBlackspotStates,
  fetchBlackspotSummary,
} from "../../services/blackspots";
import {
  downloadBlackspotsCsv,
  downloadBlackspotsPdf,
} from "../../services/reports";
import type { BlackspotSummaryResponse } from "../../types/api";
import { BlackspotSourceNotice } from "../blackspots/BlackspotSourceNotice";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function BlackspotReportsSection() {
  const [summary, setSummary] = useState<BlackspotSummaryResponse | null>(null);
  const [states, setStates] = useState<string[]>([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [selectedState, setSelectedState] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const [sumRes, stRes] = await Promise.all([
        fetchBlackspotSummary(),
        fetchBlackspotStates(),
      ]);
      setSummary(sumRes);
      setStates(stRes.states);
    } catch (err) {
      setMetaError(
        err instanceof Error
          ? err.message
          : "Unable to load official blackspot export metadata.",
      );
      setSummary(null);
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const busy = pdfLoading || csvLoading;

  async function handlePdfDownload() {
    if (busy) return;
    setError(null);
    setSuccess(null);
    setPdfLoading(true);
    try {
      const filename = await downloadBlackspotsPdf({
        state: selectedState || undefined,
      });
      setSuccess(`Downloaded ${filename}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate the official blackspots PDF report.",
      );
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleCsvDownload() {
    if (busy) return;
    setError(null);
    setSuccess(null);
    setCsvLoading(true);
    try {
      const filename = await downloadBlackspotsCsv({
        state: selectedState || undefined,
      });
      setSuccess(`Downloaded ${filename}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to export official blackspots CSV.",
      );
    } finally {
      setCsvLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="official-blackspot-reports-heading"
      className="space-y-6 border-t border-surface-line pt-8"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-severity-moderate">
            Historical Reference Registry
          </p>
          <Badge tone="moderate">2016–2018 · No GPS</Badge>
        </div>
        <h2
          id="official-blackspot-reports-heading"
          className="text-xl font-semibold tracking-tight text-navy-900"
        >
          Official Blackspot Reports (MoRTH 2016–2018)
        </h2>
        <p className="max-w-3xl text-sm text-navy-600">
          Download PDF and UTF-8 CSV exports generated strictly from{" "}
          <span className="font-mono text-xs">official_blackspots</span>. Kept
          separate from both incident-level records and 2021–2024 State/UT
          annual statistics.
        </p>
      </div>

      {metaLoading ? (
        <DataState
          variant="loading"
          title="Loading official blackspot export metadata"
          description="Checking verified blackspot summary and state filters."
        />
      ) : metaError ? (
        <Alert tone="warning" title="Official blackspot exports unavailable">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{metaError}</span>
            <Button size="sm" onClick={() => void loadMeta()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : !summary ? (
        <DataState
          variant="empty"
          title="No official blackspot records available"
          description="Exports will become available once verified official_blackspots records exist."
        />
      ) : (
        <>
          {error ? (
            <Alert tone="warning" title="Export failed">
              {error}
            </Alert>
          ) : null}

          {success ? (
            <Alert tone="success" title="Export complete">
              {success}
            </Alert>
          ) : null}

          <Panel>
            <PanelHeader
              title="Download Official Highway Blackspot Reports"
              subtitle={`Full dataset: ${summary.total_records.toLocaleString("en-IN")} records across ${summary.distinct_canonical_states} States/UTs (${summary.total_reported_accidents.toLocaleString("en-IN")} reported accidents, ${summary.total_reported_fatalities.toLocaleString("en-IN")} reported fatalities).`}
            />
            <PanelBody className="space-y-5">
              <div className="max-w-sm">
                <label
                  htmlFor="bs-rep-state"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  State filter (optional)
                </label>
                <select
                  id="bs-rep-state"
                  value={selectedState}
                  disabled={busy}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  <option value="">
                    All States ({summary.total_records} records)
                  </option>
                  {states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-wrap items-center justify-between gap-4 border border-surface-line bg-surface-canvas p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                      <FileText className="h-4 w-4 shrink-0 text-accent" />
                      Official Blackspots PDF Report
                    </p>
                    <p className="text-xs leading-relaxed text-navy-600">
                      Landscape ReportLab PDF with state-wise fatality chart,
                      summary metrics, detailed records with verbatim raw
                      chainage, precision notes, and disclaimers.
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handlePdfDownload()}
                  >
                    {pdfLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        PDF
                      </>
                    )}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border border-surface-line bg-surface-canvas p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" />
                      Official Blackspots CSV Export
                    </p>
                    <p className="text-xs leading-relaxed text-navy-600">
                      UTF-8 CSV preserving verbatim raw chainage, source rows,
                      annual/reported counts (NULLs blank), mismatch flags,
                      chainage notes, and geographic precision.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void handleCsvDownload()}
                  >
                    {csvLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Exporting...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        CSV
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </PanelBody>
          </Panel>

          <BlackspotSourceNotice
            source={summary.source}
            unreportedNote={summary.unreported_states_note}
          />
        </>
      )}
    </section>
  );
}
