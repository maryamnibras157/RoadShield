import {
  AlertOctagon,
  BarChart3,
  Compass,
  Database,
  FileText,
  Info,
  LayoutDashboard,
  Map,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

export interface NavRouteItem {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
  end?: boolean;
}

export const SIDEBAR_NAV_ITEMS: NavRouteItem[] = [
  {
    to: "/",
    label: "Overview",
    description: "Platform status & summary",
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: "/accident-analysis",
    label: "Accident Analysis",
    description: "Trends & contributing factors",
    icon: BarChart3,
  },
  {
    to: "/accident-map",
    label: "Accident Map",
    description: "India & Tamil Nadu map view",
    icon: Map,
  },
  {
    to: "/official-blackspots",
    label: "Official Blackspots",
    description: "MoRTH 2016–2018 reference",
    icon: AlertOctagon,
  },
  {
    to: "/risk-analysis",
    label: "Risk Analysis",
    description: "Hotspots & corridor risk",
    icon: ShieldAlert,
  },
  {
    to: "/decision-support",
    label: "Decision Support",
    description: "Safety intervention planning",
    icon: Compass,
  },
  {
    to: "/data-management",
    label: "Data Management",
    description: "Dataset intake & validation",
    icon: Database,
  },
  {
    to: "/reports",
    label: "Reports",
    description: "Printable PDF summaries",
    icon: FileText,
  },
  {
    to: "/about",
    label: "About",
    description: "Mission & methodology",
    icon: Info,
  },
];

export const ROUTE_META: Record<string, { title: string; breadcrumb: string }> = {
  "/": { title: "Road Safety Overview", breadcrumb: "Overview" },
  "/accident-analysis": {
    title: "Accident Analysis",
    breadcrumb: "Accident Analysis",
  },
  "/accident-map": { title: "Accident Map", breadcrumb: "Accident Map" },
  "/official-blackspots": {
    title: "Official Blackspots",
    breadcrumb: "Official Blackspots",
  },
  "/risk-analysis": { title: "Risk Analysis", breadcrumb: "Risk Analysis" },
  "/decision-support": {
    title: "Decision Support",
    breadcrumb: "Decision Support",
  },
  "/data-management": {
    title: "Data Management",
    breadcrumb: "Data Management",
  },
  "/reports": { title: "Reports", breadcrumb: "Reports" },
  "/about": { title: "About RoadShield", breadcrumb: "About" },
  "/settings": { title: "System Settings", breadcrumb: "System Settings" },
};
