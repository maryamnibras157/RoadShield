import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import {
  fetchStatisticsOverview,
  fetchStatisticsRankings,
  fetchStatisticsStateDetail,
  fetchStatisticsStates,
  fetchStatisticsTrends,
  fetchStatisticsYears,
} from "../../services/statistics";
import type {
  AvailableYearsResponse,
  StateDetailResponse,
  StateListResponse,
  StatisticsOverviewResponse,
  StatisticsRankingsResponse,
  StatisticsSortField,
  StatisticsSortOrder,
  StatisticsTrendsResponse,
} from "../../types/api";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataState } from "../ui/DataState";
import { NationalTrendsChart } from "./NationalTrendsChart";
import { StateDetailPanel } from "./StateDetailPanel";
import { StateRankingsChart } from "./StateRankingsChart";
import { StateSourceNotice } from "./StateSourceNotice";
import { StateStatsOverviewStrip } from "./StateStatsOverviewStrip";
import { StateStatsTable } from "./StateStatsTable";

const DEFAULT_PAGE_SIZE = 50;
const PAGE_SIZE_OPTIONS = [12, 18, 50] as const;

export function StateAnnualStatisticsSection() {
  const [overview, setOverview] = useState<StatisticsOverviewResponse | null>(
    null,
  );
  const [yearsData, setYearsData] = useState<AvailableYearsResponse | null>(
    null,
  );
  const [trends, setTrends] = useState<StatisticsTrendsResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<StatisticsSortField>("total_accidents");
  const [sortOrder, setSortOrder] = useState<StatisticsSortOrder>("desc");
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [offset, setOffset] = useState(0);

  const [statesData, setStatesData] = useState<StateListResponse | null>(null);
  const [statesLoading, setStatesLoading] = useState(false);
  const [statesError, setStatesError] = useState<string | null>(null);

  const [rankings, setRankings] = useState<StatisticsRankingsResponse | null>(
    null,
  );
  const [rankingsLoading, setRankingsLoading] = useState(false);
  const [rankingsError, setRankingsError] = useState<string | null>(null);

  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [stateDetail, setStateDetail] = useState<StateDetailResponse | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const detailRef = useRef<HTMLDivElement | null>(null);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const [overviewRes, yearsRes, trendsRes] = await Promise.all([
        fetchStatisticsOverview(),
        fetchStatisticsYears(),
        fetchStatisticsTrends(),
      ]);
      setOverview(overviewRes);
      setYearsData(yearsRes);
      setTrends(trendsRes);
      const dynamicLatest = yearsRes.latest_year ?? overviewRes.latest_year;
      setSelectedYear((prev) =>
        prev !== null && yearsRes.years.includes(prev) ? prev : dynamicLatest,
      );
    } catch (err) {
      setSummaryError(
        err instanceof Error
          ? err.message
          : "Unable to load state-level annual statistics from the backend API.",
      );
      setOverview(null);
      setYearsData(null);
      setTrends(null);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const loadStates = useCallback(
    async (
      year: number,
      field: StatisticsSortField,
      order: StatisticsSortOrder,
      limit: number,
      pageOffset: number,
      signal: { active: boolean },
    ) => {
      setStatesLoading(true);
      setStatesError(null);
      try {
        const res = await fetchStatisticsStates({
          year,
          sortBy: field,
          order,
          limit,
          offset: pageOffset,
        });
        if (signal.active) {
          setStatesData(res);
        }
      } catch (err) {
        if (signal.active) {
          setStatesError(
            err instanceof Error
              ? err.message
              : "Unable to load State/UT breakdown for the selected year.",
          );
          setStatesData(null);
        }
      } finally {
        if (signal.active) {
          setStatesLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (selectedYear === null) return;
    const signal = { active: true };
    void loadStates(selectedYear, sortBy, sortOrder, pageSize, offset, signal);
    return () => {
      signal.active = false;
    };
  }, [selectedYear, sortBy, sortOrder, pageSize, offset, loadStates]);

  const loadRankings = useCallback(
    async (year: number, signal: { active: boolean }) => {
      setRankingsLoading(true);
      setRankingsError(null);
      try {
        const res = await fetchStatisticsRankings(year);
        if (signal.active) {
          setRankings(res);
        }
      } catch (err) {
        if (signal.active) {
          setRankingsError(
            err instanceof Error
              ? err.message
              : "Unable to load State/UT rankings for the selected year.",
          );
          setRankings(null);
        }
      } finally {
        if (signal.active) {
          setRankingsLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (selectedYear === null) return;
    const signal = { active: true };
    void loadRankings(selectedYear, signal);
    return () => {
      signal.active = false;
    };
  }, [selectedYear, loadRankings]);

  const handleSelectState = useCallback(async (state: string) => {
    setSelectedState(state);
    setDetailLoading(true);
    setDetailError(null);
    setStateDetail(null);
    window.requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    try {
      const detail = await fetchStatisticsStateDetail(state);
      setStateDetail(detail);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : `Unable to load historical records for ${state}.`,
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleSortChange = (field: StatisticsSortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder(field === "state" || field === "national_rank" ? "asc" : "desc");
    }
    setOffset(0);
  };

  const handleYearChange = (nextYear: number) => {
    setSelectedYear(nextYear);
    setOffset(0);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setOffset(0);
  };

  const handleCloseDetail = () => {
    setSelectedState(null);
    setStateDetail(null);
    setDetailError(null);
  };

  const handleRetryYearData = () => {
    if (selectedYear === null) {
      void loadSummary();
      return;
    }
    void loadStates(selectedYear, sortBy, sortOrder, pageSize, offset, {
      active: true,
    });
    void loadRankings(selectedYear, { active: true });
  };

  const handleRefreshAll = () => {
    void loadSummary();
    if (selectedYear !== null) {
      void loadStates(selectedYear, sortBy, sortOrder, pageSize, offset, {
        active: true,
      });
      void loadRankings(selectedYear, { active: true });
    }
  };

  const availableYears = yearsData ? [...yearsData.years].sort((a, b) => b - a) : [];
  const activeSource = overview?.source ?? yearsData?.source ?? trends?.source ?? null;

  return (
    <section
      aria-labelledby="state-annual-statistics-heading"
      className="space-y-6 border-t border-surface-line pt-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
              Official Aggregate Statistics
            </p>
            <Badge tone="blue">State / UT Level</Badge>
          </div>
          <h2
            id="state-annual-statistics-heading"
            className="text-xl font-semibold tracking-tight text-navy-900"
          >
            State &amp; UT Annual Statistics
          </h2>
          <p className="max-w-3xl text-sm text-navy-600">
            Verified annual road accident totals published at State and Union
            Territory granularity. Displayed separately from incident-level
            accident records, fatalities, injuries, and GPS hotspots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {availableYears.length > 0 && selectedYear !== null ? (
            <label className="flex items-center gap-2 text-xs font-medium text-navy-600">
              <span>Reporting year</span>
              <select
                aria-label="Select reporting year for state statistics"
                value={selectedYear}
                onChange={(e) => handleYearChange(Number(e.target.value))}
                disabled={statesLoading || rankingsLoading}
                className="border border-surface-line bg-surface px-2.5 py-1.5 font-mono text-xs font-medium text-navy-900 focus:border-accent focus:outline-none"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <Button
            size="sm"
            variant="secondary"
            onClick={handleRefreshAll}
            disabled={summaryLoading || statesLoading || rankingsLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                summaryLoading || statesLoading || rankingsLoading
                  ? "animate-spin"
                  : ""
              }`}
            />
            Refresh Statistics
          </Button>
        </div>
      </div>

      {summaryLoading && !overview ? (
        <div className="flex items-center gap-2 border border-surface-line bg-surface px-4 py-6 text-sm text-navy-600">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span>Loading verified state-level annual statistics...</span>
        </div>
      ) : summaryError ? (
        <Alert tone="warning" title="State & UT annual statistics could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{summaryError}</span>
            <Button size="sm" onClick={() => void loadSummary()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : !overview || availableYears.length === 0 ? (
        <DataState
          variant="empty"
          title="No verified state-level statistics available"
          description="Annual State/UT aggregate statistics will appear here once a verified dataset is imported into PostgreSQL."
        />
      ) : (
        <>
          <StateStatsOverviewStrip overview={overview} />
          {selectedYear !== null && selectedYear !== overview.latest_year ? (
            <p className="text-xs text-navy-500">
              Summary strip reflects the latest available reporting year (
              {overview.latest_year}); rankings and State/UT table below reflect
              the selected reporting year ({selectedYear}).
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <NationalTrendsChart items={trends?.items ?? []} />

            <div className="space-y-3">
              {rankingsError ? (
                <Alert tone="warning" title="Rankings could not be loaded">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>{rankingsError}</span>
                    <Button size="sm" onClick={handleRetryYearData}>
                      Retry
                    </Button>
                  </div>
                </Alert>
              ) : null}
              {rankingsLoading && !rankings ? (
                <div className="flex h-[240px] items-center justify-center border border-surface-line bg-surface text-sm text-navy-600">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-accent" />
                  Loading rankings...
                </div>
              ) : (
                <StateRankingsChart
                  rankings={rankings}
                  onSelectState={(state) => void handleSelectState(state)}
                />
              )}
            </div>
          </div>

          <div ref={detailRef}>
            <StateDetailPanel
              detail={stateDetail}
              loading={detailLoading}
              error={detailError}
              onClose={handleCloseDetail}
            />
          </div>

          <div className="space-y-3">
            {statesError ? (
              <Alert tone="warning" title="State breakdown could not be loaded">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{statesError}</span>
                  <Button size="sm" onClick={handleRetryYearData}>
                    Retry
                  </Button>
                </div>
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-navy-600">
              <span>
                {statesLoading
                  ? "Refreshing State/UT table..."
                  : selectedYear !== null
                    ? `Viewing verified records for reporting year ${selectedYear}.`
                    : ""}
              </span>
              <label className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                  className="border border-surface-line bg-surface px-2 py-1 font-mono text-xs text-navy-900 focus:border-accent focus:outline-none"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size === 50 ? "All (up to 50)" : size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <StateStatsTable
              data={statesData}
              sortBy={sortBy}
              sortOrder={sortOrder}
              selectedState={selectedState}
              loading={statesLoading}
              onSortChange={handleSortChange}
              onPageChange={setOffset}
              onSelectState={(state) => void handleSelectState(state)}
            />
          </div>

          {activeSource ? <StateSourceNotice source={activeSource} /> : null}
        </>
      )}
    </section>
  );
}
