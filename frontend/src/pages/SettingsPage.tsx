import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel, PanelBody, PanelHeader } from "../components/ui/Panel";
import { env } from "../config/env";
import {
  fetchAuthStatus,
  fetchDatabaseHealth,
  fetchPlatformMeta,
} from "../services/system";
import type {
  AuthStatusResponse,
  DatabaseHealthResponse,
  PlatformMetaResponse,
} from "../types/api";

export function SettingsPage() {
  const [meta, setMeta] = useState<PlatformMetaResponse | null>(null);
  const [auth, setAuth] = useState<AuthStatusResponse | null>(null);
  const [db, setDb] = useState<DatabaseHealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [metaRes, authRes, dbRes] = await Promise.all([
          fetchPlatformMeta(),
          fetchAuthStatus(),
          fetchDatabaseHealth(),
        ]);
        if (!active) return;
        setMeta(metaRes);
        setAuth(authRes);
        setDb(dbRes);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load configuration status from the backend API.",
        );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <PageHeader
        eyebrow="Environment & Connectivity"
        title="System Settings"
        description="Read-only view of active frontend configuration, backend connectivity, database readiness, and JWT authentication preparation."
      />

      {error ? (
        <Alert tone="warning" title="Backend configuration unavailable">
          {error}
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Frontend API Configuration"
            subtitle="Loaded from frontend/.env"
          />
          <PanelBody className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-surface-line pb-2.5">
              <span className="text-navy-600">API Base URL</span>
              <span className="font-mono text-xs text-navy-900">
                {env.apiBaseUrl}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-surface-line pb-2.5">
              <span className="text-navy-600">Default Map Region</span>
              <span className="font-medium text-navy-900">
                {env.defaultRegion === "tamil_nadu" ? "Tamil Nadu" : "India"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-navy-600">Request Timeout</span>
              <span className="font-mono text-xs text-navy-900">
                {env.requestTimeoutMs} ms
              </span>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Authentication Readiness"
            subtitle="JWT infrastructure (no secrets exposed)"
            action={
              auth ? (
                <Badge tone={auth.jwt_enabled ? "blue" : "neutral"}>
                  {auth.status}
                </Badge>
              ) : null
            }
          />
          <PanelBody className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-surface-line pb-2.5">
              <span className="text-navy-600">JWT Algorithm</span>
              <span className="font-mono text-xs text-navy-900">
                {auth?.algorithm ?? "HS256"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-surface-line pb-2.5">
              <span className="text-navy-600">Token Lifetime</span>
              <span className="font-mono text-xs text-navy-900">
                {auth ? `${auth.token_expiry_minutes} min` : "—"}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-navy-600">
              {auth?.message ?? "Connect the backend API to inspect JWT status."}
            </p>
          </PanelBody>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Database & Geographic Focus"
          subtitle="Reported live from backend/.env and PostgreSQL"
        />
        <PanelBody className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-navy-500">
              Focus Country
            </p>
            <p className="mt-1 font-medium text-navy-900">
              {meta?.focus_country ?? "India"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-navy-500">
              Detailed State
            </p>
            <p className="mt-1 font-medium text-navy-900">
              {meta?.focus_state ?? "Tamil Nadu"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-navy-500">
              PostgreSQL
            </p>
            <p className="mt-1 font-medium text-navy-900">
              {db ? (db.connected ? "Connected" : "Unreachable") : "Unknown"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-navy-500">
              PostGIS Extension
            </p>
            <p className="mt-1 font-medium text-navy-900">
              {db
                ? db.postgis_available
                  ? `Active (${db.postgis_version ?? "installed"})`
                  : "Not enabled"
                : "Unknown"}
            </p>
          </div>
        </PanelBody>
      </Panel>
    </motion.div>
  );
}
