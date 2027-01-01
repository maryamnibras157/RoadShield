import type { ReactNode } from "react";
import { AlertCircle, Database, Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";

export function DataState({
  variant,
  title,
  description,
  action,
  className,
}: {
  variant: "empty" | "loading" | "error";
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center border border-dashed border-surface-line bg-surface-canvas px-6 py-12 text-center",
        className,
      )}
    >
      <div
        className={cn(
          "mb-3 flex h-10 w-10 items-center justify-center border",
          variant === "error"
            ? "border-severity-high-border bg-severity-high-bg text-severity-high"
            : "border-surface-line bg-surface text-navy-600",
        )}
      >
        {variant === "loading" ? (
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        ) : variant === "error" ? (
          <AlertCircle className="h-5 w-5" />
        ) : (
          <Database className="h-5 w-5" />
        )}
      </div>
      <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-navy-600">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
