import { Link } from "react-router-dom";
import { ArrowRight, Loader2, X } from "lucide-react";
import type {
  AccidentMapPoint,
  BlackspotSummaryResponse,
  HotspotFeature,
  MapDataResponse,
  StateChoroplethResponse,
  StateDetailResponse,
} from "../../types/api";
import { Badge, type BadgeTone } from "../ui/Badge";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";
import {
  CHOROPLETH_NULL_COLOR,
  CHOROPLETH_PALETTE,
} from "./StateChoroplethLayer";

function severityBadgeTone(severity: string): BadgeTone {
  const s = severity.toLowerCase();
  if (s.includes("fatal")) return "high";
  if (s.includes("injur") || s.includes("moderate") || s.includes("grievous")) {
    return "moderate";
  }
  return "blue";
}

function formatDate(iso: string | null, year: number): string {
  if (!iso) return String(year);
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return String(year);
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function fmtStatInt(value: number | null): string {
  if (value === null) return "N/A";
  return value.toLocaleString("en-IN");
}

function fmtStatFloat(value: number | null, digits = 1): string {
  if (value === null) return "N/A";
  return value.toFixed(digits);
}

function formatBreakLabel(breaks: number[], idx: number, minVal: number | null): string {
  const fmt = (n: number) => n.toLocaleString("en-IN");
  const upper = breaks[idx];
  if (idx === 0) {
    return minVal !== null ? `${fmt(minVal)} – ${fmt(upper)}` : `≤ ${fmt(upper)}`;
  }
  const prev = breaks[idx - 1];
  return `${fmt(prev + 1)} – ${fmt(upper)}`;
}

export function MapDetailPanel({
  mapData,
  blackspotRef = null,
  choropleth = null,
  showChoropleth = false,
  selectedState = null,
  stateDetail = null,
  stateDetailLoading = false,
  stateDetailError = null,
  selectedPoint,
  selectedHotspot,
  onClearSelection,
}: {
  mapData: MapDataResponse | null;
  blackspotRef?: BlackspotSummaryResponse | null;
  choropleth?: StateChoroplethResponse | null;
  showChoropleth?: boolean;
  selectedState?: string | null;
  stateDetail?: StateDetailResponse | null;
  stateDetailLoading?: boolean;
  stateDetailError?: string | null;
  selectedPoint: AccidentMapPoint | null;
  selectedHotspot: HotspotFeature | null;
  onClearSelection: () => void;
}) {
  if (selectedPoint) {
    return (
      <Panel className="h-fit">
        <PanelHeader
          title="Accident Record Details"
          subtitle="Verified geocoded location"
          action={
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Close accident details"
              className="p-1 text-navy-500 hover:bg-surface-subtle hover:text-navy-900"
            >
              <X className="h-4 w-4" />
            </button>
          }
        />
        <PanelBody className="space-y-4 text-sm">
          <div>
            <Badge tone={severityBadgeTone(selectedPoint.severity)}>
              {selectedPoint.severity}
            </Badge>
            <h3 className="mt-2 text-base font-semibold text-navy-900">
              {selectedPoint.location_label ??
                selectedPoint.district ??
                selectedPoint.state}
            </h3>
            <p className="mt-0.5 text-xs text-navy-600">
              {[selectedPoint.district, selectedPoint.state, selectedPoint.country]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>

          <dl className="space-y-2.5 border-t border-surface-line pt-3 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Date / Year</dt>
              <dd className="font-medium text-navy-900">
                {formatDate(selectedPoint.occurred_at, selectedPoint.year)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Fatalities</dt>
              <dd className="font-mono font-medium text-severity-high">
                {selectedPoint.fatalities}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Injuries</dt>
              <dd className="font-mono font-medium text-severity-moderate">
                {selectedPoint.injuries}
              </dd>
            </div>
            {selectedPoint.category ? (
              <div className="flex justify-between gap-3">
                <dt className="text-navy-500">Category</dt>
                <dd className="text-right font-medium text-navy-900">
                  {selectedPoint.category}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Coordinates</dt>
              <dd className="font-mono text-[11px] text-navy-700">
                {selectedPoint.latitude.toFixed(5)}, {selectedPoint.longitude.toFixed(5)}
              </dd>
            </div>
          </dl>

          <div className="border-t border-surface-line pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Contributing Factors
            </p>
            <p className="mt-1 text-xs leading-relaxed text-navy-700">
              {selectedPoint.contributing_factors ??
                "Not recorded in the verified source file."}
            </p>
          </div>

          <div className="border-t border-surface-line pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Data Source
            </p>
            <p className="mt-1 text-xs font-medium text-navy-900">
              {selectedPoint.source_name}
            </p>
            <p className="text-xs text-navy-600">
              {selectedPoint.source_agency}
              {selectedPoint.publication_year
                ? ` (${selectedPoint.publication_year})`
                : ""}
            </p>
          </div>
        </PanelBody>
      </Panel>
    );
  }

  if (selectedHotspot) {
    const distEntries = Object.entries(selectedHotspot.severity_distribution);
    return (
      <Panel className="h-fit">
        <PanelHeader
          title="Hotspot Details"
          subtitle={selectedHotspot.hotspot_code}
          action={
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Close hotspot details"
              className="p-1 text-navy-500 hover:bg-surface-subtle hover:text-navy-900"
            >
              <X className="h-4 w-4" />
            </button>
          }
        />
        <PanelBody className="space-y-4 text-sm">
          <div>
            <Badge tone="high">Identified Hotspot</Badge>
            <h3 className="mt-2 text-base font-semibold text-navy-900">
              {selectedHotspot.label}
            </h3>
            <p className="mt-0.5 text-xs text-navy-600">
              {[selectedHotspot.district, selectedHotspot.state, selectedHotspot.country]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>

          <dl className="space-y-2.5 border-t border-surface-line pt-3 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Hotspot Identifier</dt>
              <dd className="font-mono font-semibold text-navy-900">
                {selectedHotspot.hotspot_code}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Verified Records</dt>
              <dd className="font-mono font-semibold text-navy-900">
                {selectedHotspot.accident_count.toLocaleString("en-IN")}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-navy-500">Analysis Period</dt>
              <dd className="font-medium text-navy-900">
                {selectedHotspot.analysis_period ??
                  (selectedHotspot.year ? String(selectedHotspot.year) : "Not specified")}
              </dd>
            </div>
          </dl>

          <div className="border-t border-surface-line pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Severity Distribution
            </p>
            {distEntries.length > 0 ? (
              <ul className="mt-2 space-y-1.5 text-xs">
                {distEntries.map(([sev, count]) => (
                  <li key={sev} className="flex items-center justify-between">
                    <span className="capitalize text-navy-700">{sev}</span>
                    <span className="font-mono text-navy-900">
                      {count.toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-navy-500">
                Detailed severity breakdown not recorded.
              </p>
            )}
          </div>

          <div className="border-t border-surface-line pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Identification Method
            </p>
            <p className="mt-1 text-xs leading-relaxed text-navy-700">
              {selectedHotspot.method ?? "Not documented in dataset metadata."}
            </p>
          </div>

          <div className="border-t border-surface-line pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Data Source
            </p>
            <p className="mt-1 text-xs font-medium text-navy-900">
              {selectedHotspot.source_name}
            </p>
            <p className="text-xs text-navy-600">
              {selectedHotspot.source_agency}
            </p>
          </div>
        </PanelBody>
      </Panel>
    );
  }

  if (selectedState) {
    const featureProps = choropleth?.features.find(
      (f) => f.properties.canonical_state === selectedState,
    )?.properties;
    const records = stateDetail
      ? [...stateDetail.records].sort((a, b) => a.year - b.year)
      : [];

    return (
      <Panel className="h-fit">
        <PanelHeader
          title={selectedState}
          subtitle={
            featureProps?.iso_code
              ? `State/UT Annual Statistics (${featureProps.iso_code})`
              : "State/UT Annual Statistics (2021–2024)"
          }
          action={
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Close state details"
              className="p-1 text-navy-500 hover:bg-surface-subtle hover:text-navy-900"
            >
              <X className="h-4 w-4" />
            </button>
          }
        />
        <PanelBody className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="blue">Aggregated Data (2021–2024)</Badge>
            {featureProps?.rank !== null && featureProps?.rank !== undefined ? (
              <Badge
                tone={
                  featureProps.rank_basis === "morth_official" ? "ok" : "neutral"
                }
              >
                {featureProps.year} Rank #{featureProps.rank} ·{" "}
                {featureProps.rank_basis === "morth_official"
                  ? "Official MoRTH"
                  : "Derived"}
              </Badge>
            ) : null}
          </div>

          {stateDetailLoading ? (
            <div className="flex items-center gap-2 py-4 text-navy-600">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              <span>Loading 2021–2024 history...</span>
            </div>
          ) : stateDetailError ? (
            <p className="border border-severity-moderate/40 bg-surface-canvas p-2.5 text-navy-700">
              {stateDetailError}
            </p>
          ) : records.length === 0 ? (
            <p className="text-navy-500">
              No historical annual statistics available for this State/UT.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-navy-500">
                Historical Annual Totals &amp; Rates
              </p>
              <div className="divide-y divide-surface-line border border-surface-line">
                {records.map((rec) => {
                  const yrKey = String(rec.year);
                  const yrRank =
                    featureProps?.rank_by_year?.[yrKey] ?? rec.national_rank;
                  const yrBasis = choropleth?.rank_basis_by_year?.[yrKey];
                  const isOfficial = yrBasis === "morth_official";
                  const isActiveYear = choropleth?.year === rec.year;

                  return (
                    <div
                      key={rec.year}
                      className={`p-2.5 ${
                        isActiveYear ? "bg-accent-soft/60" : "bg-surface"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-navy-900">
                          {rec.year}
                          {isActiveYear ? " (selected)" : ""}
                        </span>
                        <span className="font-mono text-xs font-semibold text-navy-900">
                          {fmtStatInt(rec.total_accidents)}
                        </span>
                      </div>
                      <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                        <div className="flex justify-between gap-1">
                          <dt className="text-navy-500">Rank</dt>
                          <dd className="font-mono text-navy-800">
                            {yrRank !== null && yrRank !== undefined
                              ? `#${yrRank} ${isOfficial ? "(O)" : "(D)"}`
                              : "N/A"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-1">
                          <dt className="text-navy-500">Share</dt>
                          <dd className="font-mono text-navy-800">
                            {rec.share_of_total_pct !== null
                              ? `${fmtStatFloat(rec.share_of_total_pct, 2)}%`
                              : "N/A"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-1">
                          <dt className="text-navy-500">/1L pop.</dt>
                          <dd className="font-mono text-navy-800">
                            {fmtStatFloat(rec.accidents_per_lakh_population, 1)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-1">
                          <dt className="text-navy-500">/10k veh.</dt>
                          <dd className="font-mono text-navy-800">
                            {fmtStatFloat(rec.accidents_per_10k_vehicles, 1)}
                          </dd>
                        </div>
                        <div className="col-span-2 flex justify-between gap-1">
                          <dt className="text-navy-500">/10k km roads</dt>
                          <dd className="font-mono text-navy-800">
                            {rec.accidents_per_10k_km_roads !== null ? (
                              <>
                                {fmtStatFloat(rec.accidents_per_10k_km_roads, 1)}
                                {rec.roads_rate_is_provisional ? (
                                  <span
                                    title="Provisional MoRTH 2022 value"
                                    aria-label="Provisional value"
                                    className="ml-1 font-semibold text-severity-moderate"
                                  >
                                    (P)
                                  </span>
                                ) : null}
                              </>
                            ) : (
                              "N/A"
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>

              <p className="text-[10px] leading-relaxed text-navy-500">
                (O) Official MoRTH rank (2024) · (D) Derived rank from total
                accidents (2021–2023) · (P) Provisional road-length rate (2022).
                Fatalities, injuries, and GPS coordinates are not included in
                this dataset.
              </p>
            </div>
          )}

          {stateDetail?.source || choropleth?.source ? (
            <div className="space-y-1 border-t border-surface-line pt-3 text-[11px] text-navy-600">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-navy-500">
                Data Attribution
              </p>
              <p className="font-medium text-navy-900">
                {(stateDetail?.source ?? choropleth?.source)?.name}
              </p>
              <p>{(stateDetail?.source ?? choropleth?.source)?.source_agency}</p>
              {(stateDetail?.source ?? choropleth?.source)?.source_url ? (
                <a
                  href={(stateDetail?.source ?? choropleth?.source)?.source_url ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-accent hover:underline"
                >
                  Official source link
                </a>
              ) : (
                <p className="text-navy-500">Source URL not listed in metadata.</p>
              )}
              {choropleth ? (
                <p className="pt-1 text-[10px] text-navy-500">
                  Boundaries: {choropleth.boundary_license} — non-authoritative
                  visualization layer.
                </p>
              ) : null}
            </div>
          ) : null}
        </PanelBody>
      </Panel>
    );
  }

  return (
    <Panel className="h-fit">
      <PanelHeader
        title="Map Legend & Summary"
        subtitle={
          showChoropleth && choropleth
            ? "Click any State/UT polygon for 2021–2024 history"
            : "Click any marker or hotspot to inspect details"
        }
      />
      <PanelBody className="space-y-4">
        {showChoropleth && choropleth ? (
          <>
            <div className="space-y-2 text-xs text-navy-700">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-accent">
                {choropleth.label}
              </p>
              <p className="text-[11px] text-navy-600">
                Showing year{" "}
                <span className="font-mono font-semibold text-navy-900">
                  {choropleth.year}
                </span>
                {choropleth.national_total_accidents !== null
                  ? ` · National total: ${choropleth.national_total_accidents.toLocaleString("en-IN")}`
                  : ""}
              </p>
              <div className="space-y-1.5 pt-1">
                {choropleth.color_breaks.map((_val, idx) => (
                  <div key={`${choropleth.year}-${idx}`} className="flex items-center gap-2">
                    <span
                      className="h-3 w-4 shrink-0 border border-navy-500/40"
                      style={{
                        backgroundColor:
                          CHOROPLETH_PALETTE[
                            Math.min(idx, CHOROPLETH_PALETTE.length - 1)
                          ],
                      }}
                    />
                    <span className="font-mono text-[11px] text-navy-700">
                      {formatBreakLabel(
                        choropleth.color_breaks,
                        idx,
                        choropleth.min_accidents,
                      )}
                    </span>
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-4 shrink-0 border border-navy-500/40"
                    style={{ backgroundColor: CHOROPLETH_NULL_COLOR }}
                  />
                  <span className="font-mono text-[11px] text-navy-600">
                    N/A (unavailable)
                  </span>
                </div>
              </div>
              <p className="pt-1 text-[10px] leading-relaxed text-navy-500">
                {choropleth.source.name} · Boundaries: geoBoundaries (
                {choropleth.boundary_license}, simplified{" "}
                {choropleth.simplification_tolerance_deg}°). Not authoritative
                legal borders or individual crash locations.
              </p>
            </div>

            <div className="lane-divider" aria-hidden="true" />
          </>
        ) : null}

        <div className="space-y-2.5 text-xs text-navy-700">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-navy-500">
            Incident Severity Indicators
          </p>
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 shrink-0 rounded-full bg-accent" />
            <span>Minor / property damage</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 shrink-0 rounded-full bg-severity-moderate" />
            <span>Injury / moderate severity</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 shrink-0 rounded-full bg-severity-high" />
            <span>Fatal / high severity</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 shrink-0 border-2 border-dashed border-severity-high bg-severity-high/15" />
            <span>Identified hotspot zone</span>
          </div>
        </div>

        <div className="lane-divider" aria-hidden="true" />

        <dl className="space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-navy-500">Exact coordinate records</dt>
            <dd className="font-mono font-medium text-navy-900">
              {mapData ? mapData.exact_coordinate_count.toLocaleString("en-IN") : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-navy-500">District-only records</dt>
            <dd className="font-mono font-medium text-navy-900">
              {mapData ? mapData.district_only_count.toLocaleString("en-IN") : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-navy-500">Identified hotspots</dt>
            <dd className="font-mono font-medium text-navy-900">
              {mapData ? mapData.hotspots.length.toLocaleString("en-IN") : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-navy-500">Density grid cells</dt>
            <dd className="font-mono font-medium text-navy-900">
              {mapData ? mapData.density_cells.length.toLocaleString("en-IN") : "—"}
            </dd>
          </div>
        </dl>

        <div className="lane-divider" aria-hidden="true" />

        <p className="text-[11px] leading-relaxed text-navy-500">
          {mapData?.methodology_note ??
            "Only verified coordinates are plotted. District-level datasets are aggregated separately instead of placing artificial pins."}
        </p>

        {mapData && !mapData.data_available ? (
          <>
            <div className="lane-divider" aria-hidden="true" />
            <div className="space-y-2 text-xs">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-navy-500">
                Non-GPS Reference Data
              </p>
              <p className="text-[11px] leading-relaxed text-navy-600">
                {blackspotRef
                  ? `${blackspotRef.total_records.toLocaleString("en-IN")} official MoRTH blackspot references (${blackspotRef.assessment_period}) use chainage/location text only and have no GPS coordinates.`
                  : "Official MoRTH blackspot references use chainage/location text only and have no GPS coordinates."}
              </p>
              <Link
                to="/official-blackspots"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <span>View Official Blackspots</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </>
        ) : null}
      </PanelBody>
    </Panel>
  );
}
