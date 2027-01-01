import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { Alert } from "../components/ui/Alert";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { DataState } from "../components/ui/DataState";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";
import { fetchRecommendations } from "../services/decision";
import type { DecisionSupportResponse, PriorityLevel } from "../types/api";

const PRIORITY_TONES: Record<PriorityLevel, BadgeTone> = {
  high: "high",
  medium: "moderate",
  low: "blue",
};

const SUPPORTED_CATEGORIES = [
  "Road infrastructure improvements",
  "Traffic management",
  "Road signage improvements",
  "Lighting improvements",
  "Speed management",
  "Public road safety awareness",
];

export function DecisionSupportPage() {
  const [data, setData] = useState<DecisionSupportResponse | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchRecommendations();
      setData(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load road safety recommendations from the backend API.",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations]);

  const items = data?.recommendations ?? [];
  const categoriesPresent = Array.from(new Set(items.map((r) => r.category)));
  const visibleItems =
    activeCategory === "all"
      ? items
      : items.filter((r) => r.category === activeCategory);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Evidence-Based Planning"
        title="Decision Support"
        description="Review where targeted engineering inspections, traffic management, or awareness initiatives may be warranted based on verified findings."
        actions={
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void loadRecommendations()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />

      <Alert tone="info" title="Evidence boundary">
        {data?.evidence_notice ??
          "Recommendations highlight areas warranting field inspection and engineering review based on observed historical records. They do not guarantee future accident reductions."}
      </Alert>

      {error ? (
        <Alert tone="warning" title="Recommendations could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" onClick={() => void loadRecommendations()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : loading ? (
        <DataState
          variant="loading"
          title="Checking verified findings"
          description="Evaluating verified hotspots, fatality ratios, and recorded factor patterns."
        />
      ) : (
        <section aria-label="Recommended Road Safety Actions" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-navy-900">
                Recommended Road Safety Actions
              </h2>
              <p className="mt-0.5 text-sm text-navy-600">
                Structured actions derived strictly from verified historical
                records.
              </p>
            </div>

            {categoriesPresent.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={activeCategory === "all" ? "primary" : "secondary"}
                  onClick={() => setActiveCategory("all")}
                >
                  All ({items.length})
                </Button>
                {categoriesPresent.map((cat) => (
                  <Button
                    key={cat}
                    size="sm"
                    variant={activeCategory === cat ? "primary" : "secondary"}
                    onClick={() => setActiveCategory(cat)}
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>

          {!data?.data_available || visibleItems.length === 0 ? (
            <div className="space-y-5">
              <DataState
                variant="empty"
                title="No recommended actions generated yet"
                description={
                  data?.message ??
                  "No verified data available for the selected filters."
                }
              />
              <Panel>
                <PanelHeader
                  title="Supported recommendation categories"
                  subtitle="Activated automatically once verified analytical findings support them."
                />
                <PanelBody>
                  <ul className="grid grid-cols-1 gap-2 text-sm text-navy-700 sm:grid-cols-2 lg:grid-cols-3">
                    {SUPPORTED_CATEGORIES.map((category) => (
                      <li
                        key={category}
                        className="border-l-2 border-accent bg-surface-canvas px-3 py-2"
                      >
                        {category}
                      </li>
                    ))}
                  </ul>
                </PanelBody>
              </Panel>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleItems.map((rec) => (
                <Panel key={rec.id}>
                  <PanelHeader
                    title={rec.identified_issue}
                    subtitle={rec.category}
                    action={
                      <Badge tone={PRIORITY_TONES[rec.priority_level]}>
                        {rec.priority_level} priority
                      </Badge>
                    }
                  />
                  <PanelBody className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                        Geographic area
                      </p>
                      <p className="mt-1 font-medium text-navy-900">
                        {rec.geographic_area}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                        Supporting data
                      </p>
                      <p className="mt-1 text-navy-800">{rec.supporting_data}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                        Suggested intervention
                      </p>
                      <p className="mt-1 leading-relaxed text-navy-800">
                        {rec.suggested_intervention}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                        Reason for recommendation
                      </p>
                      <p className="mt-1 leading-relaxed text-navy-700">
                        {rec.reason_for_recommendation}
                      </p>
                    </div>
                    <div className="border-t border-surface-line pt-3 md:col-span-2">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                        Data limitations
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-navy-600">
                        {rec.data_limitations}
                      </p>
                    </div>
                  </PanelBody>
                </Panel>
              ))}
            </div>
          )}
        </section>
      )}
    </motion.div>
  );
}
