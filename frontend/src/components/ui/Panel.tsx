import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface PanelProps {
  children: ReactNode;
  className?: string;
}

export function Panel({ children, className }: PanelProps) {
  return (
    <div
      className={cn(
        "border border-surface-line bg-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-surface-line px-5 py-4",
        className,
      )}
    >
      <div>
        <h2 className="text-sm font-semibold tracking-tight text-navy-900">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-navy-600">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PanelBody({ children, className }: PanelProps) {
  return <div className={cn("p-5", className)}>{children}</div>;
}
