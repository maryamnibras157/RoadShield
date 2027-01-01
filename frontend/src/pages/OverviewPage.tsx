import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { GeographicOverview } from "../components/overview/GeographicOverview";
import { InsightsSection } from "../components/overview/InsightsSection";
import { KeyIndicators } from "../components/overview/KeyIndicators";
import { OverviewFilters } from "../components/overview/OverviewFilters";
import { QuickActions } from "../components/overview/QuickActions";
import { TrendCharts } from "../components/overview/TrendCharts";
import { StateAnnualStatisticsSection } from "../components/statistics/StateAnnualStatisticsSection";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { env } from "../config/env";
import { fetchOverviewData, fetchOverviewFilters } from "../services/overview";
import type {
  OverviewFilterOptionsResponse,
  OverviewFilterState,
  OverviewResponse,
} from "../types/api";

const INITIAL_FILTERS: OverviewFilterState = {
  country: "",
  state: "",
  district: "",
  year: "",
  severity: "",
};

const EMPTY_SUMMARY = {
  total_accidents: null,
  total_fatalities: null,
  total_injuries: null,
  total_hotspots: null,
};

export function OverviewPage() {
  const [filters, setFilters] = useState<OverviewFilterState>(INITIAL_FILTERS);
  const [filterOptions, setFilterOptions] =
    useState<OverviewFilterOptionsResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (activeFilters: OverviewFilterState) => {
    setLoading(true);
    setError(null);
    try {
      const [optionsRes, dataRes] = await Promise.all([
        fetchOverviewFilters({
          country: activeFilters.country,
          state: activeFilters.state,
          district: activeFilters.district,
        }),
        fetchOverviewData(activeFilters),
      ]);
      setFilterOptions(optionsRes);
      setOverview(dataRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load overview data from the backend API.",
      );
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(filters);
  }, [filters, loadDashboard]);

  const mapRegion =
    filters.state.toLowerCase().includes("tamil nadu") ||
    env.defaultRegion === "tamil_nadu"
      ? "tamil_nadu"
      : "india";

  const dataAvailable = Boolean(overview?.data_available);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-8"
    >
      {/* Section 1: Page Header & Filters */}
      <section aria-label="Overview header and filters" className="space-y-4">
        <PageHeader
          eyebrow="Dashboard"
          title="Road Safety Overview"
          description="Understand accident patterns, geographic distribution and road safety conditions."
          actions={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadDashboard(filters)}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          }
        />

        <OverviewFilters
          filters={filters}
          options={filterOptions}
          loading={loading}
          onChange={setFilters}
          onReset={() => setFilters(INITIAL_FILTERS)}
        />

        {error ? (
          <Alert tone="warning" title="Overview data could not be loaded">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <Button
                size="sm"
                onClick={() => void loadDashboard(filters)}
              >
                Retry
              </Button>
            </div>
          </Alert>
        ) : !loading && !dataAvailable ? (
          <Alert tone="info" title="No verified data available for the selected filters.">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p>
                Incident-level figures, charts, map points, and insights will
                appear once authentic road accident records are loaded into{" "}
                <span className="font-mono text-xs">accident_records</span>.
                Verified MoRTH State &amp; UT annual statistics (2021–2024) are
                available separately below.
              </p>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("state-annual-statistics")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="shrink-0 text-left text-xs font-medium text-accent underline-offset-2 hover:underline sm:text-right"
              >
                View State &amp; UT Annual Statistics
              </button>
            </div>
          </Alert>
        ) : null}
      </section>

      {/* Section 2: Key Statistics */}
      <KeyIndicators
        summary={overview?.summary ?? EMPTY_SUMMARY}
        dataAvailable={dataAvailable}
        loading={loading}
      />

      {/* Section 3: Accident Trends */}
      <TrendCharts
        accidentsOverTime={overview?.accidents_over_time ?? []}
        fatalitiesOverTime={overview?.fatalities_over_time ?? []}
        severityDistribution={overview?.severity_distribution ?? []}
        categoryDistribution={overview?.category_distribution ?? []}
      />

      {/* Section 4: Geographic Overview */}
      <GeographicOverview
        points={overview?.map_points ?? []}
        region={mapRegion}
      />

      {/* Section 5: Road Safety Insights */}
      <InsightsSection insights={overview?.insights ?? []} />

      {/* Source attribution (only shown when verified datasets are active) */}
      {overview && overview.sources.length > 0 ? (
        <section
          aria-label="Verified data sources"
          className="border-t border-surface-line pt-4 text-xs text-navy-500"
        >
          <span className="font-medium text-navy-700">Verified sources: </span>
          {overview.sources
            .map((source) =>
              source.publication_year
                ? `${source.name} (${source.source_agency}, ${source.publication_year})`
                : `${source.name} (${source.source_agency})`,
            )
            .join("; ")}
        </section>
      ) : null}

      {/* Section 6: Quick Actions */}
      <QuickActions />

      {/* Section 7: Verified State & UT Annual Statistics (separate aggregate source) */}
      <div id="state-annual-statistics" className="scroll-mt-6">
        <StateAnnualStatisticsSection />
      </div>
    </motion.div>
  );
}
