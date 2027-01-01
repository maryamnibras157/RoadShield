import { motion } from "framer-motion";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";

const stackGroups = [
  {
    category: "Frontend",
    items: "React, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, React Leaflet, Lucide React",
  },
  {
    category: "Backend & Security",
    items: "Python, FastAPI, SQLAlchemy, Alembic, Pydantic Settings, PyJWT, bcrypt",
  },
  {
    category: "Database & Maps",
    items: "PostgreSQL, PostGIS, Leaflet, OpenStreetMap (EPSG:4326)",
  },
  {
    category: "Data Science & Reports",
    items: "Pandas, NumPy, GeoPandas, Shapely, Scikit-learn, ReportLab",
  },
];

export function AboutPage() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Platform Overview"
        title="About RoadShield"
        description="Road Accident Hotspot Detection & Road Safety Intelligence Platform."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Purpose & Scope" />
          <PanelBody className="space-y-3 text-sm leading-relaxed text-navy-700">
            <p>
              RoadShield examines historical road accident records to identify
              high-risk locations, understand contributing factors, analyse
              trends over time, and support evidence-based safety decisions.
            </p>
            <p>
              The platform initially focuses on India, with deeper regional
              analysis for Tamil Nadu wherever authentic, verifiable data is
              available.
            </p>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Data Integrity Commitment" />
          <PanelBody className="space-y-3 text-sm leading-relaxed text-navy-700">
            <p>
              RoadShield never populates maps, charts, or risk rankings with
              fabricated statistics or placeholder accident markers.
            </p>
            <p>
              Every future insight will remain linked to its original dataset
              source, validation steps, and geographic scope so both citizens
              and safety professionals can trust what they see.
            </p>
          </PanelBody>
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="Technology Stack" />
        <div className="divide-y divide-surface-line">
          {stackGroups.map((group) => (
            <div
              key={group.category}
              className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <span className="shrink-0 text-sm font-medium text-navy-900">
                {group.category}
              </span>
              <span className="text-sm text-navy-600 sm:text-right">
                {group.items}
              </span>
            </div>
          ))}
        </div>
      </Panel>
    </motion.div>
  );
}
