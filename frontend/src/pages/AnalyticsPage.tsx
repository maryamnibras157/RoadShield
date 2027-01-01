import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, RefreshCw, RotateCcw } from "lucide-react";
import { CompareTab } from "../components/analysis/CompareTab";
import { FactorsTab } from "../components/analysis/FactorsTab";
import { GeographyTab } from "../components/analysis/GeographyTab";
import { SeverityTab } from "../components/analysis/SeverityTab";
import { TemporalTab } from "../components/analysis/TemporalTab";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { DataState } from "../components/ui/DataState";
import { PageHeader } from "../components/ui/PageHeader";
import { cn } from "../lib/cn";
import {
  fetchAnalysisData,
  fetchAnalysisFilters,
} from "../services/analysis";
import type {
  AnalysisFilterState,
  AnalysisFiltersResponse,
  AnalysisResponse,
  DataLevel,
} from "../types/api";

const StateAdvancedAnalyticsSection = lazy(
  () =>
    import("../components/statistics/advanced/StateAdvancedAnalyticsSection"),
);

type AnalysisTabKey =
  | "temporal"
  | "severity"
  | "factors"
  | "geography"
  | "compare";

const TABS: Array<{ key: AnalysisTabKey; label: string }> = [
  { key: "temporal", label: "Temporal Analysis" },
  { key: "severity", label: "Severity Analysis" },
  { key: "factors", label: "Contributing Factors" },
  { key: "geography", label: "Geographic Analysis" },
  { key: "compare", label: "Comparative Analysis" },
];

const DATA_LEVELS: Array<{ key: DataLevel; label: string }> = [
  { key: "incident", label: "Incident-level records" },
  { key: "district", label: "District-level aggregates" },
  { key: "state", label: "State-level aggregates" },
];

const INITIAL_FILTERS: AnalysisFilterState = {
  dataLevel: "incident",
  country: "",
  state: "",
  district: "",
  year: "",
  severity: "",
  category: "",
};

export function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<AnalysisTabKey>("temporal");
  const [filters, setFilters] = useState<AnalysisFilterState>(INITIAL_FILTERS);
  const [filterOptions, setFilterOptions] =
    useState<AnalysisFiltersResponse | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalysis = useCallback(async (activeFilters: AnalysisFilterState) => {
    setLoading(true);
    setError(null);
    try {
      const [optionsRes, dataRes] = await Promise.all([
        fetchAnalysisFilters({
          dataLevel: activeFilters.dataLevel,
          country: activeFilters.country,
          state: activeFilters.state,
          district: activeFilters.district,
        }),
        fetchAnalysisData(activeFilters),
      ]);
      setFilterOptions(optionsRes);
      setAnalysis(dataRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load accident analysis from the backend API.",
      );
      setAnalysis(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalysis(filters);
  }, [filters, loadAnalysis]);

  function handleSwitchDataLevel(nextLevel: DataLevel) {
    setFilters({
      dataLevel: nextLevel,
      country: "",
      state: "",
      district: "",
      year: "",
      severity: "",
      category: "",
    });
  }

  const hasSubFilters = Boolean(
    filters.country ||
      filters.state ||
      filters.district ||
      filters.year ||
      filters.severity ||
      filters.category,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Historical Intelligence"
        title="Accident Analysis"
        description="Understand why accidents occur, how severity and contributing factors are distributed, and how patterns change over time."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                document
                  .getElementById("state-annual-analytics")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <ArrowDown className="h-3.5 w-3.5" />
              State &amp; UT Analytics
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={loading}
              onClick={() => void loadAnalysis(filters)}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Explicit Data-Level Selector (prevents mixing incompatible granularities) */}
      <section className="border border-surface-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-line px-5 py-3.5">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-accent">
              Accident-Table Granularity
            </p>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-navy-600">
              Counts below come exclusively from verified{" "}
              <span className="font-mono text-[11px]">accident_records</span>{" "}
              (showing imported accident totals by data level; database row
              counts appear on hover). Incident-level records, district
              aggregates, and state aggregates are kept strictly separate.
              Verified MoRTH State/UT annual statistics (2021–2024) are
              presented separately in{" "}
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("state-annual-analytics")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                State &amp; UT Annual Analytics
              </button>{" "}
              below.
            </p>
          </div>
          <div className="flex flex-wrap items-center border border-surface-line bg-surface-canvas p-0.5">
            {DATA_LEVELS.map((lvl) => {
              const meta = filterOptions?.available_levels.find(
                (item) => item.key === lvl.key,
              );
              const active = filters.dataLevel === lvl.key;
              return (
                <button
                  key={lvl.key}
                  type="button"
                  title={
                    meta
                      ? `${meta.record_rows.toLocaleString("en-IN")} database row(s) · ${meta.total_accidents.toLocaleString("en-IN")} imported accident total(s) in accident_records`
                      : undefined
                  }
                  onClick={() => handleSwitchDataLevel(lvl.key)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-accent text-white"
                      : "text-navy-700 hover:bg-surface-subtle hover:text-navy-900",
                  )}
                >
                  {lvl.label}
                  {meta ? ` (${meta.total_accidents.toLocaleString("en-IN")})` : ""}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scoped Filter Row */}
        <div className="flex flex-wrap items-end gap-3 px-5 py-4">
          {[
            {
              id: "an-country",
              label: "Country",
              value: filters.country,
              options: filterOptions?.countries ?? [],
              onChange: (country: string) =>
                setFilters({
                  ...filters,
                  country,
                  state: "",
                  district: "",
                  year: "",
                  severity: "",
                  category: "",
                }),
            },
            {
              id: "an-state",
              label: "State",
              value: filters.state,
              options: filterOptions?.states ?? [],
              onChange: (state: string) =>
                setFilters({
                  ...filters,
                  state,
                  district: "",
                  year: "",
                  severity: "",
                  category: "",
                }),
            },
            {
              id: "an-district",
              label: "District",
              value: filters.district,
              options:
                filters.dataLevel === "state"
                  ? []
                  : filterOptions?.districts ?? [],
              onChange: (district: string) =>
                setFilters({
                  ...filters,
                  district,
                  year: "",
                  severity: "",
                  category: "",
                }),
            },
            {
              id: "an-year",
              label: "Year",
              value: filters.year,
              options: (filterOptions?.years ?? []).map(String),
              onChange: (year: string) => setFilters({ ...filters, year }),
            },
            {
              id: "an-severity",
              label: "Severity",
              value: filters.severity,
              options: filterOptions?.severities ?? [],
              onChange: (severity: string) =>
                setFilters({ ...filters, severity }),
            },
            {
              id: "an-category",
              label: "Category",
              value: filters.category,
              options: filterOptions?.categories ?? [],
              onChange: (category: string) =>
                setFilters({ ...filters, category }),
            },
          ].map((field) => {
            const empty = field.options.length === 0;
            return (
              <div key={field.id} className="min-w-[125px] flex-1">
                <label
                  htmlFor={field.id}
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  {field.label}
                </label>
                <select
                  id={field.id}
                  value={field.value}
                  disabled={loading || empty}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-xs text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-navy-500 sm:text-sm"
                >
                  <option value="">
                    {empty
                      ? "No verified incident data"
                      : `All ${field.label.toLowerCase()}s`}
                  </option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}

          <Button
            size="sm"
            variant="secondary"
            disabled={!hasSubFilters || loading}
            onClick={() => handleSwitchDataLevel(filters.dataLevel)}
            className="h-[38px]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </section>

      {/* Module Tabs */}
      <div
        role="tablist"
        aria-label="Accident analysis modules"
        className="flex flex-wrap gap-1 border-b border-surface-line"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "border-accent text-accent"
                  : "border-transparent text-navy-600 hover:border-surface-line hover:text-navy-900",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {error ? (
        <Alert tone="warning" title="Analysis data could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" onClick={() => void loadAnalysis(filters)}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : loading ? (
        <DataState
          variant="loading"
          title="Loading verified analysis"
          description="Fetching records strictly for the selected data level and filters."
        />
      ) : activeTab === "compare" ? (
        <CompareTab
          dataLevel={filters.dataLevel}
          filterOptions={filterOptions}
          country={filters.country}
          state={filters.state}
        />
      ) : !analysis || !analysis.data_available ? (
        <DataState
          variant="empty"
          title="No verified data available for this selection"
          description={
            analysis?.message ??
            "Switch data level or import verified road accident records into PostgreSQL / PostGIS."
          }
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                document
                  .getElementById("state-annual-analytics")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Jump to State &amp; UT Annual Analytics
            </Button>
          }
        />
      ) : activeTab === "temporal" ? (
        <TemporalTab temporal={analysis.temporal} />
      ) : activeTab === "severity" ? (
        <SeverityTab
          buckets={analysis.severity_buckets}
          rawItems={analysis.severity_raw}
        />
      ) : activeTab === "factors" ? (
        <FactorsTab
          groups={analysis.contributing_factors}
          unavailableFactors={analysis.unavailable_factors}
        />
      ) : (
        <GeographyTab
          geography={analysis.geography}
          dataLevel={analysis.data_level}
        />
      )}

      {/* Strictly separated verified MoRTH State/UT annual aggregate analytics */}
      <Suspense
        fallback={
          <DataState
            variant="loading"
            title="Loading State & UT Annual Analytics"
            description="Preparing official MoRTH aggregate analytics modules."
          />
        }
      >
        <StateAdvancedAnalyticsSection />
      </Suspense>
    </motion.div>
  );
}
