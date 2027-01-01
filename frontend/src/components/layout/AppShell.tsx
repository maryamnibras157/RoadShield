import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Settings,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ROUTE_META } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import { Sidebar } from "./Sidebar";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const routeInfo = ROUTE_META[location.pathname] ?? {
    title: "RoadShield",
    breadcrumb: "Page",
  };

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleSignOut() {
    setProfileOpen(false);
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-surface-canvas text-navy-900">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-surface-line bg-surface px-4 sm:px-6 lg:px-8">
          {/* Left: mobile menu + breadcrumb + title */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="border border-surface-line p-2 text-navy-700 hover:bg-surface-subtle lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-[11px] text-navy-500 sm:flex">
                <Link to="/" className="hover:text-accent">
                  RoadShield
                </Link>
                <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate font-medium text-navy-700">
                  {routeInfo.breadcrumb}
                </span>
              </nav>
              <p className="truncate text-sm font-semibold leading-tight text-navy-900 sm:text-[15px]">
                {routeInfo.title}
              </p>
            </div>
          </div>

          {/* Right: notifications + user profile */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Notifications popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="flex h-9 w-9 items-center justify-center border border-surface-line bg-surface text-navy-700 transition-colors hover:bg-surface-subtle hover:text-navy-900"
              >
                <Bell className="h-4 w-4" />
              </button>

              {notifOpen ? (
                <div
                  role="dialog"
                  aria-label="Notifications panel"
                  className="absolute right-0 mt-2 w-72 border border-surface-line bg-surface shadow-sm"
                >
                  <div className="border-b border-surface-line px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-navy-800">
                      Notifications
                    </p>
                  </div>
                  <div className="px-4 py-6 text-center">
                    <p className="text-sm font-medium text-navy-800">
                      No new notifications
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-500">
                      System alerts and dataset import updates will appear here
                      when active.
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* User profile dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="User profile menu"
                aria-expanded={profileOpen}
                className="flex items-center gap-2.5 border border-surface-line bg-surface px-2.5 py-1.5 text-left transition-colors hover:bg-surface-subtle"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-navy-900 text-[11px] font-semibold text-white">
                  {getInitials(user?.full_name ?? "User")}
                </span>
                <span className="hidden max-w-[140px] truncate text-xs font-medium text-navy-900 sm:block">
                  {user?.full_name ?? "Signed in user"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-navy-500" />
              </button>

              {profileOpen ? (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 mt-2 w-60 border border-surface-line bg-surface shadow-sm"
                >
                  <div className="border-b border-surface-line px-4 py-3">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {user?.full_name}
                    </p>
                    <p className="truncate text-xs text-navy-500">
                      {user?.email}
                    </p>
                    <p className="mt-1.5 inline-block border border-surface-line bg-surface-canvas px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-navy-700">
                      {user?.role ?? "viewer"}
                    </p>
                  </div>

                  <div className="py-1">
                    <Link
                      to="/settings"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-navy-700 transition-colors hover:bg-surface-subtle hover:text-navy-900"
                    >
                      <Settings className="h-4 w-4 text-navy-500" />
                      System Settings
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-severity-high transition-colors hover:bg-severity-high-bg"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          <Outlet />
        </main>

        <footer className="border-t border-surface-line bg-surface px-4 py-4 text-xs text-navy-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>RoadShield &mdash; Road Safety Intelligence Platform</span>
            <span>Map data &copy; OpenStreetMap contributors</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
