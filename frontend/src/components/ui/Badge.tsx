import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type BadgeTone = "neutral" | "blue" | "ok" | "moderate" | "high";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-surface-subtle text-navy-700 border-surface-line",
  blue: "bg-accent-soft text-accent border-[#C7DCEF]",
  ok: "bg-status-ok-bg text-status-ok border-status-ok-border",
  moderate:
    "bg-severity-moderate-bg text-severity-moderate border-severity-moderate-border",
  high: "bg-severity-high-bg text-severity-high border-severity-high-border",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        toneStyles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
