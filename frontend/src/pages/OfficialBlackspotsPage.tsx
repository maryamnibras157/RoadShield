import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import { BlackspotAnalyticsSection } from "../components/blackspots/BlackspotAnalyticsSection";
import { BlackspotDetailPanel } from "../components/blackspots/BlackspotDetailPanel";
import { BlackspotSourceNotice } from "../components/blackspots/BlackspotSourceNotice";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { DataState } from "../components/ui/DataState";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";
import {
  fetchBlackspotById,
  fetchBlackspotDistricts,
  fetchBlackspotStates,
  fetchBlackspotSummary,
  fetchBlackspots,
} from "../services/blackspots";
import type {
  BlackspotGeographicPrecision,
  BlackspotItem,
  BlackspotListResponse,
  BlackspotSortField,
  BlackspotSortOrder,
  BlackspotSummaryResponse,
} from "../types/api";

const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

type TriStateBool = "all" | "true" | "false";

interface AppliedFilters {
  state: string;
  district: string;
  roadNumber: string;
  search: string;
  accMismatch: TriStateBool;
  fatMismatch: TriStateBool;
  precision: BlackspotGeographicPrecision | "";
}

const INITIAL_FILTERS: AppliedFilters = {
  state: "",
  district: "",
  roadNumber: "",
  search: "",
  accMismatch: "all",
  fatMismatch: "all",
  precision: "",
};

function parseTriState(value: TriStateBool): boolean | null {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

function fmtCount(val: number | null): string {
  if (val === null) return "N/A";
  return val.toLocaleString("en-IN");
}

export function OfficialBlackspotsPage() {
  const [summary, setSummary] = useState<BlackspotSummaryResponse | null>(null);
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  // Separate controlled text inputs vs applied filters so typing never spams API calls
  const [filters, setFilters] = useState<AppliedFilters>(INITIAL_FILTERS);
  const [roadInput, setRoadInput] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [sortBy, setSortBy] = useState<BlackspotSortField>("source_row_number");
  const [sortOrder, setSortOrder] = useState<BlackspotSortOrder>("asc");
  const [pageSize, setPageSize] = useState<number>(25);
  const [offset, setOffset] = useState<number>(0);

  const [listData, setListData] = useState<BlackspotListResponse | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<BlackspotItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const detailRef = useRef<HTMLDivElement | null>(null);

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const [sumRes, stRes, distRes] = await Promise.all([
        fetchBlackspotSummary(),
        fetchBlackspotStates(),
        fetchBlackspotDistricts(),
      ]);
      setSummary(sumRes);
      setStates(stRes.states);
      setDistricts(distRes.districts);
    } catch (err) {
      setMetaError(
        err instanceof Error
          ? err.message
          : "Unable to load official blackspot metadata from the backend API.",
      );
      setSummary(null);
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  // Refresh districts dynamically whenever state filter changes
  useEffect(() => {
    let active = true;
    fetchBlackspotDistricts(filters.state || undefined)
      .then((res) => {
        if (active) setDistricts(res.districts);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [filters.state]);

  const loadList = useCallback(
    async (
      activeFilters: AppliedFilters,
      activeSort: BlackspotSortField,
      activeOrder: BlackspotSortOrder,
      activeLimit: number,
      activeOffset: number,
      signal: { active: boolean },
    ) => {
      setListLoading(true);
      setListError(null);
      try {
        const res = await fetchBlackspots({
          state: activeFilters.state,
          district: activeFilters.district,
          roadNumber: activeFilters.roadNumber,
          search: activeFilters.search,
          hasAccidentSumMismatch: parseTriState(activeFilters.accMismatch),
          hasFatalitySumMismatch: parseTriState(activeFilters.fatMismatch),
          geographicPrecision: activeFilters.precision,
          sortBy: activeSort,
          order: activeOrder,
          limit: activeLimit,
          offset: activeOffset,
        });
        if (signal.active) setListData(res);
      } catch (err) {
        if (signal.active) {
          setListError(
            err instanceof Error
              ? err.message
              : "Unable to load official blackspot records from the backend API.",
          );
          setListData(null);
        }
      } finally {
        if (signal.active) setListLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const signal = { active: true };
    void loadList(filters, sortBy, sortOrder, pageSize, offset, signal);
    return () => {
      signal.active = false;
    };
  }, [filters, sortBy, sortOrder, pageSize, offset, loadList]);

  const handleSelectRow = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setDetailError(null);
    setDetailItem(null);
    window.requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    try {
      const rec = await fetchBlackspotById(id);
      setDetailItem(rec);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Unable to load the selected blackspot record.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleStateChange = (nextState: string) => {
    setFilters((prev) => ({
      ...prev,
      state: nextState,
      district: "",
    }));
    setOffset(0);
  };

  const handleApplyTextFilters = (e: FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      roadNumber: roadInput.trim(),
      search: searchInput.trim(),
    }));
    setOffset(0);
  };

  const handleResetFilters = () => {
    setRoadInput("");
    setSearchInput("");
    setFilters(INITIAL_FILTERS);
    setSortBy("source_row_number");
    setSortOrder("asc");
    setOffset(0);
  };

  const handleSort = (field: BlackspotSortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder(
        field === "accidents_total_reported" ||
          field === "fatalities_total_reported"
          ? "desc"
          : "asc",
      );
    }
    setOffset(0);
  };

  const handleRefreshAll = () => {
    void loadMeta();
    void loadList(filters, sortBy, sortOrder, pageSize, offset, { active: true });
    setRefreshToken((n) => n + 1);
  };

  const hasFilters = Boolean(
    filters.state ||
      filters.district ||
      filters.roadNumber ||
      filters.search ||
      filters.accMismatch !== "all" ||
      filters.fatMismatch !== "all" ||
      filters.precision,
  );

  const sortHeader = (
    label: string,
    field: BlackspotSortField,
    right = false,
  ) => {
    const active = sortBy === field;
    return (
      <th
        className={`px-3 py-3 font-medium ${right ? "text-right" : "text-left"}`}
      >
        <button
          type="button"
          onClick={() => handleSort(field)}
          className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-navy-900 ${
            active ? "text-accent" : "text-navy-500"
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortOrder === "asc" ? (
              <ArrowUp className="h-3 w-3" />
            ) : (
              <ArrowDown className="h-3 w-3" />
            )
          ) : null}
        </button>
      </th>
    );
  };

  const start = listData && listData.items.length > 0 ? listData.offset + 1 : 0;
  const end = listData
    ? Math.min(listData.offset + listData.items.length, listData.total_count)
    : 0;
  const canPrev = Boolean(listData && listData.offset > 0);
  const canNext = Boolean(
    listData && listData.offset + listData.items.length < listData.total_count,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Historical Reference Registry"
        title="Official Blackspots"
        description="Official MoRTH top-ten highway blackspot reference records (2016–2018). Chainage and location-name precision only — no GPS coordinates exist in this dataset."
        actions={
          <Button
            size="sm"
            variant="secondary"
            disabled={metaLoading || listLoading}
            onClick={handleRefreshAll}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                metaLoading || listLoading ? "animate-spin" : ""
              }`}
            />
            Refresh
          </Button>
        }
      />

      {/* A. Backend-Driven Overview Summary */}
      {metaError ? (
        <Alert tone="warning" title="Summary metadata could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{metaError}</span>
            <Button size="sm" onClick={() => void loadMeta()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : summary ? (
        <section
          aria-label="Official blackspot summary metrics"
          className="border border-surface-line bg-surface"
        >
          <div className="grid grid-cols-2 divide-x divide-y divide-surface-line sm:grid-cols-4 xl:grid-cols-7 xl:divide-y-0">
            {[
              {
                label: "Official Records",
                value: summary.total_records.toLocaleString("en-IN"),
                detail: summary.assessment_period,
              },
              {
                label: "States Reported",
                value: summary.distinct_canonical_states.toLocaleString("en-IN"),
                detail: "6 States/UTs unreported",
              },
              {
                label: "Reported Accidents",
                value: summary.total_reported_accidents.toLocaleString("en-IN"),
                detail: "Top-10 stretches total",
              },
              {
                label: "Reported Fatalities",
                value: summary.total_reported_fatalities.toLocaleString("en-IN"),
                detail: "Top-10 stretches total",
              },
              {
                label: "Acc. Mismatches",
                value: summary.accident_sum_mismatch_count.toLocaleString("en-IN"),
                detail: "Sum != reported total",
              },
              {
                label: "Fat. Mismatches",
                value: summary.fatality_sum_mismatch_count.toLocaleString("en-IN"),
                detail: "Sum != reported total",
              },
              {
                label: "Chainage Fmt Notes",
                value: summary.chainage_format_note_count.toLocaleString("en-IN"),
                detail: `${summary.geographic_precision_breakdown.chainage} chainage · ${summary.geographic_precision_breakdown.location_name} loc.`,
              },
            ].map((kpi) => (
              <div key={kpi.label} className="p-4">
                <p className="text-[10px] font-medium uppercase tracking-wider text-navy-500">
                  {kpi.label}
                </p>
                <p className="mt-1.5 font-mono text-xl font-semibold text-navy-900">
                  {kpi.value}
                </p>
                <p className="mt-1 text-[11px] text-navy-500">{kpi.detail}</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <DataState
          variant="loading"
          title="Loading official blackspot summary"
          description="Fetching verified summary metrics from PostgreSQL."
        />
      )}

      {/* B. Search & Filters (backend-driven) */}
      <Panel>
        <PanelHeader
          title="Filter & Search Blackspots"
          subtitle="All filters execute directly against PostgreSQL and reset pagination automatically."
          action={
            <Button
              size="sm"
              variant="secondary"
              disabled={!hasFilters && !roadInput && !searchInput}
              onClick={handleResetFilters}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </Button>
          }
        />
        <PanelBody>
          <form onSubmit={handleApplyTextFilters} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="bs-state"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  State
                </label>
                <select
                  id="bs-state"
                  value={filters.state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none"
                >
                  <option value="">All States ({states.length})</option>
                  {states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="bs-district"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  District / Traffic Unit
                </label>
                <select
                  id="bs-district"
                  value={filters.district}
                  onChange={(e) => {
                    setFilters((prev) => ({ ...prev, district: e.target.value }));
                    setOffset(0);
                  }}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none"
                >
                  <option value="">All Districts ({districts.length})</option>
                  {districts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="bs-road"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  Highway Number
                </label>
                <input
                  id="bs-road"
                  type="text"
                  value={roadInput}
                  onChange={(e) => setRoadInput(e.target.value)}
                  placeholder="e.g. NH-45 or NH 46"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bs-search"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  Location / Police Station
                </label>
                <input
                  id="bs-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. Ambattur or Poonamallee"
                  className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 placeholder:text-navy-500/70 focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="bs-acc-mm"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  Accident Sum Mismatch
                </label>
                <select
                  id="bs-acc-mm"
                  value={filters.accMismatch}
                  onChange={(e) => {
                    setFilters((prev) => ({
                      ...prev,
                      accMismatch: e.target.value as TriStateBool,
                    }));
                    setOffset(0);
                  }}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none"
                >
                  <option value="all">All records</option>
                  <option value="true">Mismatch flagged only</option>
                  <option value="false">No mismatch</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="bs-fat-mm"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  Fatality Sum Mismatch
                </label>
                <select
                  id="bs-fat-mm"
                  value={filters.fatMismatch}
                  onChange={(e) => {
                    setFilters((prev) => ({
                      ...prev,
                      fatMismatch: e.target.value as TriStateBool,
                    }));
                    setOffset(0);
                  }}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none"
                >
                  <option value="all">All records</option>
                  <option value="true">Mismatch flagged only</option>
                  <option value="false">No mismatch</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="bs-precision"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
                >
                  Geographic Precision
                </label>
                <select
                  id="bs-precision"
                  value={filters.precision}
                  onChange={(e) => {
                    setFilters((prev) => ({
                      ...prev,
                      precision: e.target.value as
                        | BlackspotGeographicPrecision
                        | "",
                    }));
                    setOffset(0);
                  }}
                  className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none"
                >
                  <option value="">All precision levels</option>
                  <option value="chainage">chainage</option>
                  <option value="location_name">location_name</option>
                </select>
              </div>

              <div className="flex items-end">
                <Button type="submit" variant="primary" className="w-full">
                  <Search className="h-4 w-4" />
                  Apply Search
                </Button>
              </div>
            </div>
          </form>
        </PanelBody>
      </Panel>

      {/* D. Selected Record Detail Panel */}
      <div ref={detailRef}>
        <BlackspotDetailPanel
          item={detailItem}
          loading={detailLoading}
          error={detailError}
          onClose={() => {
            setSelectedId(null);
            setDetailItem(null);
            setDetailError(null);
          }}
        />
      </div>

      {/* B2. Aggregated Analytics (reuses State, District, Highway filters) */}
      <BlackspotAnalyticsSection
        stateFilter={filters.state}
        districtFilter={filters.district}
        roadNumberFilter={filters.roadNumber}
        refreshToken={refreshToken}
        onSelectState={handleStateChange}
        onSelectRecord={(id) => void handleSelectRow(id)}
      />

      {/* C. Paginated Records Table */}
      <Panel>
        <PanelHeader
          title="Official Blackspot Records (2016–2018)"
          subtitle={
            listData
              ? `Showing ${start}–${end} of ${listData.total_count} matching record(s). Click any row for full raw vs. normalized details.`
              : "Loading records..."
          }
          action={
            <label className="flex items-center gap-2 text-xs text-navy-600">
              <span>Rows</span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setOffset(0);
                }}
                className="border border-surface-line bg-surface px-2 py-1 font-mono text-xs text-navy-900 focus:border-accent focus:outline-none"
              >
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </label>
          }
        />

        {listError ? (
          <PanelBody>
            <Alert tone="warning" title="Records could not be loaded">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{listError}</span>
                <Button size="sm" onClick={handleRefreshAll}>
                  Retry
                </Button>
              </div>
            </Alert>
          </PanelBody>
        ) : listLoading && !listData ? (
          <PanelBody>
            <DataState
              variant="loading"
              title="Loading official blackspot records"
              description="Querying official_blackspots in PostgreSQL."
            />
          </PanelBody>
        ) : !listData || listData.items.length === 0 ? (
          <PanelBody>
            <DataState
              variant="empty"
              title="No matching blackspot records"
              description="Try adjusting or resetting the active filters above."
              action={
                <Button size="sm" variant="secondary" onClick={handleResetFilters}>
                  Reset Filters
                </Button>
              }
            />
          </PanelBody>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-surface-line bg-surface-canvas text-[11px]">
                  <tr>
                    {sortHeader("#", "source_row_number")}
                    {sortHeader("State", "state")}
                    {sortHeader("District", "district_traffic_unit")}
                    <th className="px-3 py-3 font-medium uppercase tracking-wider text-navy-500">
                      Highway
                    </th>
                    <th className="px-3 py-3 font-medium uppercase tracking-wider text-navy-500">
                      Location
                    </th>
                    <th className="px-3 py-3 font-medium uppercase tracking-wider text-navy-500">
                      Chainage (Raw)
                    </th>
                    {sortHeader("Accidents", "accidents_total_reported", true)}
                    {sortHeader("Fatalities", "fatalities_total_reported", true)}
                    <th className="px-3 py-3 font-medium uppercase tracking-wider text-navy-500">
                      Quality / Precision
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-line">
                  {listData.items.map((row) => {
                    const isSelected = selectedId === row.id;
                    const chainageText =
                      row.chainage_start_raw === null &&
                      row.chainage_end_raw === null
                        ? "N/A"
                        : `${row.chainage_start_raw ?? "N/A"} → ${row.chainage_end_raw ?? "N/A"}`;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => void handleSelectRow(row.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-accent-soft" : "hover:bg-surface-canvas"
                        }`}
                      >
                        <td className="px-3 py-2.5 font-mono text-navy-500">
                          {row.source_row_number}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-navy-900">
                          {row.state}
                        </td>
                        <td className="px-3 py-2.5 text-navy-700">
                          {row.district_traffic_unit}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-navy-800 whitespace-nowrap">
                          {row.road_number_normalized ?? row.road_number_raw}
                        </td>
                        <td className="px-3 py-2.5 text-navy-800 min-w-[200px]">
                          {row.location_name}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-navy-600 whitespace-nowrap">
                          {chainageText}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-medium text-navy-900">
                          {fmtCount(row.accidents_total_reported)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-medium text-severity-high">
                          {fmtCount(row.fatalities_total_reported)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            <Badge tone="neutral">
                              {row.geographic_precision}
                            </Badge>
                            {row.has_accident_sum_mismatch ? (
                              <Badge tone="high">Acc Mismatch</Badge>
                            ) : null}
                            {row.has_fatality_sum_mismatch ? (
                              <Badge tone="high">Fat Mismatch</Badge>
                            ) : null}
                            {row.has_chainage_format_note ? (
                              <Badge tone="moderate">Fmt Note</Badge>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-line bg-surface-canvas px-4 py-3 text-xs text-navy-600">
              <span>
                {listLoading ? "Refreshing... · " : ""}Page{" "}
                {Math.floor(listData.offset / listData.limit) + 1} of{" "}
                {Math.max(1, Math.ceil(listData.total_count / listData.limit))}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canPrev || listLoading}
                  onClick={() =>
                    setOffset(Math.max(0, listData.offset - listData.limit))
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canNext || listLoading}
                  onClick={() => setOffset(listData.offset + listData.limit)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>

      {/* E. Source Attribution */}
      {summary ? (
        <BlackspotSourceNotice
          source={summary.source}
          unreportedNote={summary.unreported_states_note}
        />
      ) : null}
    </motion.div>
  );
}
