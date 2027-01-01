import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DataReadinessPanel } from "../components/risk/DataReadinessPanel";
import { ModelEvaluationPanel } from "../components/risk/ModelEvaluationPanel";
import { Alert } from "../components/ui/Alert";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { DataState } from "../components/ui/DataState";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";
import { fetchRiskAnalysis } from "../services/risk";
import type { RiskAnalysisResponse, RiskBand } from "../types/api";

const BAND_COLORS: Record<RiskBand, string> = {
  high: "#B42318",
  moderate: "#C25E00",
  lower: "#1D4E89",
};

const BAND_TONES: Record<RiskBand, BadgeTone> = {
  high: "high",
  moderate: "moderate",
  lower: "blue",
};

export function RiskAnalysisPage() {
  const [data, setData] = useState<RiskAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRisk = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchRiskAnalysis();
      setData(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load risk analysis from the backend API.",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRisk();
  }, [loadRisk]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Hotspot & ML Intelligence"
        title="Risk Analysis"
        description="Examine historical accident concentration, inspect pre-training data readiness, and view verified Scikit-learn model evaluations when available."
        actions={
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void loadRisk()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />

      <Alert
        tone="info"
        title="Important distinction: Historical concentration is not future prediction"
      >
        Historical hotspots and severity-weighted concentration scores summarize
        past reported accidents only. They must never be read as guaranteed
        predictions of future collisions.
      </Alert>

      {error ? (
        <Alert tone="warning" title="Risk analysis could not be loaded">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" onClick={() => void loadRisk()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : loading ? (
        <DataState
          variant="loading"
          title="Checking data readiness and risk patterns"
          description="Auditing verified incident-level records and checking for persisted model evaluations."
        />
      ) : data ? (
        <>
          <DataReadinessPanel readiness={data.readiness} />

          <ModelEvaluationPanel evaluation={data.model_evaluation} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Geographic risk distribution (historical)"
                subtitle="Severity-weighted past accident concentration index (0–100)."
              />
              <PanelBody>
                {data.geographic_risk.length === 0 ? (
                  <DataState
                    variant="empty"
                    title="No historical risk distribution available"
                    description="Load verified incident-level accident records to compute past concentration scores."
                  />
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.geographic_risk}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" domain={[0, 100]} tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} />
                        <YAxis type="category" dataKey="location" width={120} tick={{ fill: "#34475E", fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                        <Bar dataKey="historical_concentration_score" name="Historical Index" maxBarSize={22}>
                          {data.geographic_risk.map((item) => (
                            <Cell key={item.location} fill={BAND_COLORS[item.historical_band]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title="Historical risk patterns"
                subtitle="Past annual fatalities and fatal share (%) across verified records."
              />
              <PanelBody>
                {data.historical_patterns.length === 0 ? (
                  <DataState
                    variant="empty"
                    title="No historical trend records available"
                    description="Annual risk patterns appear once verified multi-year records exist."
                  />
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data.historical_patterns}>
                        <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="year" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} />
                        <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                        <Line type="monotone" dataKey="fatalities" name="Fatalities" stroke="#B42318" strokeWidth={2.2} dot={{ r: 3.5 }} />
                        <Line type="monotone" dataKey="fatal_share_pct" name="Fatal share (%)" stroke="#C25E00" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </PanelBody>
            </Panel>
          </div>

          <Panel>
            <PanelHeader
              title="High-priority areas"
              subtitle="Verified hotspot zones or highest historical concentration locations (not future guarantees)."
            />
            {data.high_priority_areas.length === 0 ? (
              <PanelBody>
                <p className="text-sm text-navy-600">
                  No high-priority areas identified yet because no verified
                  incident records or hotspot zones are currently loaded.
                </p>
              </PanelBody>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-surface-line bg-surface-canvas text-xs uppercase tracking-wider text-navy-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">ID</th>
                      <th className="px-5 py-3 font-medium">Location</th>
                      <th className="px-5 py-3 font-medium">Basis</th>
                      <th className="px-5 py-3 text-right font-medium">Records</th>
                      <th className="px-5 py-3 font-medium">Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-line">
                    {data.high_priority_areas.map((area) => (
                      <tr key={area.identifier}>
                        <td className="px-5 py-3 font-mono text-xs text-navy-700">
                          {area.identifier}
                        </td>
                        <td className="px-5 py-3 font-medium text-navy-900">
                          {area.label}
                          <span className="block text-xs font-normal text-navy-500">
                            {area.district ? `${area.district}, ` : ""}
                            {area.state}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <Badge tone={area.basis === "identified_hotspot" ? BAND_TONES.high : BAND_TONES.moderate}>
                            {area.basis === "identified_hotspot"
                              ? "Verified hotspot"
                              : "Historical concentration"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-navy-900">
                          {area.verified_records.toLocaleString("en-IN")}
                        </td>
                        <td className="px-5 py-3 text-xs text-navy-600">
                          {area.method}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader title="Risk classification methodology" />
              <PanelBody>
                <ol className="list-decimal space-y-2.5 pl-4 text-sm leading-relaxed text-navy-700">
                  {data.methodology_steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader title="Model & data limitations" />
              <PanelBody>
                <ul className="list-disc space-y-2.5 pl-4 text-sm leading-relaxed text-navy-700">
                  {data.limitations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </PanelBody>
            </Panel>
          </div>
        </>
      ) : null}
    </motion.div>
  );
}
