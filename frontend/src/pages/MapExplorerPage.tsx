import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, RefreshCw } from "lucide-react";
import { AccidentMapCanvas } from "../components/map/AccidentMapCanvas";
import { MAP_REGIONS, type MapRegionKey } from "../components/map/BaseMap";
import { DistrictAggregatesPanel } from "../components/map/DistrictAggregatesPanel";
import { MapDetailPanel } from "../components/map/MapDetailPanel";
import {
  MapFilters,
  type MapLayerVisibility,
} from "../components/map/MapFilters";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { env } from "../config/env";
import { fetchBlackspotSummary } from "../services/blackspots";
import {
  fetchMapData,
  fetchMapFilters,
  fetchStateChoropleth,
} from "../services/map";
import { fetchStatisticsStateDetail } from "../services/statistics";
import type {
  AccidentMapPoint,
  BlackspotSummaryResponse,
  HotspotFeature,
  MapDataResponse,
  MapFilterOptionsResponse,
  MapFilterState,
  StateChoroplethResponse,
  StateDetailResponse,
} from "../types/api";

const INITIAL_FILTERS: MapFilterState = {
  country: "",
  state: "",
  district: "",
  year: "",
  severity: "",
  category: "",
};

export function MapExplorerPage() {
  const [region, setRegion] = useState<MapRegionKey>(env.defaultRegion);
  const [resetSignal, setResetSignal] = useState(0);
  const [filters, setFilters] = useState<MapFilterState>(INITIAL_FILTERS);
  const [filterOptions, setFilterOptions] =
    useState<MapFilterOptionsResponse | null>(null);
  const [mapData, setMapData] = useState<MapDataResponse | null>(null);
  const [layers, setLayers] = useState<MapLayerVisibility>({
    showChoropleth: true,
    showMarkers: true,
    showDensity: true,
    showHotspots: true,
  });
  const [selectedPoint, setSelectedPoint] = useState<AccidentMapPoint | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState<HotspotFeature | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [stateDetail, setStateDetail] = useState<StateDetailResponse | null>(null);
  const [stateDetailLoading, setStateDetailLoading] = useState(false);
  const [stateDetailError, setStateDetailError] = useState<string | null>(null);
  const [choroplethYear, setChoroplethYear] = useState<number | null>(null);
  const [choropleth, setChoropleth] = useState<StateChoroplethResponse | null>(null);
  const [choroplethLoading, setChoroplethLoading] = useState(true);
  const [choroplethError, setChoroplethError] = useState<string | null>(null);
  const skipAutoYearFetchRef = useRef(false);
  const [blackspotRef, setBlackspotRef] =
    useState<BlackspotSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasActiveFilters = Object.values(filters).some(Boolean);

  const loadMap = useCallback(async (activeFilters: MapFilterState) => {
    setLoading(true);
    setError(null);
    setSelectedPoint(null);
    setSelectedHotspot(null);

    try {
      const [optionsRes, dataRes] = await Promise.all([
        fetchMapFilters({
          country: activeFilters.country,
          state: activeFilters.state,
          district: activeFilters.district,
        }),
        fetchMapData(activeFilters),
      ]);
      setFilterOptions(optionsRes);
      setMapData(dataRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load verified map data from the backend API.",
      );
      setMapData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadChoropleth = useCallback(async (yr: number | null) => {
    setChoroplethLoading(true);
    setChoroplethError(null);
    try {
      const res = await fetchStateChoropleth(yr);
      setChoropleth(res);
      if (yr === null) {
        skipAutoYearFetchRef.current = true;
        setChoroplethYear(res.year);
      }
    } catch (err) {
      setChoroplethError(
        err instanceof Error
          ? err.message
          : "Unable to load State/UT choropleth statistics.",
      );
      setChoropleth(null);
    } finally {
      setChoroplethLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMap(filters);
  }, [filters, loadMap]);

  useEffect(() => {
    if (skipAutoYearFetchRef.current) {
      skipAutoYearFetchRef.current = false;
      return;
    }
    void loadChoropleth(choroplethYear);
  }, [choroplethYear, loadChoropleth]);

  // Separate read-only check so the empty state can reference actual non-GPS blackspot
  // availability without mixing official_blackspots into /api/v1/map/data.
  useEffect(() => {
    if (loading || error || !mapData || mapData.data_available) {
      return;
    }
    let active = true;
    fetchBlackspotSummary()
      .then((res) => {
        if (active) setBlackspotRef(res);
      })
      .catch(() => {
        if (active) setBlackspotRef(null);
      });
    return () => {
      active = false;
    };
  }, [loading, error, mapData]);

  function handleRegionJump(nextRegion: MapRegionKey) {
    setRegion(nextRegion);
    setResetSignal((prev) => prev + 1);
  }

  function handleSelectPoint(point: AccidentMapPoint) {
    setSelectedHotspot(null);
    setSelectedState(null);
    setStateDetail(null);
    setSelectedPoint(point);
  }

  function handleSelectHotspot(hotspot: HotspotFeature) {
    setSelectedPoint(null);
    setSelectedState(null);
    setStateDetail(null);
    setSelectedHotspot(hotspot);
  }

  const handleSelectState = useCallback(async (stateName: string) => {
    setSelectedPoint(null);
    setSelectedHotspot(null);
    setSelectedState(stateName);
    setStateDetailLoading(true);
    setStateDetailError(null);
    try {
      const detail = await fetchStatisticsStateDetail(stateName);
      setStateDetail(detail);
    } catch (err) {
      setStateDetailError(
        err instanceof Error
          ? err.message
          : "Unable to load 2021–2024 historical statistics for this State/UT.",
      );
      setStateDetail(null);
    } finally {
      setStateDetailLoading(false);
    }
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-5"
    >
      <PageHeader
        eyebrow="Geographic Intelligence"
        title="Accident Map"
        description="Explore India and Tamil Nadu road networks, inspect verified accident coordinates, density grids, and documented hotspot zones without any paid map API."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center border border-surface-line bg-surface p-0.5">
              {(Object.keys(MAP_REGIONS) as MapRegionKey[]).map((key) => (
                <Button
                  key={key}
                  size="sm"
                  variant={region === key ? "primary" : "ghost"}
                  onClick={() => handleRegionJump(key)}
                >
                  {MAP_REGIONS[key].label}
                </Button>
              ))}
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={loading || choroplethLoading}
              onClick={() => {
                void loadMap(filters);
                void loadChoropleth(choroplethYear);
              }}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  loading || choroplethLoading ? "animate-spin" : ""
                }`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <MapFilters
        filters={filters}
        options={filterOptions}
        layers={layers}
        loading={loading}
        choroplethYears={choropleth?.available_years ?? []}
        choroplethYear={choroplethYear}
        choroplethLoading={choroplethLoading}
        onChangeFilters={setFilters}
        onResetFilters={() => {
          setFilters(INITIAL_FILTERS);
          setResetSignal((prev) => prev + 1);
        }}
        onChangeLayers={setLayers}
        onChangeChoroplethYear={(yr) => setChoroplethYear(yr)}
      />

      {choroplethError ? (
        <Alert tone="warning" title="State/UT choropleth could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{choroplethError}</span>
            <Button
              size="sm"
              onClick={() => void loadChoropleth(choroplethYear)}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="warning" title="Map data could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" onClick={() => void loadMap(filters)}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : !loading && mapData && !mapData.data_available ? (
        <Alert
          tone="info"
          title="No verified accident-level geographic records available"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p>
                {hasActiveFilters
                  ? "No verified incident-level records with coordinates match the selected filters."
                  : "Accident markers are currently unavailable because the incident-level database table (accident_records) contains no verified geocoded records."}{" "}
                Live OpenStreetMap base tiles remain interactive for zoom and
                pan, and no artificial or illustrative markers are plotted.
              </p>
              <p className="text-xs text-navy-600">
                {blackspotRef
                  ? `The separate official MoRTH blackspot reference dataset (${blackspotRef.total_records.toLocaleString("en-IN")} records, ${blackspotRef.assessment_period}) contains highway chainage and location descriptions only — not GPS coordinates — so it cannot be placed on this map without inventing locations. Annual State/UT statistics (2021–2024) are also kept separate from this map.`
                  : "The separate official MoRTH blackspot reference dataset contains highway chainage and location descriptions only — not GPS coordinates — so it cannot be placed on this map without inventing locations. Annual State/UT statistics are also kept separate from this map."}
              </p>
            </div>
            <Link
              to="/official-blackspots"
              className="inline-flex shrink-0 items-center gap-1.5 border border-accent bg-surface px-3 py-2 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              <span>Open Official Blackspots</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Alert>
      ) : mapData?.points_truncated ? (
        <Alert tone="warning" title="Showing a subset of exact markers">
          Displaying the first {mapData.points.length.toLocaleString("en-IN")} of{" "}
          {mapData.exact_coordinate_count.toLocaleString("en-IN")} verified
          records. Narrow filters by district, year, or severity to inspect all
          locations.
        </Alert>
      ) : mapData?.precision_mode === "district" ? (
        <Alert tone="info" title="District-level records available">
          Verified records matching these filters do not include exact street
          coordinates, so they are summarized in the district table below
          instead of placing artificial pins.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <AccidentMapCanvas
            region={region}
            bounds={mapData?.bounds ?? null}
            points={mapData?.points ?? []}
            densityCells={mapData?.density_cells ?? []}
            hotspots={mapData?.hotspots ?? []}
            choropleth={choropleth}
            layers={layers}
            loading={loading || choroplethLoading}
            selectedPointId={selectedPoint?.id ?? null}
            selectedHotspotId={selectedHotspot?.id ?? null}
            selectedState={selectedState}
            resetSignal={resetSignal}
            onResetView={() => setResetSignal((prev) => prev + 1)}
            onSelectPoint={handleSelectPoint}
            onSelectHotspot={handleSelectHotspot}
            onSelectState={(st) => void handleSelectState(st)}
          />
        </div>

        <MapDetailPanel
          mapData={mapData}
          blackspotRef={blackspotRef}
          choropleth={choropleth}
          showChoropleth={layers.showChoropleth}
          selectedState={selectedState}
          stateDetail={stateDetail}
          stateDetailLoading={stateDetailLoading}
          stateDetailError={stateDetailError}
          selectedPoint={selectedPoint}
          selectedHotspot={selectedHotspot}
          onClearSelection={() => {
            setSelectedPoint(null);
            setSelectedHotspot(null);
            setSelectedState(null);
            setStateDetail(null);
            setStateDetailError(null);
          }}
        />
      </div>

      <DistrictAggregatesPanel
        aggregates={mapData?.district_aggregates ?? []}
      />
    </motion.div>
  );
}
