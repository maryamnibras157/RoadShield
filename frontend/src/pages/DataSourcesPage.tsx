import { useCallback, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { DataState } from "../components/ui/DataState";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";
import {
  commitCsvDataset,
  deleteDatasetSource,
  fetchImportedSources,
  fetchOfficialCatalog,
  previewCsvDataset,
} from "../services/data";
import type {
  CsvImportSummaryResponse,
  CsvPreviewResponse,
  DataGranularity,
  DatasetSourceItem,
  OfficialCatalogEntry,
} from "../types/api";

export function DataSourcesPage() {
  const [catalog, setCatalog] = useState<OfficialCatalogEntry[]>([]);
  const [sources, setSources] = useState<DatasetSourceItem[]>([]);
  const [loadingLists, setLoadingLists] = useState(true);
  const [listsError, setListsError] = useState<string | null>(null);

  // Upload & provenance form state
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [originalTitle, setOriginalTitle] = useState("");
  const [sourceAgency, setSourceAgency] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [regionScope, setRegionScope] = useState("Tamil Nadu, India");
  const [publicationYear, setPublicationYear] = useState("");
  const [granularity, setGranularity] = useState<DataGranularity>("district");
  const [limitations, setLimitations] = useState("");
  const [isVerified, setIsVerified] = useState(true);

  const [preview, setPreview] = useState<CsvPreviewResponse | null>(null);
  const [summary, setSummary] = useState<CsvImportSummaryResponse | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadLists = useCallback(async () => {
    setLoadingLists(true);
    setListsError(null);
    try {
      const cat = await fetchOfficialCatalog();
      setCatalog(cat);
      try {
        const srcs = await fetchImportedSources();
        setSources(srcs);
      } catch (err) {
        setSources([]);
        setListsError(
          err instanceof Error
            ? err.message
            : "Could not load imported datasets from PostgreSQL.",
        );
      }
    } catch (err) {
      setListsError(
        err instanceof Error
          ? err.message
          : "Could not load dataset catalog from backend API.",
      );
    } finally {
      setLoadingLists(false);
    }
  }, []);

  useEffect(() => {
    void loadLists();
  }, [loadLists]);

  async function handlePreview() {
    setUploadError(null);
    setSummary(null);
    if (!file) {
      setUploadError("Please select a CSV file before validating.");
      return;
    }
    setPreviewing(true);
    try {
      const res = await previewCsvDataset(file, granularity);
      setPreview(res);
    } catch (err) {
      setPreview(null);
      setUploadError(
        err instanceof Error ? err.message : "Failed to validate CSV file.",
      );
    } finally {
      setPreviewing(false);
    }
  }

  async function handleCommit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError(null);
    setSummary(null);

    if (!file) {
      setUploadError("Please select a CSV file.");
      return;
    }
    if (!name.trim() || !sourceAgency.trim() || !regionScope.trim()) {
      setUploadError(
        "Please provide Source Name, Agency, and Geographic Coverage before importing.",
      );
      return;
    }

    setImporting(true);
    try {
      const res = await commitCsvDataset({
        file,
        name: name.trim(),
        originalTitle: originalTitle.trim(),
        sourceAgency: sourceAgency.trim(),
        sourceUrl: sourceUrl.trim(),
        regionScope: regionScope.trim(),
        dataGranularity: granularity,
        publicationYear,
        dataLimitations: limitations.trim(),
        isVerified,
      });
      setSummary(res);
      setPreview(null);
      void loadLists();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to import dataset.",
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(datasetId: string) {
    setDeletingId(datasetId);
    setListsError(null);
    try {
      await deleteDatasetSource(datasetId);
      await loadLists();
    } catch (err) {
      setListsError(
        err instanceof Error ? err.message : "Failed to remove dataset.",
      );
    } finally {
      setDeletingId(null);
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
        eyebrow="Dataset Governance"
        title="Data Management"
        description="Validate, preview, and permanently import authentic road accident CSV datasets into PostgreSQL with full source provenance."
        actions={
          <Button
            size="sm"
            variant="secondary"
            disabled={loadingLists}
            onClick={() => void loadLists()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingLists ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />

      {/* Upload & Validation Panel */}
      <Panel>
        <PanelHeader
          title="Import CSV Dataset"
          subtitle="Required columns: year, country, state, severity. Optional: district, category, fatalities, injuries, record_count, latitude, longitude, occurred_at, contributing factors."
        />
        <PanelBody>
          <form onSubmit={handleCommit} className="space-y-5">
            {uploadError ? (
              <Alert tone="error" title="Upload / validation error">
                {uploadError}
              </Alert>
            ) : null}

            {summary ? (
              <Alert tone="success" title="Import completed">
                <div className="space-y-1 text-xs">
                  <p className="font-medium text-navy-900">{summary.message}</p>
                  <p>
                    Dataset: <strong>{summary.dataset_name}</strong> ({summary.data_granularity}) &middot;{" "}
                    Imported: <strong>{summary.rows_imported}</strong> / {summary.rows_total} &middot;{" "}
                    Skipped invalid: {summary.rows_skipped_invalid} &middot;{" "}
                    Skipped duplicates: {summary.rows_skipped_duplicate}
                  </p>
                  <p>
                    Exact coordinates: {summary.exact_coordinate_rows} &middot;{" "}
                    District/state aggregates: {summary.district_or_state_rows}
                  </p>
                </div>
              </Alert>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="dm-file" className="mb-1 block text-xs font-medium text-navy-700">
                  CSV file
                </label>
                <input
                  id="dm-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setPreview(null);
                    setSummary(null);
                    setUploadError(null);
                  }}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-xs text-navy-900 file:mr-3 file:border-0 file:bg-accent-soft file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-accent"
                />
              </div>

              <div>
                <label htmlFor="dm-granularity" className="mb-1 block text-xs font-medium text-navy-700">
                  Data granularity
                </label>
                <select
                  id="dm-granularity"
                  value={granularity}
                  onChange={(e) => {
                    setGranularity(e.target.value as DataGranularity);
                    setPreview(null);
                  }}
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  <option value="incident">Incident-level records</option>
                  <option value="district">District-level aggregates</option>
                  <option value="state">State-level aggregates</option>
                </select>
              </div>

              <div>
                <label htmlFor="dm-year" className="mb-1 block text-xs font-medium text-navy-700">
                  Publication year
                </label>
                <input
                  id="dm-year"
                  type="number"
                  min={1950}
                  max={2100}
                  value={publicationYear}
                  onChange={(e) => setPublicationYear(e.target.value)}
                  placeholder="e.g. 2023"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <label htmlFor="dm-name" className="mb-1 block text-xs font-medium text-navy-700">
                  Source name *
                </label>
                <input
                  id="dm-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. MoRTH Tamil Nadu Extract"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <label htmlFor="dm-agency" className="mb-1 block text-xs font-medium text-navy-700">
                  Publishing agency *
                </label>
                <input
                  id="dm-agency"
                  type="text"
                  required
                  value={sourceAgency}
                  onChange={(e) => setSourceAgency(e.target.value)}
                  placeholder="e.g. MoRTH / NCRB"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <label htmlFor="dm-region" className="mb-1 block text-xs font-medium text-navy-700">
                  Geographic coverage *
                </label>
                <input
                  id="dm-region"
                  type="text"
                  required
                  value={regionScope}
                  onChange={(e) => setRegionScope(e.target.value)}
                  placeholder="e.g. Tamil Nadu, India"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <label htmlFor="dm-title" className="mb-1 block text-xs font-medium text-navy-700">
                  Original dataset title
                </label>
                <input
                  id="dm-title"
                  type="text"
                  value={originalTitle}
                  onChange={(e) => setOriginalTitle(e.target.value)}
                  placeholder="Original publication title"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="dm-url" className="mb-1 block text-xs font-medium text-navy-700">
                  Source URL
                </label>
                <input
                  id="dm-url"
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://data.gov.in/..."
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="dm-limitations" className="mb-1 block text-xs font-medium text-navy-700">
                  Data limitations
                </label>
                <input
                  id="dm-limitations"
                  type="text"
                  value={limitations}
                  onChange={(e) => setLimitations(e.target.value)}
                  placeholder="e.g. District-level annual totals only; no exact coordinates."
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-surface-line pt-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-navy-700">
                <input
                  type="checkbox"
                  checked={isVerified}
                  onChange={(e) => setIsVerified(e.target.checked)}
                  className="h-4 w-4 border-surface-line text-accent focus:ring-accent"
                />
                <span>Mark dataset as verified official/source-attributed data</span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  disabled={!file || previewing || importing}
                  onClick={() => void handlePreview()}
                >
                  {previewing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Validating...
                    </>
                  ) : (
                    "Validate & Preview"
                  )}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={!preview?.ready_to_import || importing}
                >
                  {importing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Import into PostgreSQL
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>

          {/* Preview & Validation Report */}
          {preview ? (
            <div className="mt-6 space-y-4 border-t border-surface-line pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-navy-900">
                  Validation Preview — {preview.filename}
                </h3>
                <Badge tone={preview.ready_to_import ? "ok" : "high"}>
                  {preview.ready_to_import ? "Ready to import" : "Fix errors before importing"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
                {[
                  { label: "Total rows", value: preview.total_rows },
                  { label: "Valid rows", value: preview.valid_row_count },
                  { label: "Invalid rows", value: preview.invalid_row_count },
                  { label: "Duplicates", value: preview.duplicate_row_count },
                  { label: "Geo warnings", value: preview.geographic_warnings },
                ].map((stat) => (
                  <div key={stat.label} className="border border-surface-line bg-surface-canvas px-3 py-2">
                    <p className="text-navy-500">{stat.label}</p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-navy-900">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {preview.errors.length > 0 ? (
                <Alert tone="error" title={`Validation errors (${preview.errors.length})`}>
                  <ul className="max-h-36 list-disc space-y-0.5 overflow-y-auto pl-4 text-xs">
                    {preview.errors.map((err, i) => (
                      <li key={`${err.row}-${err.column}-${i}`}>
                        Row {err.row} ({err.column}): {err.message}
                      </li>
                    ))}
                  </ul>
                </Alert>
              ) : null}

              {preview.warnings.length > 0 ? (
                <Alert tone="warning" title={`Geographic warnings (${preview.warnings.length})`}>
                  <ul className="max-h-28 list-disc space-y-0.5 overflow-y-auto pl-4 text-xs">
                    {preview.warnings.map((w, i) => (
                      <li key={`${w.row}-${w.column}-${i}`}>
                        Row {w.row} ({w.column}): {w.message}
                      </li>
                    ))}
                  </ul>
                </Alert>
              ) : null}

              {preview.preview_rows.length > 0 ? (
                <div className="overflow-x-auto border border-surface-line">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-surface-line bg-surface-canvas text-navy-600">
                      <tr>
                        <th className="px-3 py-2">Year</th>
                        <th className="px-3 py-2">State</th>
                        <th className="px-3 py-2">District</th>
                        <th className="px-3 py-2">Severity</th>
                        <th className="px-3 py-2 text-right">Records</th>
                        <th className="px-3 py-2 text-right">Fatalities</th>
                        <th className="px-3 py-2 text-right">Injuries</th>
                        <th className="px-3 py-2">Precision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-line">
                      {preview.preview_rows.map((r, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-mono">{String(r.year ?? "")}</td>
                          <td className="px-3 py-2">{String(r.state ?? "")}</td>
                          <td className="px-3 py-2">{String(r.district ?? "—")}</td>
                          <td className="px-3 py-2 capitalize">{String(r.severity ?? "")}</td>
                          <td className="px-3 py-2 text-right font-mono">{String(r.record_count ?? 1)}</td>
                          <td className="px-3 py-2 text-right font-mono">{String(r.fatalities ?? 0)}</td>
                          <td className="px-3 py-2 text-right font-mono">{String(r.injuries ?? 0)}</td>
                          <td className="px-3 py-2 font-mono">{String(r.geometry_precision ?? "")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      {/* Imported Datasets */}
      <Panel>
        <PanelHeader
          title="Imported Datasets (PostgreSQL)"
          subtitle="Permanently stored records with provenance metadata."
        />
        {listsError ? (
          <PanelBody>
            <Alert tone="warning" title="Database status">
              {listsError}
            </Alert>
          </PanelBody>
        ) : loadingLists ? (
          <PanelBody>
            <DataState variant="loading" title="Loading datasets" description="Checking PostgreSQL for imported datasets." />
          </PanelBody>
        ) : sources.length === 0 ? (
          <PanelBody>
            <DataState
              variant="empty"
              title="No datasets imported yet"
              description="Upload and validate a source-attributed CSV above to store verified records permanently in PostgreSQL."
            />
          </PanelBody>
        ) : (
          <div className="divide-y divide-surface-line">
            {sources.map((src) => (
              <div key={src.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-navy-900">{src.name}</p>
                    <Badge tone={src.is_verified ? "ok" : "neutral"}>
                      {src.is_verified ? "Verified" : "Unverified"}
                    </Badge>
                    <Badge tone="blue">{src.data_granularity}</Badge>
                    <Badge
                      tone={
                        src.storage_table === "state_annual_statistics"
                          ? "blue"
                          : src.storage_table === "official_blackspots"
                            ? "moderate"
                            : src.storage_table === "state_annual_casualties"
                              ? "high"
                              : src.storage_table ===
                                  "state_annual_road_category_stats"
                                ? "blue"
                                : src.storage_table ===
                                    "state_urban_rural_statistics"
                                  ? "ok"
                                  : src.storage_table === "both"
                                    ? "ok"
                                    : "neutral"
                      }
                    >
                      {src.storage_table}
                    </Badge>
                  </div>
                  <p className="text-xs text-navy-600">
                    {src.source_agency} &middot; {src.region_scope}
                    {src.publication_year &&
                    !src.name.includes(String(src.publication_year))
                      ? ` (${src.publication_year})`
                      : ""}
                    {" "}&middot;{" "}
                    {src.source_url ? (
                      <a
                        href={src.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                      >
                        Source URL
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-navy-500">
                        Source URL not recorded
                      </span>
                    )}
                  </p>
                  {src.storage_table === "official_blackspots" ? (
                    <p className="font-mono text-[11px] text-navy-600">
                      {src.official_blackspot_rows.toLocaleString("en-IN")}{" "}
                      official blackspot reference rows (2016–2018 &middot; no
                      GPS coordinates) &middot;{" "}
                      {src.record_rows.toLocaleString("en-IN")} incident-level
                      records
                    </p>
                  ) : src.storage_table === "state_annual_statistics" ? (
                    <p className="font-mono text-[11px] text-navy-600">
                      {src.state_stat_rows.toLocaleString("en-IN")} state
                      aggregate rows (
                      {src.state_ut_stat_rows.toLocaleString("en-IN")} State/UT
                      &middot;{" "}
                      {src.national_total_stat_rows.toLocaleString("en-IN")}{" "}
                      national Total) &middot;{" "}
                      {src.record_rows.toLocaleString("en-IN")} incident-level
                      records
                    </p>
                  ) : src.storage_table === "state_annual_casualties" ? (
                    <p className="font-mono text-[11px] text-navy-600">
                      {src.casualty_stat_rows.toLocaleString("en-IN")} State/UT
                      annual casualty rows (2021–2024 &middot; independent
                      source ownership &middot; no GPS coordinates)
                    </p>
                  ) : src.storage_table ===
                    "state_annual_road_category_stats" ? (
                    <p className="font-mono text-[11px] text-navy-600">
                      {src.road_category_stat_rows.toLocaleString("en-IN")}{" "}
                      State/UT road-category rows (2021–2024 &middot; no GPS
                      coordinates)
                    </p>
                  ) : src.storage_table === "state_urban_rural_statistics" ? (
                    <p className="font-mono text-[11px] text-navy-600">
                      {src.urban_rural_stat_rows.toLocaleString("en-IN")}{" "}
                      State/UT urban/rural/total rows (2024 &middot; no GPS
                      coordinates)
                    </p>
                  ) : src.storage_table === "both" ? (
                    <div className="space-y-0.5 font-mono text-[11px] text-navy-600">
                      {src.record_rows > 0 ? (
                        <p>
                          Incident-level / accident_records:{" "}
                          {src.record_rows.toLocaleString("en-IN")} rows &middot;{" "}
                          {src.total_accidents.toLocaleString("en-IN")} accidents
                        </p>
                      ) : null}
                      {src.state_stat_rows > 0 ? (
                        <p>
                          State aggregates / state_annual_statistics:{" "}
                          {src.state_stat_rows.toLocaleString("en-IN")} rows (
                          {src.state_ut_stat_rows.toLocaleString("en-IN")}{" "}
                          State/UT &middot;{" "}
                          {src.national_total_stat_rows.toLocaleString("en-IN")}{" "}
                          national Total)
                        </p>
                      ) : null}
                      {src.official_blackspot_rows > 0 ? (
                        <p>
                          Blackspot references / official_blackspots:{" "}
                          {src.official_blackspot_rows.toLocaleString("en-IN")}{" "}
                          rows
                        </p>
                      ) : null}
                      {src.casualty_stat_rows > 0 ? (
                        <p>
                          Casualty stats / state_annual_casualties:{" "}
                          {src.casualty_stat_rows.toLocaleString("en-IN")} rows
                        </p>
                      ) : null}
                      {src.road_category_stat_rows > 0 ? (
                        <p>
                          Road category stats /
                          state_annual_road_category_stats:{" "}
                          {src.road_category_stat_rows.toLocaleString("en-IN")}{" "}
                          rows
                        </p>
                      ) : null}
                      {src.urban_rural_stat_rows > 0 ? (
                        <p>
                          Urban/rural stats / state_urban_rural_statistics:{" "}
                          {src.urban_rural_stat_rows.toLocaleString("en-IN")}{" "}
                          rows
                        </p>
                      ) : null}
                    </div>
                  ) : src.storage_table === "accident_records" ? (
                    <p className="font-mono text-[11px] text-navy-500">
                      {src.record_rows.toLocaleString("en-IN")} rows &middot;{" "}
                      {src.total_accidents.toLocaleString("en-IN")} accidents
                    </p>
                  ) : (
                    <p className="font-mono text-[11px] text-navy-500">
                      0 records stored across incident, aggregate, and reference
                      tables
                    </p>
                  )}
                  {src.source_filename ||
                  src.sha256_checksum ||
                  src.source_resource_id ? (
                    <p className="font-mono text-[11px] text-navy-500">
                      {src.source_filename ? (
                        <span>File: {src.source_filename}</span>
                      ) : null}
                      {src.source_filename && src.sha256_checksum
                        ? " · "
                        : null}
                      {src.sha256_checksum ? (
                        <span title={src.sha256_checksum}>
                          SHA-256: {src.sha256_checksum.slice(0, 12)}&hellip;
                        </span>
                      ) : null}
                      {(src.source_filename || src.sha256_checksum) &&
                      src.source_resource_id
                        ? " · "
                        : null}
                      {src.source_resource_id ? (
                        <span>OGD ID: {src.source_resource_id}</span>
                      ) : null}
                    </p>
                  ) : null}
                  {src.notes ? (
                    <p className="max-w-3xl text-[11px] leading-relaxed text-navy-500">
                      {src.notes}
                    </p>
                  ) : null}
                </div>
                {(() => {
                  const isProtectedCompanion =
                    src.casualty_stat_rows > 0 ||
                    src.road_category_stat_rows > 0 ||
                    src.urban_rural_stat_rows > 0;
                  if (isProtectedCompanion) {
                    return (
                      <div className="flex flex-col items-end gap-1 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled
                          title="Cannot remove: referenced by companion statistics tables protected by ON DELETE RESTRICT."
                        >
                          <Lock className="h-3.5 w-3.5 text-navy-500" />
                          Protected
                        </Button>
                        <p className="max-w-[210px] text-[10px] leading-snug text-navy-500">
                          Locked by database constraint (ON DELETE RESTRICT)
                          while companion records reference this source.
                        </p>
                      </div>
                    );
                  }
                  return (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={deletingId === src.id}
                      onClick={() => void handleDelete(src.id)}
                    >
                      {deletingId === src.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5 text-severity-high" />
                      )}
                      Remove
                    </Button>
                  );
                })()}
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Official Government Source Catalog */}
      <Panel>
        <PanelHeader
          title="Official Government Data Source Catalog"
          subtitle="Verified public references documenting granularity and known data limitations before importing."
        />
        <div className="divide-y divide-surface-line">
          {catalog.map((entry) => (
            <div key={entry.key} className="space-y-2 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-navy-900">
                    {entry.source_name} — {entry.original_title}
                  </p>
                  <p className="text-xs text-navy-600">{entry.source_agency}</p>
                </div>
                <a
                  href={entry.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  Official portal
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <Badge tone="neutral">{entry.geographic_coverage}</Badge>
                <Badge tone="blue">{entry.data_granularity}</Badge>
                <span className="inline-flex items-center gap-1 text-navy-500">
                  <CheckCircle2 className="h-3 w-3 text-accent" />
                  {entry.publication_year}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-navy-700">
                <strong>Limitations:</strong> {entry.data_limitations}
              </p>
            </div>
          ))}
        </div>
      </Panel>
    </motion.div>
  );
}
