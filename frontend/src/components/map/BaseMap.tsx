import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { MapPoint } from "../../types/api";

export type MapRegionKey = "india" | "tamil_nadu";

export const MAP_REGIONS: Record<
  MapRegionKey,
  { label: string; center: [number, number]; zoom: number }
> = {
  india: {
    label: "India",
    center: [21.5, 78.9],
    zoom: 5,
  },
  tamil_nadu: {
    label: "Tamil Nadu",
    center: [11.1271, 78.6569],
    zoom: 7,
  },
};

function getSeverityColor(severity: string): string {
  const key = severity.toLowerCase();
  if (key.includes("fatal")) return "#B42318";
  if (key.includes("injur") || key.includes("moderate") || key.includes("grievous")) {
    return "#C25E00";
  }
  return "#1D4E89";
}

function RegionController({
  region,
  points,
}: {
  region: MapRegionKey;
  points: MapPoint[];
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length > 0) {
      const lats = points.map((p) => p.latitude);
      const lngs = points.map((p) => p.longitude);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);
      if (minLat !== maxLat || minLng !== maxLng) {
        map.fitBounds(
          [
            [minLat, minLng],
            [maxLat, maxLng],
          ],
          { padding: [36, 36], maxZoom: 12 },
        );
        return;
      }
      map.setView([minLat, minLng], 10, { animate: true, duration: 0.4 });
      return;
    }

    const target = MAP_REGIONS[region];
    map.setView(target.center, target.zoom, { animate: true, duration: 0.5 });
  }, [map, region, points]);

  return null;
}

export function BaseMap({
  region = "india",
  heightClass = "h-[480px]",
  points = [],
}: {
  region?: MapRegionKey;
  heightClass?: string;
  points?: MapPoint[];
}) {
  const initial = MAP_REGIONS[region];

  return (
    <div
      className={`relative w-full overflow-hidden border border-surface-line ${heightClass}`}
    >
      <MapContainer
        center={initial.center}
        zoom={initial.zoom}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RegionController region={region} points={points} />
        {points.map((point) => {
          const color = getSeverityColor(point.severity);
          return (
            <CircleMarker
              key={point.id}
              center={[point.latitude, point.longitude]}
              radius={point.severity.toLowerCase().includes("fatal") ? 7 : 5}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: 0.72,
                weight: 1.5,
              }}
            >
              <Popup>
                <div className="space-y-1 text-xs text-navy-900">
                  <p className="font-semibold">
                    {point.label ?? point.district ?? point.state}
                  </p>
                  <p className="text-navy-600">
                    {point.district ? `${point.district}, ` : ""}
                    {point.state} ({point.year})
                  </p>
                  <p className="capitalize">Severity: {point.severity}</p>
                  <p>
                    Fatalities: {point.fatalities} &middot; Injuries:{" "}
                    {point.injuries}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
