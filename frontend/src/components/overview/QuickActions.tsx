import {
  ArrowRight,
  BarChart3,
  FileText,
  Map,
  ShieldAlert,
} from "lucide-react";
import { Link } from "react-router-dom";

const actions = [
  {
    to: "/accident-map",
    label: "Explore Accident Map",
    description: "Inspect verified locations and severity layers.",
    icon: Map,
  },
  {
    to: "/accident-analysis",
    label: "Analyse Accident Trends",
    description: "Review time patterns and contributing factors.",
    icon: BarChart3,
  },
  {
    to: "/risk-analysis",
    label: "View Risk Analysis",
    description: "Examine recurring corridors and high-risk zones.",
    icon: ShieldAlert,
  },
  {
    to: "/reports",
    label: "Generate Reports",
    description: "Prepare clear PDF safety summaries.",
    icon: FileText,
  },
];

export function QuickActions() {
  return (
    <section aria-label="Quick actions" className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-600">
        Quick Actions
      </h2>
      <div className="grid grid-cols-1 divide-y divide-surface-line border border-surface-line bg-surface sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {actions.map((action, idx) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className={`group flex flex-col justify-between p-5 transition-colors hover:bg-surface-canvas ${
                idx >= 2 ? "sm:border-t sm:border-surface-line lg:border-t-0" : ""
              } ${idx % 2 === 1 ? "sm:border-l sm:border-surface-line lg:border-l-0" : ""}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-accent" />
                  <ArrowRight className="h-4 w-4 text-navy-400 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
                <p className="mt-3 text-sm font-semibold text-navy-900">
                  {action.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-navy-600">
                  {action.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
