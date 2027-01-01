import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchComparison } from "../../services/analysis";
import type {
  AnalysisFiltersResponse,
  CompareType,
  ComparisonResponse,
  DataLevel,
} from "../../types/api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

export function CompareTab({
  dataLevel,
  filterOptions,
  country,
  state,
}: {
  dataLevel: DataLevel;
  filterOptions: AnalysisFiltersResponse | null;
  country: string;
  state: string;
}) {
  const [compareType, setCompareType] = useState<CompareType>("year");
  const [valueA, setValueA] = useState("");
  const [valueB, setValueB] = useState("");
  const [result, setResult] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => {
    if (!filterOptions) return [];
    if (compareType === "year") return filterOptions.years.map(String);
    if (compareType === "district") return filterOptions.districts;
    return filterOptions.categories;
  }, [compareType, filterOptions]);

  useEffect(() => {
    setValueA(candidates[0] ?? "");
    setValueB(candidates[1] ?? candidates[0] ?? "");
    setResult(null);
    setError(null);
  }, [compareType, dataLevel, candidates]);

  async function runComparison() {
    if (!valueA || !valueB) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetchComparison({
        dataLevel,
        compareType,
        valueA,
        valueB,
        country,
        state,
      });
      setResult(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to run comparison.",
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const chartData =
    result?.entity_a && result?.entity_b
      ? [
          {
            metric: "Accidents",
            [result.entity_a.label]: result.entity_a.accidents,
            [result.entity_b.label]: result.entity_b.accidents,
          },
          {
            metric: "Fatalities",
            [result.entity_a.label]: result.entity_a.fatalities,
            [result.entity_b.label]: result.entity_b.fatalities,
          },
          {
            metric: "Injuries",
            [result.entity_a.label]: result.entity_a.injuries,
            [result.entity_b.label]: result.entity_b.injuries,
          },
        ]
      : [];

  return (
    <div className="space-y-5">
      <Panel>
        <PanelHeader
          title="Comparative Analysis"
          subtitle="Compare two years, districts, or accident categories strictly within the same data level."
        />
        <PanelBody className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[150px]">
              <label
                htmlFor="compare-type"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                Compare by
              </label>
              <select
                id="compare-type"
                value={compareType}
                onChange={(e) => setCompareType(e.target.value as CompareType)}
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="year">Years</option>
                <option value="district">Districts</option>
                <option value="category">Accident categories</option>
              </select>
            </div>

            <div className="min-w-[160px] flex-1">
              <label
                htmlFor="compare-a"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                Selection A
              </label>
              <select
                id="compare-a"
                value={valueA}
                disabled={candidates.length === 0}
                onChange={(e) => setValueA(e.target.value)}
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-surface-subtle disabled:text-navy-500"
              >
                {candidates.length === 0 ? (
                  <option value="">No verified options</option>
                ) : (
                  candidates.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="min-w-[160px] flex-1">
              <label
                htmlFor="compare-b"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
              >
                Selection B
              </label>
              <select
                id="compare-b"
                value={valueB}
                disabled={candidates.length === 0}
                onChange={(e) => setValueB(e.target.value)}
                className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-surface-subtle disabled:text-navy-500"
              >
                {candidates.length === 0 ? (
                  <option value="">No verified options</option>
                ) : (
                  candidates.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))
                )}
              </select>
            </div>

            <Button
              variant="primary"
              disabled={loading || !valueA || !valueB}
              onClick={() => void runComparison()}
              className="h-[38px]"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Comparing...
                </>
              ) : (
                "Compare"
              )}
            </Button>
          </div>

          {error ? (
            <Alert tone="warning" title="Comparison failed">
              {error}
            </Alert>
          ) : null}

          {!result && candidates.length === 0 ? (
            <DataState
              variant="empty"
              title="No verified options to compare yet"
              description="Load authentic records for this data level to compare years, districts, or accident categories."
            />
          ) : result && !result.data_available ? (
            <Alert tone="info" title="No verified comparison available">
              {result.message}
            </Alert>
          ) : result?.entity_a && result?.entity_b ? (
            <div className="space-y-4 pt-2">
              {result.summary_text ? (
                <Alert tone="info" title="Comparison summary">
                  {result.summary_text}
                </Alert>
              ) : null}

              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="metric" tick={{ fill: "#4F6278", fontSize: 12 }} tickLine={false} />
                    <YAxis tick={{ fill: "#4F6278", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #D7DEE6", fontSize: "12px" }} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey={result.entity_a.label} fill="#1D4E89" maxBarSize={48} />
                    <Bar dataKey={result.entity_b.label} fill="#C25E00" maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}
        </PanelBody>
      </Panel>
    </div>
  );
}
