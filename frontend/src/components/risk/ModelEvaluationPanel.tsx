import type { ModelEvaluationSummary } from "../../types/api";
import { DataState } from "../ui/DataState";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";

function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function ModelEvaluationPanel({
  evaluation,
}: {
  evaluation: ModelEvaluationSummary | null;
}) {
  if (!evaluation) {
    return (
      <Panel>
        <PanelHeader
          title="Predictive Model Evaluation"
          subtitle="Scikit-learn metrics (Accuracy, Precision, Recall, F1-score, Confusion Matrix)"
        />
        <PanelBody>
          <DataState
            variant="empty"
            title="No trained model evaluation available yet"
            description="Model metrics are never fabricated. Accuracy, precision, recall, F1-score, and the confusion matrix will appear here only after a Scikit-learn model is trained and evaluated on clean, verified accident records."
          />
        </PanelBody>
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelHeader
        title={`Predictive Model Evaluation — ${evaluation.model_name}`}
        subtitle={`Task: ${evaluation.task_type} · Trained ${new Date(evaluation.trained_at).toLocaleDateString("en-IN")}`}
      />
      <PanelBody className="space-y-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Accuracy", value: formatPct(evaluation.accuracy) },
            { label: "Precision (weighted)", value: formatPct(evaluation.precision_weighted) },
            { label: "Recall (weighted)", value: formatPct(evaluation.recall_weighted) },
            { label: "F1-score (weighted)", value: formatPct(evaluation.f1_weighted) },
          ].map((metric) => (
            <div key={metric.label} className="border border-surface-line bg-surface-canvas p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                {metric.label}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-navy-900">
                {metric.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 text-xs text-navy-700 lg:grid-cols-2">
          <div className="border-l-2 border-accent pl-3">
            <p className="font-semibold text-navy-900">Training methodology</p>
            <p className="mt-1 leading-relaxed">{evaluation.training_methodology}</p>
          </div>
          <div className="border-l-2 border-navy-900 pl-3">
            <p className="font-semibold text-navy-900">Testing methodology</p>
            <p className="mt-1 leading-relaxed">{evaluation.testing_methodology}</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-600">
            Confusion Matrix (Actual rows × Predicted columns)
          </p>
          <div className="overflow-x-auto border border-surface-line">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-line bg-surface-canvas text-navy-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Actual \ Predicted</th>
                  {evaluation.confusion_labels.map((label) => (
                    <th key={label} className="px-4 py-2.5 text-right font-medium capitalize">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-line">
                {evaluation.confusion_matrix.map((row, rowIdx) => (
                  <tr key={evaluation.confusion_labels[rowIdx]}>
                    <td className="px-4 py-2.5 font-medium capitalize text-navy-900">
                      {evaluation.confusion_labels[rowIdx]}
                    </td>
                    {row.map((cell, colIdx) => (
                      <td
                        key={`${rowIdx}-${colIdx}`}
                        className={`px-4 py-2.5 text-right font-mono ${
                          rowIdx === colIdx
                            ? "bg-accent-soft font-semibold text-navy-900"
                            : "text-navy-600"
                        }`}
                      >
                        {cell.toLocaleString("en-IN")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
