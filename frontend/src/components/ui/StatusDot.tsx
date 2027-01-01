import { cn } from "../../lib/cn";

export type StatusTone = "ok" | "moderate" | "high" | "neutral" | "blue";

const dotColors: Record<StatusTone, string> = {
  ok: "bg-status-ok",
  moderate: "bg-severity-moderate",
  high: "bg-severity-high",
  neutral: "bg-navy-500",
  blue: "bg-accent",
};

export function StatusDot({
  tone = "neutral",
  className,
}: {
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block h-2 w-2 rounded-full", dotColors[tone], className)}
    />
  );
}
