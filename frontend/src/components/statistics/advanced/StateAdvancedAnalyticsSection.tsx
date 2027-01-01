import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import {
  fetchRoadCategoryStats,
  fetchStateCasualties,
  fetchStatisticsStates,
  fetchStatisticsTrends,
  fetchStatisticsYears,
  fetchUrbanRuralStats,
  getMultiYearStatistics,
  getStatisticsGrowth,
  getStatisticsInsights,
} from "../../../services/statistics";
import type {
  AvailableYearsResponse,
  RoadCategoryStatsResponse,
  StateCasualtiesResponse,
  StateListResponse,
  StatisticsGrowthResponse,
  StatisticsInsightsResponse,
  StatisticsMultiYearResponse,
  StatisticsTrendsResponse,
  UrbanRuralStatsResponse,
} from "../../../types/api";
import { cn } from "../../../lib/cn";
import { Alert } from "../../ui/Alert";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { DataState } from "../../ui/DataState";
import { StateSourceNotice } from "../StateSourceNotice";
import { AnalyticalInsightsPanel } from "./AnalyticalInsightsPanel";
import { CasualtiesPanel } from "./CasualtiesPanel";
import { MultiYearTrendsPanel } from "./MultiYearTrendsPanel";
import { PopulationRatePanel } from "./PopulationRatePanel";
import { RoadCategoriesPanel } from "./RoadCategoriesPanel";
import { StateComparisonPanel } from "./StateComparisonPanel";
import { UrbanRuralPanel } from "./UrbanRuralPanel";
import { YoYGrowthPanel, type YearPair } from "./YoYGrowthPanel";

type AdvancedTabKey =
  | "comparison"
  | "growth"
  | "population"
  | "multiYear"
  | "insights"
  | "casualties"
  | "roadCategories"
  | "urbanRural";

const TABS: Array<{ key: AdvancedTabKey; label: string }> = [
  { key: "comparison", label: "Comparison" },
  { key: "growth", label: "Growth" },
  { key: "population", label: "Population Rates" },
  { key: "multiYear", label: "Multi-Year Trends" },
  { key: "insights", label: "Insights" },
  { key: "casualties", label: "Casualties" },
  { key: "roadCategories", label: "Road Categories" },
  { key: "urbanRural", label: "Urban & Rural" },
];

export function StateAdvancedAnalyticsSection() {
  const [activeTab, setActiveTab] = useState<AdvancedTabKey>("comparison");

  const [yearsData, setYearsData] = useState<AvailableYearsResponse | null>(
    null,
  );
  const [trendsData, setTrendsData] = useState<StatisticsTrendsResponse | null>(
    null,
  );
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedPair, setSelectedPair] = useState<YearPair | null>(null);

  // Per-tab response state
  const [statesData, setStatesData] = useState<StateListResponse | null>(null);
  const [statesLoading, setStatesLoading] = useState(false);
  const [statesError, setStatesError] = useState<string | null>(null);

  const [growthData, setGrowthData] = useState<StatisticsGrowthResponse | null>(
    null,
  );
  const [growthLoading, setGrowthLoading] = useState(false);
  const [growthError, setGrowthError] = useState<string | null>(null);

  const [multiYearData, setMultiYearData] =
    useState<StatisticsMultiYearResponse | null>(null);
  const [multiYearLoading, setMultiYearLoading] = useState(false);
  const [multiYearError, setMultiYearError] = useState<string | null>(null);

  const [insightsData, setInsightsData] =
    useState<StatisticsInsightsResponse | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const [casualtiesData, setCasualtiesData] =
    useState<StateCasualtiesResponse | null>(null);
  const [casualtiesLoading, setCasualtiesLoading] = useState(false);
  const [casualtiesError, setCasualtiesError] = useState<string | null>(null);

  const [roadCatData, setRoadCatData] =
    useState<RoadCategoryStatsResponse | null>(null);
  const [roadCatLoading, setRoadCatLoading] = useState(false);
  const [roadCatError, setRoadCatError] = useState<string | null>(null);

  const [urbanRuralData, setUrbanRuralData] =
    useState<UrbanRuralStatsResponse | null>(null);
  const [urbanRuralLoading, setUrbanRuralLoading] = useState(false);
  const [urbanRuralError, setUrbanRuralError] = useState<string | null>(null);

  // In-memory caches to prevent duplicate API calls on tab switches
  const statesCache = useRef<Map<number, StateListResponse>>(new Map());
  const growthCache = useRef<Map<string, StatisticsGrowthResponse>>(new Map());
  const multiYearCache = useRef<StatisticsMultiYearResponse | null>(null);
  const insightsCache = useRef<Map<number, StatisticsInsightsResponse>>(
    new Map(),
  );
  const casualtiesCache = useRef<StateCasualtiesResponse | null>(null);
  const roadCatCache = useRef<RoadCategoryStatsResponse | null>(null);
  const urbanRuralCache = useRef<UrbanRuralStatsResponse | null>(null);

  const availableYears = useMemo(
    () => (yearsData ? [...yearsData.years].sort((a, b) => b - a) : []),
    [yearsData],
  );

  const yearPairs: YearPair[] = useMemo(() => {
    if (!yearsData || yearsData.years.length < 2) return [];
    const asc = [...yearsData.years].sort((a, b) => a - b);
    const pairs: YearPair[] = [];
    for (let i = 0; i < asc.length - 1; i += 1) {
      pairs.push({
        fromYear: asc[i],
        toYear: asc[i + 1],
        label: `${asc[i]} → ${asc[i + 1]}`,
      });
    }
    if (asc.length > 2) {
      pairs.push({
        fromYear: asc[0],
        toYear: asc[asc.length - 1],
        label: `${asc[0]} → ${asc[asc.length - 1]} (Full span)`,
      });
    }
    return pairs;
  }, [yearsData]);

  const nationalPopRateByYear = useMemo(() => {
    const map = new Map<number, number | null>();
    trendsData?.items.forEach((pt) => {
      map.set(pt.year, pt.accidents_per_lakh_population);
    });
    return map;
  }, [trendsData]);

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const [yrRes, trRes] = await Promise.all([
        fetchStatisticsYears(),
        fetchStatisticsTrends(),
      ]);
      setYearsData(yrRes);
      setTrendsData(trRes);
      const latest = yrRes.latest_year;
      if (latest !== null) {
        setSelectedYear((prev) =>
          prev !== null && yrRes.years.includes(prev) ? prev : latest,
        );
      }
      const asc = [...yrRes.years].sort((a, b) => a - b);
      if (asc.length >= 2) {
        setSelectedPair((prev) =>
          prev &&
          asc.includes(prev.fromYear) &&
          asc.includes(prev.toYear) &&
          prev.fromYear < prev.toYear
            ? prev
            : {
                fromYear: asc[asc.length - 2],
                toYear: asc[asc.length - 1],
                label: `${asc[asc.length - 2]} → ${asc[asc.length - 1]}`,
              },
        );
      }
    } catch (err) {
      setMetaError(
        err instanceof Error
          ? err.message
          : "Unable to load verified MoRTH reporting years.",
      );
      setYearsData(null);
      setTrendsData(null);
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const loadStatesForYear = useCallback(
    async (year: number, force = false) => {
      if (!force && statesCache.current.has(year)) {
        setStatesData(statesCache.current.get(year) ?? null);
        setStatesError(null);
        return;
      }
      setStatesLoading(true);
      setStatesError(null);
      try {
        const res = await fetchStatisticsStates({
          year,
          sortBy: "total_accidents",
          order: "desc",
          limit: 50,
          offset: 0,
        });
        statesCache.current.set(year, res);
        setStatesData(res);
      } catch (err) {
        setStatesError(
          err instanceof Error
            ? err.message
            : `Unable to load State/UT records for ${year}.`,
        );
      } finally {
        setStatesLoading(false);
      }
    },
    [],
  );

  const loadGrowthForPair = useCallback(
    async (pair: YearPair, force = false) => {
      const key = `${pair.fromYear}-${pair.toYear}`;
      if (!force && growthCache.current.has(key)) {
        setGrowthData(growthCache.current.get(key) ?? null);
        setGrowthError(null);
        return;
      }
      setGrowthLoading(true);
      setGrowthError(null);
      try {
        const res = await getStatisticsGrowth({
          fromYear: pair.fromYear,
          toYear: pair.toYear,
        });
        growthCache.current.set(key, res);
        setGrowthData(res);
      } catch (err) {
        setGrowthError(
          err instanceof Error
            ? err.message
            : `Unable to load growth data for ${pair.label}.`,
        );
      } finally {
        setGrowthLoading(false);
      }
    },
    [],
  );

  const loadMultiYear = useCallback(async (force = false) => {
    if (!force && multiYearCache.current) {
      setMultiYearData(multiYearCache.current);
      setMultiYearError(null);
      return;
    }
    setMultiYearLoading(true);
    setMultiYearError(null);
    try {
      const res = await getMultiYearStatistics();
      multiYearCache.current = res;
      setMultiYearData(res);
    } catch (err) {
      setMultiYearError(
        err instanceof Error
          ? err.message
          : "Unable to load multi-year State/UT trends.",
      );
    } finally {
      setMultiYearLoading(false);
    }
  }, []);

  const loadInsightsForYear = useCallback(
    async (year: number, force = false) => {
      if (!force && insightsCache.current.has(year)) {
        setInsightsData(insightsCache.current.get(year) ?? null);
        setInsightsError(null);
        return;
      }
      setInsightsLoading(true);
      setInsightsError(null);
      try {
        const res = await getStatisticsInsights(year);
        insightsCache.current.set(year, res);
        setInsightsData(res);
      } catch (err) {
        setInsightsError(
          err instanceof Error
            ? err.message
            : `Unable to load analytical insights for ${year}.`,
        );
      } finally {
        setInsightsLoading(false);
      }
    },
    [],
  );

  const loadCasualties = useCallback(async (force = false) => {
    if (!force && casualtiesCache.current) {
      setCasualtiesData(casualtiesCache.current);
      setCasualtiesError(null);
      return;
    }
    setCasualtiesLoading(true);
    setCasualtiesError(null);
    try {
      const res = await fetchStateCasualties({
        includeNationalTotal: true,
        limit: 500,
        offset: 0,
      });
      casualtiesCache.current = res;
      setCasualtiesData(res);
    } catch (err) {
      setCasualtiesError(
        err instanceof Error
          ? err.message
          : "Unable to load State/UT casualty statistics.",
      );
    } finally {
      setCasualtiesLoading(false);
    }
  }, []);

  const loadRoadCategories = useCallback(async (force = false) => {
    if (!force && roadCatCache.current) {
      setRoadCatData(roadCatCache.current);
      setRoadCatError(null);
      return;
    }
    setRoadCatLoading(true);
    setRoadCatError(null);
    try {
      const res = await fetchRoadCategoryStats({
        includeNationalTotal: true,
        limit: 1000,
        offset: 0,
      });
      roadCatCache.current = res;
      setRoadCatData(res);
    } catch (err) {
      setRoadCatError(
        err instanceof Error
          ? err.message
          : "Unable to load road-category statistics.",
      );
    } finally {
      setRoadCatLoading(false);
    }
  }, []);

  const loadUrbanRural = useCallback(async (force = false) => {
    if (!force && urbanRuralCache.current) {
      setUrbanRuralData(urbanRuralCache.current);
      setUrbanRuralError(null);
      return;
    }
    setUrbanRuralLoading(true);
    setUrbanRuralError(null);
    try {
      const res = await fetchUrbanRuralStats({
        includeNationalTotal: true,
        limit: 500,
        offset: 0,
      });
      urbanRuralCache.current = res;
      setUrbanRuralData(res);
    } catch (err) {
      setUrbanRuralError(
        err instanceof Error
          ? err.message
          : "Unable to load urban/rural statistics.",
      );
    } finally {
      setUrbanRuralLoading(false);
    }
  }, []);

  // Lazy fetch strictly for the active tab (never fetches hidden tabs eagerly)
  useEffect(() => {
    if (metaLoading || metaError) return;
    if (
      (activeTab === "comparison" || activeTab === "population") &&
      selectedYear !== null
    ) {
      void loadStatesForYear(selectedYear);
    } else if (activeTab === "growth" && selectedPair) {
      void loadGrowthForPair(selectedPair);
    } else if (activeTab === "multiYear") {
      void loadMultiYear();
    } else if (activeTab === "insights" && selectedYear !== null) {
      void loadInsightsForYear(selectedYear);
    } else if (activeTab === "casualties") {
      void loadCasualties();
    } else if (activeTab === "roadCategories") {
      void loadRoadCategories();
    } else if (activeTab === "urbanRural") {
      void loadUrbanRural();
    }
  }, [
    activeTab,
    metaLoading,
    metaError,
    selectedYear,
    selectedPair,
    loadStatesForYear,
    loadGrowthForPair,
    loadMultiYear,
    loadInsightsForYear,
    loadCasualties,
    loadRoadCategories,
    loadUrbanRural,
  ]);

  const handleRefreshActive = () => {
    if (metaError || !yearsData) {
      void loadMeta();
      return;
    }
    if (
      (activeTab === "comparison" || activeTab === "population") &&
      selectedYear !== null
    ) {
      void loadStatesForYear(selectedYear, true);
    } else if (activeTab === "growth" && selectedPair) {
      void loadGrowthForPair(selectedPair, true);
    } else if (activeTab === "multiYear") {
      void loadMultiYear(true);
    } else if (activeTab === "insights" && selectedYear !== null) {
      void loadInsightsForYear(selectedYear, true);
    } else if (activeTab === "casualties") {
      void loadCasualties(true);
    } else if (activeTab === "roadCategories") {
      void loadRoadCategories(true);
    } else if (activeTab === "urbanRural") {
      void loadUrbanRural(true);
    }
  };

  const anyLoading =
    metaLoading ||
    statesLoading ||
    growthLoading ||
    multiYearLoading ||
    insightsLoading ||
    casualtiesLoading ||
    roadCatLoading ||
    urbanRuralLoading;

  const spanSubtitle =
    yearsData?.earliest_year && yearsData?.latest_year
      ? `Official MoRTH aggregate statistics · ${yearsData.earliest_year}–${yearsData.latest_year}`
      : "Official MoRTH aggregate statistics";

  const activeSource =
    yearsData?.source ??
    trendsData?.source ??
    statesData?.source ??
    growthData?.source ??
    multiYearData?.source ??
    insightsData?.source ??
    null;

  return (
    <section
      id="state-annual-analytics"
      aria-labelledby="state-annual-analytics-heading"
      className="space-y-6 border-t border-surface-line pt-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
              MoRTH Verified Aggregate Source
            </p>
            <Badge tone="blue">State / UT Aggregates</Badge>
          </div>
          <h2
            id="state-annual-analytics-heading"
            className="text-xl font-semibold tracking-tight text-navy-900"
          >
            State &amp; UT Annual Analytics
          </h2>
          <p className="text-sm text-navy-600">
            {spanSubtitle}. Displayed strictly separately from incident-level
            accident records above; fatalities, injuries, districts, and GPS
            coordinates are not included in this dataset.
          </p>
        </div>

        <Button
          size="sm"
          variant="secondary"
          disabled={anyLoading}
          onClick={handleRefreshActive}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${anyLoading ? "animate-spin" : ""}`}
          />
          Refresh Tab
        </Button>
      </div>

      {metaLoading && !yearsData ? (
        <div className="flex items-center gap-2 border border-surface-line bg-surface px-4 py-6 text-sm text-navy-600">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span>Loading verified State/UT analytics metadata...</span>
        </div>
      ) : metaError ? (
        <Alert tone="warning" title="State & UT annual analytics unavailable">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{metaError}</span>
            <Button size="sm" onClick={() => void loadMeta()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : availableYears.length === 0 || selectedYear === null ? (
        <DataState
          variant="empty"
          title="No verified State/UT analytics available"
          description="Annual State/UT analytics appear once a verified aggregate dataset is imported into PostgreSQL."
        />
      ) : (
        <>
          <div
            role="tablist"
            aria-label="Advanced State and UT analytics modules"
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

          {activeTab === "comparison" ? (
            <StateComparisonPanel
              availableYears={availableYears}
              selectedYear={selectedYear}
              onYearChange={setSelectedYear}
              statesData={statesData}
              loading={statesLoading}
              error={statesError}
              onRetry={() => void loadStatesForYear(selectedYear, true)}
            />
          ) : activeTab === "growth" && selectedPair ? (
            <YoYGrowthPanel
              yearPairs={yearPairs}
              selectedPair={selectedPair}
              onPairChange={setSelectedPair}
              data={growthData}
              loading={growthLoading}
              error={growthError}
              onRetry={() => void loadGrowthForPair(selectedPair, true)}
            />
          ) : activeTab === "population" ? (
            <PopulationRatePanel
              availableYears={availableYears}
              selectedYear={selectedYear}
              onYearChange={setSelectedYear}
              statesData={statesData}
              nationalPopRate={
                nationalPopRateByYear.get(selectedYear) ?? null
              }
              loading={statesLoading}
              error={statesError}
              onRetry={() => void loadStatesForYear(selectedYear, true)}
            />
          ) : activeTab === "multiYear" ? (
            <MultiYearTrendsPanel
              data={multiYearData}
              loading={multiYearLoading}
              error={multiYearError}
              onRetry={() => void loadMultiYear(true)}
            />
          ) : activeTab === "casualties" ? (
            <CasualtiesPanel
              data={casualtiesData}
              loading={casualtiesLoading}
              error={casualtiesError}
              onRetry={() => void loadCasualties(true)}
            />
          ) : activeTab === "roadCategories" ? (
            <RoadCategoriesPanel
              data={roadCatData}
              loading={roadCatLoading}
              error={roadCatError}
              onRetry={() => void loadRoadCategories(true)}
            />
          ) : activeTab === "urbanRural" ? (
            <UrbanRuralPanel
              data={urbanRuralData}
              loading={urbanRuralLoading}
              error={urbanRuralError}
              onRetry={() => void loadUrbanRural(true)}
            />
          ) : (
            <AnalyticalInsightsPanel
              availableYears={availableYears}
              selectedYear={selectedYear}
              onYearChange={setSelectedYear}
              data={insightsData}
              loading={insightsLoading}
              error={insightsError}
              onRetry={() => void loadInsightsForYear(selectedYear, true)}
            />
          )}

          {activeSource &&
          activeTab !== "casualties" &&
          activeTab !== "roadCategories" &&
          activeTab !== "urbanRural" ? (
            <StateSourceNotice source={activeSource} />
          ) : null}
        </>
      )}
    </section>
  );
}

export default StateAdvancedAnalyticsSection;
