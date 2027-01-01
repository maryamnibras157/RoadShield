import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
  downloadStateStatisticsCsv,
  downloadStateStatisticsPdf,
  type StateCsvDatasetKey,
} from "../../services/reports";
import { fetchStatisticsYears } from "../../services/statistics";
import type { AvailableYearsResponse } from "../../types/api";
import { StateSourceNotice } from "../statistics/StateSourceNotice";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

interface GrowthPeriodOption {
  fromYear: number;
  toYear: number;
  label: string;
}

const STATE_PDF_SECTIONS = [
  "Report metadata, reporting period & scope notice",
  "National summary metrics for the selected year",
  "National year-over-year trends (vector bar chart & table)",
  "State/UT annual rankings & full 36-row table (official vs. derived)",
  "State/UT growth comparison (diverging bar chart & top movers)",
  "Population-normalized rates with frequency disclaimer",
  "Multi-year trajectory classification across available years",
  "Deterministic analytical insights & limitations",
  "Source attribution, methodology & unavailable metrics",
];

const STATE_CSV_EXPORTS: Array<{
  key: StateCsvDatasetKey;
  title: string;
  description: string;
  scopeNote: string;
}> = [
  {
    key: "state-annual",
    title: "State Annual Statistics CSV",
    description:
      "State/UT accident totals, shares, ranks, rank_basis, exposure rates, and roads_rate_is_provisional (national Total excluded).",
    scopeNote: "Uses selected reporting year",
  },
  {
    key: "growth",
    title: "Growth Analysis CSV",
    description:
      "Previous/current counts, absolute change, percentage change (blank when baseline is zero or missing), and direction.",
    scopeNote: "Uses selected growth period",
  },
  {
    key: "multi-year",
    title: "Multi-Year Comparison CSV",
    description:
      "Annual series, span change, mean annual count, mean population rate, and trajectory classification.",
    scopeNote: "Covers all available years + optional State/UT filter",
  },
  {
    key: "insights",
    title: "Analytical Insights CSV",
    description:
      "Deterministic backend-generated observations including metric, comparison basis, rank_basis, and limitation.",
    scopeNote: "Uses selected reporting year",
  },
];

export function StateStatisticsReportsSection() {
  const [yearsMeta, setYearsMeta] = useState<AvailableYearsResponse | null>(
    null,
  );
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedPairKey, setSelectedPairKey] = useState<string>("");
  const [statesFilter, setStatesFilter] = useState<string>("");

  const [pdfLoading, setPdfLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState<StateCsvDatasetKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadYears = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const res = await fetchStatisticsYears();
      setYearsMeta(res);
      if (res.latest_year !== null) {
        setSelectedYear((prev) =>
          prev !== null && res.years.includes(prev) ? prev : res.latest_year,
        );
      }
      const asc = [...res.years].sort((a, b) => a - b);
      if (asc.length >= 2) {
        const defaultKey = `${asc[asc.length - 2]}-${asc[asc.length - 1]}`;
        setSelectedPairKey((prev) => prev || defaultKey);
      }
    } catch (err) {
      setMetaError(
        err instanceof Error
          ? err.message
          : "Unable to load available reporting years for MoRTH exports.",
      );
      setYearsMeta(null);
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadYears();
  }, [loadYears]);

  const availableYearsDesc = useMemo(
    () => (yearsMeta ? [...yearsMeta.years].sort((a, b) => b - a) : []),
    [yearsMeta],
  );

  const growthPeriods: GrowthPeriodOption[] = useMemo(() => {
    if (!yearsMeta || yearsMeta.years.length < 2) return [];
    const asc = [...yearsMeta.years].sort((a, b) => a - b);
    const options: GrowthPeriodOption[] = [];
    for (let i = 0; i < asc.length - 1; i += 1) {
      options.push({
        fromYear: asc[i],
        toYear: asc[i + 1],
        label: `${asc[i]} → ${asc[i + 1]}`,
      });
    }
    if (asc.length > 2) {
      options.push({
        fromYear: asc[0],
        toYear: asc[asc.length - 1],
        label: `${asc[0]} → ${asc[asc.length - 1]} (Full span)`,
      });
    }
    return options;
  }, [yearsMeta]);

  const activePeriod = useMemo(
    () =>
      growthPeriods.find(
        (p) => `${p.fromYear}-${p.toYear}` === selectedPairKey,
      ) ?? growthPeriods[growthPeriods.length - 1] ?? null,
    [growthPeriods, selectedPairKey],
  );

  const isAnyDownloadBusy = pdfLoading || csvLoading !== null;

  async function handlePdfDownload() {
    if (selectedYear === null || isAnyDownloadBusy) return;
    setError(null);
    setSuccess(null);
    setPdfLoading(true);
    try {
      const filename = await downloadStateStatisticsPdf({
        year: selectedYear,
        fromYear: activePeriod?.fromYear,
        toYear: activePeriod?.toYear,
      });
      setSuccess(`Downloaded ${filename}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate the State/UT annual statistics PDF report.",
      );
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleCsvDownload(dataset: StateCsvDatasetKey, title: string) {
    if (isAnyDownloadBusy) return;
    setError(null);
    setSuccess(null);
    setCsvLoading(dataset);
    try {
      let filename: string;
      if (dataset === "state-annual" || dataset === "insights") {
        filename = await downloadStateStatisticsCsv(dataset, {
          year: selectedYear,
        });
      } else if (dataset === "growth") {
        filename = await downloadStateStatisticsCsv(dataset, {
          fromYear: activePeriod?.fromYear,
          toYear: activePeriod?.toYear,
        });
      } else {
        const parsedStates = statesFilter
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        filename = await downloadStateStatisticsCsv(dataset, {
          states: parsedStates.length > 0 ? parsedStates : undefined,
        });
      }
      setSuccess(`${title} downloaded as ${filename}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to export ${title} right now.`,
      );
    } finally {
      setCsvLoading(null);
    }
  }

  return (
    <section
      aria-labelledby="morth-state-reports-heading"
      className="space-y-6 border-t border-surface-line pt-8"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
            Verified Aggregate Exports
          </p>
          <Badge tone="blue">State / UT Aggregates</Badge>
        </div>
        <h2
          id="morth-state-reports-heading"
          className="text-xl font-semibold tracking-tight text-navy-900"
        >
          State &amp; UT Annual Statistics Reports (MoRTH)
        </h2>
        <p className="max-w-3xl text-sm text-navy-600">
          Download multi-page PDF reports and UTF-8 CSV exports generated from
          verified MoRTH State/UT annual aggregate records. Kept strictly
          separate from the incident-level reports above.
        </p>
      </div>

      {metaLoading ? (
        <DataState
          variant="loading"
          title="Loading available reporting years"
          description="Checking verified State/UT annual statistics metadata."
        />
      ) : metaError ? (
        <Alert tone="warning" title="Could not load State/UT export metadata">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{metaError}</span>
            <Button size="sm" onClick={() => void loadYears()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : !yearsMeta || availableYearsDesc.length === 0 || selectedYear === null ? (
        <DataState
          variant="empty"
          title="No verified State/UT statistics available"
          description="MoRTH aggregate exports will be enabled once verified annual records exist in PostgreSQL."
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
              title="State & UT Statistics PDF Report"
              subtitle="Multi-page ReportLab PDF with embedded vector charts, rankings, growth, population rates, trajectories, and insights."
            />
            <PanelBody className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label
                    htmlFor="morth-rep-year"
                    className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                  >
                    Reporting year
                  </label>
                  <select
                    id="morth-rep-year"
                    value={selectedYear}
                    disabled={isAnyDownloadBusy}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="block w-full border border-surface-line bg-surface px-3 py-2 font-mono text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    {availableYearsDesc.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="morth-rep-period"
                    className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                  >
                    Growth comparison period
                  </label>
                  <select
                    id="morth-rep-period"
                    value={
                      activePeriod
                        ? `${activePeriod.fromYear}-${activePeriod.toYear}`
                        : ""
                    }
                    disabled={isAnyDownloadBusy || growthPeriods.length === 0}
                    onChange={(e) => setSelectedPairKey(e.target.value)}
                    className="block w-full border border-surface-line bg-surface px-3 py-2 font-mono text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    {growthPeriods.length === 0 ? (
                      <option value="">Insufficient years</option>
                    ) : (
                      growthPeriods.map((pair) => (
                        <option
                          key={`${pair.fromYear}-${pair.toYear}`}
                          value={`${pair.fromYear}-${pair.toYear}`}
                        >
                          {pair.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="morth-rep-states"
                    className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                  >
                    Multi-year CSV State/UT filter (optional)
                  </label>
                  <input
                    id="morth-rep-states"
                    type="text"
                    value={statesFilter}
                    disabled={isAnyDownloadBusy}
                    onChange={(e) => setStatesFilter(e.target.value)}
                    placeholder="e.g. Tamil Nadu, Kerala (blank = all)"
                    className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-surface-line pt-4">
                <p className="max-w-2xl text-xs leading-relaxed text-navy-600">
                  Official MoRTH ranks are used where published (2024); earlier
                  years carry derived ranks labeled clearly. 2022 road-length
                  rates retain their provisional flag. Missing values remain
                  blank / N/A while legitimate zeros are preserved.
                </p>
                <Button
                  variant="primary"
                  disabled={isAnyDownloadBusy}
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
                      Download State/UT PDF
                    </>
                  )}
                </Button>
              </div>
            </PanelBody>
          </Panel>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Included State/UT PDF Sections"
                subtitle="Built directly from verified backend statistics services."
              />
              <PanelBody>
                <ol className="list-decimal space-y-1.5 pl-4 text-sm text-navy-700">
                  {STATE_PDF_SECTIONS.map((section) => (
                    <li key={section}>{section}</li>
                  ))}
                </ol>
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title="State/UT CSV Exports"
                subtitle="UTF-8 spreadsheets with NULLs left blank and zeros preserved."
              />
              <div className="divide-y divide-surface-line">
                {STATE_CSV_EXPORTS.map((item) => {
                  const isBusy = csvLoading === item.key;
                  const disabledForGrowth =
                    item.key === "growth" && !activePeriod;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-medium text-navy-900">
                          <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" />
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-navy-600">
                          {item.description}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-navy-500">
                          {item.scopeNote}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={isAnyDownloadBusy || disabledForGrowth}
                        onClick={() =>
                          void handleCsvDownload(item.key, item.title)
                        }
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

          <StateSourceNotice source={yearsMeta.source} />
        </>
      )}
    </section>
  );
}
