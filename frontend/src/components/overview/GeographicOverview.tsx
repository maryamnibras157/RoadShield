import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { MapPoint } from "../../types/api";
import { BaseMap, type MapRegionKey } from "../map/BaseMap";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function GeographicOverview({
  points,
  region,
}: {
  points: MapPoint[];
  region: MapRegionKey;
}) {
  return (
    <section aria-label="Geographic overview">
      <Panel>
        <PanelHeader
          title="Geographic Overview"
          subtitle={
            points.length > 0
              ? `Showing ${points.length.toLocaleString("en-IN")} verified geocoded accident location(s).`
              : "No verified accident coordinates loaded for the selected filters. Showing OpenStreetMap base view only."
          }
          action={
            <Link to="/accident-map">
              <Button size="sm" variant="secondary">
                Open Accident Map
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          }
        />
        <PanelBody className="space-y-3">
          <BaseMap region={region} heightClass="h-[380px]" points={points} />
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-navy-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-accent" aria-hidden="true" />
                Minor / property damage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 bg-severity-moderate"
                  aria-hidden="true"
                />
                Injury / moderate
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 bg-severity-high"
                  aria-hidden="true"
                />
                Fatal / high severity
              </span>
            </div>
            <span className="font-mono text-[11px] text-navy-500">
              CRS: EPSG:4326
            </span>
          </div>
        </PanelBody>
      </Panel>
    </section>
  );
}
