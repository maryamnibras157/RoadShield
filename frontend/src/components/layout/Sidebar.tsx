import { X } from "lucide-react";
import { NavLink } from "react-router-dom";
import { SIDEBAR_NAV_ITEMS } from "../../config/navigation";
import { cn } from "../../lib/cn";
import { BrandMark } from "./BrandMark";

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-navy-950/35 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-surface-line bg-surface transition-transform duration-200 lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-surface-line px-5">
          <div className="flex items-center gap-3">
            <BrandMark className="h-7 w-7 shrink-0" />
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-[0.08em] text-navy-900">
                ROADSHIELD
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-navy-500">
                Road Safety Intel
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1 text-navy-600 hover:bg-surface-subtle lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto px-3 py-4"
        >
          <p className="mb-2 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-navy-500">
            Navigation
          </p>
          <ul className="space-y-0.5">
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      cn(
                        "group flex items-start gap-3 border-l-2 px-3 py-2.5 transition-colors",
                        isActive
                          ? "border-accent bg-accent-soft text-navy-900"
                          : "border-transparent text-navy-700 hover:bg-surface-subtle hover:text-navy-900",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            isActive
                              ? "text-accent"
                              : "text-navy-500 group-hover:text-navy-800",
                          )}
                        />
                        <div className="min-w-0">
                          <span className="block text-sm font-medium leading-tight">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-tight text-navy-500">
                            {item.description}
                          </span>
                        </div>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-surface-line px-5 py-4">
          <div className="lane-divider mb-3" aria-hidden="true" />
          <p className="text-[11px] font-medium text-navy-700">
            Geographic Focus
          </p>
          <p className="mt-0.5 text-xs text-navy-500">
            India &mdash; Tamil Nadu detail
          </p>
          <div className="mt-3 space-y-1 text-[11px] text-navy-600">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 bg-severity-moderate" />
              <span>Moderate severity</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 bg-severity-high" />
              <span>High / fatal severity</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
