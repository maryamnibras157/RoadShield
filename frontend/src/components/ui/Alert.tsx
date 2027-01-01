import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type AlertTone = "info" | "success" | "warning" | "error";

const toneConfig: Record<
  AlertTone,
  { container: string; icon: typeof Info; iconColor: string }
> = {
  info: {
    container: "bg-accent-soft border-[#C7DCEF] text-navy-900",
    icon: Info,
    iconColor: "text-accent",
  },
  success: {
    container: "bg-status-ok-bg border-status-ok-border text-navy-900",
    icon: CheckCircle2,
    iconColor: "text-status-ok",
  },
  warning: {
    container:
      "bg-severity-moderate-bg border-severity-moderate-border text-navy-900",
    icon: AlertTriangle,
    iconColor: "text-severity-moderate",
  },
  error: {
    container: "bg-severity-high-bg border-severity-high-border text-navy-900",
    icon: AlertCircle,
    iconColor: "text-severity-high",
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const config = toneConfig[tone];
  const Icon = config.icon;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 border-l-4 border px-4 py-3 text-sm",
        config.container,
        className,
      )}
    >
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", config.iconColor)} />
      <div className="min-w-0 flex-1">
        {title ? (
          <p className="font-semibold leading-snug text-navy-900">{title}</p>
        ) : null}
        <div className={cn("text-navy-700 leading-relaxed", title && "mt-0.5")}>
          {children}
        </div>
      </div>
    </div>
  );
}
