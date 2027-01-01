import { useEffect } from "react";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet/dist/leaflet.css";
import { Loader2, Maximize2 } from "lucide-react";
import {
  Circle,
  GeoJSON,
  MapContainer,
  Rectangle,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet";
import type { GeoJsonObject } from "geojson";
import type {
  AccidentMapPoint,
  DensityCell,
  HotspotFeature,
  MapBounds,
  StateChoroplethResponse,
} from "../../types/api";
import { MAP_REGIONS, type MapRegionKey } from "./BaseMap";
import type { MapLayerVisibility } from "./MapFilters";
import { StateChoroplethLayer } from "./StateChoroplethLayer";

function severityRank(severity: string): number {
  const s = severity.toLowerCase();
  if (s.includes("fatal")) return 3;
  if (s.includes("injur") || s.includes("moderate") || s.includes("grievous")) {
    return 2;
  }
  return 1;
}

function severityColor(severity: string): string {
  const rank = severityRank(severity);
  if (rank === 3) return "#B42318";
  if (rank === 2) return "#C25E00";
  return "#1D4E89";
}

function densityColor(intensity: number): string {
  if (intensity >= 0.7) return "#B42318";
  if (intensity >= 0.4) return "#C25E00";
  return "#1D4E89";
}

function MapViewportController({
  region,
  bounds,
  resetSignal,
}: {
  region: MapRegionKey;
  bounds: MapBounds | null;
  resetSignal: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (bounds) {
      if (bounds.min_lat !== bounds.max_lat || bounds.min_lng !== bounds.max_lng) {
        map.fitBounds(
          [
            [bounds.min_lat, bounds.min_lng],
            [bounds.max_lat, bounds.max_lng],
          ],
          { padding: [44, 44], maxZoom: 13 },
        );
      } else {
        map.setView([bounds.min_lat, bounds.min_lng], 12, {
          animate: true,
          duration: 0.4,
        });
      }
      return;
    }

    const target = MAP_REGIONS[region];
    map.setView(target.center, target.zoom, { animate: true, duration: 0.45 });
  }, [map, region, bounds, resetSignal]);

  return null;
}

function MarkerClusterLayer({
  points,
  selectedPointId,
  onSelectPoint,
}: {
  points: AccidentMapPoint[];
  selectedPointId: string | null;
  onSelectPoint: (point: AccidentMapPoint) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;

    const clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: (cluster) => {
        const children = cluster.getAllChildMarkers();
        const count = cluster.getChildCount();
        let maxRank = 1;
        children.forEach((marker) => {
          const rank = (marker.options as { severityRank?: number }).severityRank ?? 1;
          if (rank > maxRank) maxRank = rank;
        });
        const tierClass =
          maxRank === 3
            ? "rs-cluster-fatal"
            : maxRank === 2
              ? "rs-cluster-moderate"
              : "rs-cluster-minor";
        return L.divIcon({
          html: `<div class="rs-cluster-badge ${tierClass}">${count}</div>`,
          className: "rs-cluster-icon",
          iconSize: L.point(36, 36),
        });
      },
    });

    points.forEach((point) => {
      const rank = severityRank(point.severity);
      const color = severityColor(point.severity);
      const isSelected = point.id === selectedPointId;

      const marker = L.circleMarker([point.latitude, point.longitude], {
        radius: isSelected ? 9 : rank === 3 ? 7 : 5.5,
        color: isSelected ? "#0F1F33" : color,
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: 0.82,
        severityRank: rank,
      } as L.CircleMarkerOptions & { severityRank: number });

      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${point.location_label ?? point.district ?? point.state}</strong><br/>${point.year} &middot; ${point.severity}</div>`,
        { direction: "top", offset: [0, -6] },
      );

      marker.on("click", () => onSelectPoint(point));
      clusterGroup.addLayer(marker);
    });

    map.addLayer(clusterGroup);
    return () => {
      map.removeLayer(clusterGroup);
    };
  }, [map, points, selectedPointId, onSelectPoint]);

  return null;
}

export function AccidentMapCanvas({
  region,
  bounds,
  points,
  densityCells,
  hotspots,
  choropleth,
  layers,
  loading,
  selectedPointId,
  selectedHotspotId,
  selectedState,
  resetSignal,
  onResetView,
  onSelectPoint,
  onSelectHotspot,
  onSelectState,
}: {
  region: MapRegionKey;
  bounds: MapBounds | null;
  points: AccidentMapPoint[];
  densityCells: DensityCell[];
  hotspots: HotspotFeature[];
  choropleth: StateChoroplethResponse | null;
  layers: MapLayerVisibility;
  loading: boolean;
  selectedPointId: string | null;
  selectedHotspotId: string | null;
  selectedState: string | null;
  resetSignal: number;
  onResetView: () => void;
  onSelectPoint: (point: AccidentMapPoint) => void;
  onSelectHotspot: (hotspot: HotspotFeature) => void;
  onSelectState: (state: string) => void;
}) {
  const initial = MAP_REGIONS[region];
  const hasVisibleFeatures =
    points.length > 0 || hotspots.length > 0 || densityCells.length > 0;
  const showingChoropleth = Boolean(layers.showChoropleth && choropleth);

  return (
    <div className="relative h-[560px] w-full overflow-hidden border border-surface-line bg-surface-subtle">
      <MapContainer
        center={initial.center}
        zoom={initial.zoom}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
      >
        <ZoomControl position="topleft" />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapViewportController
          region={region}
          bounds={bounds}
          resetSignal={resetSignal}
        />

        {/* Aggregated State/UT annual accident statistics choropleth (NOT individual crashes) */}
        {layers.showChoropleth && choropleth ? (
          <StateChoroplethLayer
            choropleth={choropleth}
            selectedState={selectedState}
            onSelectState={onSelectState}
          />
        ) : null}

        {/* Deterministic density grid layer */}
        {layers.showDensity
          ? densityCells.map((cell) => {
              const color = densityColor(cell.intensity);
              return (
                <Rectangle
                  key={cell.id}
                  bounds={[
                    [cell.lat_min, cell.lng_min],
                    [cell.lat_max, cell.lng_max],
                  ]}
                  pathOptions={{
                    color,
                    weight: 1,
                    opacity: 0.45,
                    fillColor: color,
                    fillOpacity: 0.14 + cell.intensity * 0.34,
                  }}
                >
                  <Tooltip sticky>
                    <div className="text-xs">
                      <p className="font-semibold">
                        Grid cell: {cell.count.toLocaleString("en-IN")} records
                      </p>
                      <p>Fatal: {cell.fatal_count.toLocaleString("en-IN")}</p>
                    </div>
                  </Tooltip>
                </Rectangle>
              );
            })
          : null}

        {/* Identified hotspot boundaries / centroid rings */}
        {layers.showHotspots
          ? hotspots.map((hotspot) => {
              const isSelected = hotspot.id === selectedHotspotId;
              const strokeColor = isSelected ? "#0F1F33" : "#B42318";

              if (hotspot.boundary_geojson) {
                return (
                  <GeoJSON
                    key={`${hotspot.id}-${isSelected}`}
                    data={hotspot.boundary_geojson as unknown as GeoJsonObject}
                    style={{
                      color: strokeColor,
                      weight: isSelected ? 3 : 2,
                      fillColor: "#B42318",
                      fillOpacity: isSelected ? 0.28 : 0.16,
                    }}
                    eventHandlers={{
                      click: () => onSelectHotspot(hotspot),
                    }}
                  >
                    <Tooltip sticky>
                      <div className="text-xs">
                        <p className="font-semibold">{hotspot.hotspot_code}</p>
                        <p>{hotspot.label}</p>
                        <p>{hotspot.accident_count} verified records</p>
                      </div>
                    </Tooltip>
                  </GeoJSON>
                );
              }

              return (
                <Circle
                  key={hotspot.id}
                  center={[hotspot.center_lat, hotspot.center_lng]}
                  radius={1200}
                  pathOptions={{
                    color: strokeColor,
                    weight: isSelected ? 3 : 2,
                    dashArray: "6 5",
                    fillColor: "#B42318",
                    fillOpacity: isSelected ? 0.22 : 0.12,
                  }}
                  eventHandlers={{
                    click: () => onSelectHotspot(hotspot),
                  }}
                >
                  <Tooltip sticky>
                    <div className="text-xs">
                      <p className="font-semibold">{hotspot.hotspot_code}</p>
                      <p>{hotspot.label}</p>
                      <p>{hotspot.accident_count} verified records</p>
                    </div>
                  </Tooltip>
                </Circle>
              );
            })
          : null}

        {/* Clustered individual accident markers */}
        {layers.showMarkers ? (
          <MarkerClusterLayer
            points={points}
            selectedPointId={selectedPointId}
            onSelectPoint={onSelectPoint}
          />
        ) : null}
      </MapContainer>

      {/* Reset view control */}
      <button
        type="button"
        onClick={onResetView}
        title="Reset map view"
        aria-label="Reset map view"
        className="absolute left-3 top-[92px] z-[400] flex h-[30px] w-[30px] items-center justify-center border border-surface-line bg-surface text-navy-700 shadow-sm transition-colors hover:bg-surface-subtle hover:text-navy-900"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>

      {/* Loading overlay */}
      {loading ? (
        <div className="pointer-events-none absolute inset-0 z-[450] flex items-center justify-center bg-surface/65">
          <div className="flex items-center gap-2.5 border border-surface-line bg-surface px-4 py-2.5 text-sm text-navy-800 shadow-sm">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            <span>Loading verified map data...</span>
          </div>
        </div>
      ) : null}

      {/* Honest empty-state note inside map corner (keeps map interactive) */}
      {!loading && !hasVisibleFeatures ? (
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-[400] flex justify-center">
          <div className="max-w-xl border border-surface-line bg-surface/95 px-4 py-2 text-center shadow-sm">
            <p className="text-xs font-semibold text-navy-900">
              {showingChoropleth
                ? "State/UT Annual Accident Statistics — Aggregated Data (2021–2024)"
                : "No verified accident coordinates available"}
            </p>
            <p className="mt-0.5 text-[11px] text-navy-600">
              {showingChoropleth
                ? "Polygons display State/UT annual totals only — zero incident-level GPS markers are loaded. Click any State/UT to inspect its 2021–2024 history."
                : "Zoom and pan freely across India and Tamil Nadu. Official MoRTH blackspots contain chainage/location descriptions only (no GPS) and are available in the Official Blackspots module."}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
