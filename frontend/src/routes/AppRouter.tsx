import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { AboutPage } from "../pages/AboutPage";
import { AnalyticsPage } from "../pages/AnalyticsPage";
import { DataSourcesPage } from "../pages/DataSourcesPage";
import { DecisionSupportPage } from "../pages/DecisionSupportPage";
import { ForgotPasswordPage } from "../pages/ForgotPasswordPage";
import { LoginPage } from "../pages/LoginPage";
import { MapExplorerPage } from "../pages/MapExplorerPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { OfficialBlackspotsPage } from "../pages/OfficialBlackspotsPage";
import { OverviewPage } from "../pages/OverviewPage";
import { RegisterPage } from "../pages/RegisterPage";
import { ReportsPage } from "../pages/ReportsPage";
import { RiskAnalysisPage } from "../pages/RiskAnalysisPage";
import { SettingsPage } from "../pages/SettingsPage";
import { ProtectedRoute, PublicOnlyRoute } from "./RouteGuards";

const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/",
        element: <AppShell />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: "accident-analysis", element: <AnalyticsPage /> },
          { path: "accident-map", element: <MapExplorerPage /> },
          { path: "official-blackspots", element: <OfficialBlackspotsPage /> },
          { path: "risk-analysis", element: <RiskAnalysisPage /> },
          { path: "decision-support", element: <DecisionSupportPage /> },
          { path: "data-management", element: <DataSourcesPage /> },
          { path: "reports", element: <ReportsPage /> },
          { path: "about", element: <AboutPage /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
