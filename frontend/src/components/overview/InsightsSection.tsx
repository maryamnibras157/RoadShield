import type { InsightItem } from "../../types/api";
import { Badge, type BadgeTone } from "../ui/Badge";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

const EMPTY_MESSAGE = "No verified data available for the selected filters.";

const categoryMeta: Record<
  InsightItem["category"],
  { label: string; tone: BadgeTone }
> = {
  trend: { label: "Trend", tone: "blue" },
  severity: { label: "Severity", tone: "high" },
  geography: { label: "Geography", tone: "moderate" },
  distribution: { label: "Distribution", tone: "neutral" },
};

export function InsightsSection({ insights }: { insights: InsightItem[] }) {
  return (
    <section aria-label="Road Safety Insights">
      <Panel>
        <PanelHeader
          title="Road Safety Insights"
          subtitle="Analytical observations derived strictly from verified historical records."
        />
        {insights.length === 0 ? (
          <PanelBody>
            <div className="border border-dashed border-surface-line bg-surface-canvas px-6 py-8 text-center">
              <p className="text-sm font-medium text-navy-800">{EMPTY_MESSAGE}</p>
              <p className="mt-1 text-xs leading-relaxed text-navy-500">
                RoadShield does not generate speculative insights. Observations
                appear only when sufficient verified records exist to support
                them.
              </p>
            </div>
          </PanelBody>
        ) : (
          <div className="divide-y divide-surface-line">
            {insights.map((insight, index) => {
              const meta = categoryMeta[insight.category];
              return (
                <div
                  key={`${insight.category}-${index}`}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <h3 className="text-sm font-semibold text-navy-900">
                        {insight.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-navy-600">
                      {insight.description}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-[11px] text-navy-500 sm:text-right">
                    {insight.evidence}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </section>
  );
}
