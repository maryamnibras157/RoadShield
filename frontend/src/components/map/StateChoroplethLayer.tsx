import { useMemo } from "react";
import type { GeoJsonObject } from "geojson";
import type { Layer, PathOptions } from "leaflet";
import { GeoJSON } from "react-leaflet";
import type {
  StateChoroplethProperties,
  StateChoroplethResponse,
} from "../../types/api";

export const CHOROPLETH_PALETTE = [
  "#DBEAFE", // Class 1 (lowest)
  "#93C5FD", // Class 2
  "#3B82F6", // Class 3
  "#EA580C", // Class 4
  "#B42318", // Class 5 (highest)
] as const;

export const CHOROPLETH_NULL_COLOR = "#CBD5E1";

export function getChoroplethColor(
  value: number | null,
  breaks: number[],
): string {
  if (value === null) return CHOROPLETH_NULL_COLOR;
  if (breaks.length === 0) return CHOROPLETH_PALETTE[0];
  for (let i = 0; i < breaks.length; i += 1) {
    if (value <= breaks[i]) {
      return CHOROPLETH_PALETTE[Math.min(i, CHOROPLETH_PALETTE.length - 1)];
    }
  }
  return CHOROPLETH_PALETTE[CHOROPLETH_PALETTE.length - 1];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function StateChoroplethLayer({
  choropleth,
  selectedState,
  onSelectState,
}: {
  choropleth: StateChoroplethResponse;
  selectedState: string | null;
  onSelectState: (state: string) => void;
}) {
  const collection = useMemo(
    () =>
      ({
        type: "FeatureCollection",
        features: choropleth.features,
      }) as unknown as GeoJsonObject,
    [choropleth.features],
  );

  // Key includes year and selectedState so Leaflet refreshes styles cleanly on switch
  const layerKey = `${choropleth.year}-${selectedState ?? "none"}`;

  return (
    <GeoJSON
      key={layerKey}
      data={collection}
      style={(feature): PathOptions => {
        const props = feature?.properties as StateChoroplethProperties | undefined;
        const isSelected = Boolean(
          props && selectedState && props.canonical_state === selectedState,
        );
        return {
          fillColor: getChoroplethColor(
            props?.total_accidents ?? null,
            choropleth.color_breaks,
          ),
          fillOpacity: isSelected ? 0.82 : 0.62,
          color: isSelected ? "#0F1F33" : "#475569",
          weight: isSelected ? 2.5 : 0.9,
        };
      }}
      onEachFeature={(feature, layer: Layer) => {
        const props = feature.properties as StateChoroplethProperties | undefined;
        if (!props) return;
        const countLabel =
          props.total_accidents === null
            ? "N/A"
            : props.total_accidents.toLocaleString("en-IN");
        const rankLabel =
          props.rank === null
            ? ""
            : ` &middot; Rank #${props.rank}${
                props.rank_basis === "morth_official" ? " (Official)" : " (Derived)"
              }`;
        layer.bindTooltip(
          `<div style="font-size:12px;line-height:1.35;">` +
            `<strong>${escapeHtml(props.canonical_state)}</strong><br/>` +
            `${props.year}: <strong>${countLabel}</strong> accidents${rankLabel}<br/>` +
            `<span style="font-size:10px;color:#4F6278;">Aggregated State/UT total &middot; Click for 2021–2024 history</span>` +
            `</div>`,
          { sticky: true, direction: "top" },
        );
        layer.on({
          click: () => onSelectState(props.canonical_state),
        });
      }}
    />
  );
}
