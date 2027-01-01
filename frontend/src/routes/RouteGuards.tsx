import { Loader2 } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function SessionCheckScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas px-6">
      <div className="flex items-center gap-3 border border-surface-line bg-surface px-5 py-4 text-sm text-navy-700">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        <span>Verifying your RoadShield session...</span>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <SessionCheckScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <SessionCheckScreen />;
  }

  if (isAuthenticated) {
    const state = location.state as { from?: { pathname?: string } } | null;
    const redirectTo = state?.from?.pathname ?? "/";
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
