import { useState } from "react";
import { motion } from "framer-motion";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { BlackspotReportsSection } from "../components/reports/BlackspotReportsSection";
import { StateStatisticsReportsSection } from "../components/reports/StateStatisticsReportsSection";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";
import {
  downloadCsvExport,
  downloadPdfReport,
  type CsvDatasetKey,
} from "../services/reports";

const REPORT_SECTIONS = [
  "Project title & generation metadata",
  "Selected geographic region",
  "Analysis period",
  "Accident statistics",
  "Accident trends (embedded chart + table)",
  "Severity analysis (embedded chart + table)",
  "Hotspot findings & coordinate extent",
  "Risk analysis / model evaluation (when trained)",
  "Decision support recommendations",
  "Data sources",
  "Methodology",
  "Limitations & responsible use",
];

const CSV_EXPORTS: Array<{
  key: CsvDatasetKey;
  title: string;
  description: string;
}> = [
  {
    key: "accidents-summary",
    title: "Accident Summary Table",
    description: "Yearly counts, fatalities, and injuries separated by data level.",
  },
  {
    key: "severity-breakdown",
    title: "Severity Breakdown Table",
    description: "Verified collision counts grouped by severity label and data level.",
  },
  {
    key: "hotspots",
    title: "Hotspot Findings Table",
    description: "Identified hotspot IDs, locations, coordinates, counts, and methods.",
  },
  {
    key: "recommendations",
    title: "Decision Support Recommendations",
    description: "All evidence-backed actions including priority and data limitations.",
  },
];

export function ReportsPage() {
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [year, setYear] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState<CsvDatasetKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const params = {
    country: country.trim() || undefined,
    state: state.trim() || undefined,
    district: district.trim() || undefined,
    year: year.trim() || undefined,
  };

  async function handlePdfDownload() {
    setError(null);
    setSuccess(null);
    setPdfLoading(true);
    try {
      await downloadPdfReport(params);
      setSuccess("PDF report generated and downloaded.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate the PDF report right now.",
      );
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleCsvDownload(key: CsvDatasetKey, label: string) {
    setError(null);
    setSuccess(null);
    setCsvLoading(key);
    try {
      await downloadCsvExport(key, params);
      setSuccess(`${label} exported as CSV.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to export ${label} right now.`,
      );
    } finally {
      setCsvLoading(null);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Evidence Sharing"
        title="Reports"
        description="Generate professional, downloadable PDF road safety reports (with embedded charts) and CSV exports suitable for academic demonstrations and planning reviews."
      />

      {error ? (
        <Alert tone="warning" title="Report export unavailable">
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
          title="PDF Road Safety Report"
          subtitle="Optionally narrow the report scope before downloading. Leave blank to cover all verified records."
        />
        <PanelBody className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="rep-country"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                Country (optional)
              </label>
              <input
                id="rep-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g. India"
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
            <div>
              <label
                htmlFor="rep-state"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                State (optional)
              </label>
              <input
                id="rep-state"
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Tamil Nadu"
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
            <div>
              <label
                htmlFor="rep-district"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                District (optional)
              </label>
              <input
                id="rep-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="All districts"
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
            <div>
              <label
                htmlFor="rep-year"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                Year (optional)
              </label>
              <input
                id="rep-year"
                type="number"
                min={1900}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="All years"
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-surface-line pt-4">
            <p className="text-xs text-navy-600">
              Generated with ReportLab. Includes only verified database records
              — never fabricated statistics or charts.
            </p>
            <Button
              variant="primary"
              disabled={pdfLoading}
              onClick={() => void handlePdfDownload()}
            >
              {pdfLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  Download PDF Report
                </>
              )}
            </Button>
          </div>
        </PanelBody>
      </Panel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Included PDF Report Sections"
            subtitle="Structured for academic review and road safety briefings."
          />
          <PanelBody>
            <ol className="list-decimal space-y-1.5 pl-4 text-sm text-navy-700">
              {REPORT_SECTIONS.map((section) => (
                <li key={section}>{section}</li>
              ))}
            </ol>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="CSV Data Exports"
            subtitle="Download structured analytical tables for spreadsheet or statistical review."
          />
          <div className="divide-y divide-surface-line">
            {CSV_EXPORTS.map((item) => {
              const isBusy = csvLoading === item.key;
              return (
                <div
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-medium text-navy-900">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" />
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-navy-600">
                      {item.description}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={csvLoading !== null}
                    onClick={() => void handleCsvDownload(item.key, item.title)}
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    CSV
                  </Button>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* Strictly separated verified MoRTH State/UT annual statistics exports */}
      <StateStatisticsReportsSection />

      {/* Strictly separated official MoRTH blackspot reference exports (2016–2018) */}
      <BlackspotReportsSection />
    </motion.div>
  );
}
