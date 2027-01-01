# RoadShield

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Road Accident Hotspot Detection & Road Safety Intelligence Platform**

RoadShield analyses authentic historical road accident records to understand accident patterns, quantify fatalities and injuries across road categories and urban/rural environments, highlight official highway blackspot references, support evidence-based road safety decisions, and generate downloadable PDF/CSV reports. Initial focus is **India**, with detailed coverage for **Tamil Nadu** wherever verified government data is available.

---

## Problem Statement, Objectives & Solution

- **Problem:** Road accident records in India are fragmented across PDFs, annual tables, highway blackspot registries, and incompatible granularities. Mixing state totals with individual crashes or inventing coordinates leads to misleading safety conclusions.
- **Objectives:**
  1. Preserve authentic historical datasets separately with cryptographic provenance (`SHA-256`) and strict `NULL` vs `0` semantics.
  2. Provide interactive State/UT analytics covering accidents, fatalities, injuries, severity index, road categories, and urban/rural splits.
  3. Visualize authentic India State/UT polygon boundaries joined to verified annual totals without fabricating incident GPS points.
  4. Expose official chainage-based highway blackspot reference records (`2016–2018`) alongside SQL-aggregated analytics and PDF/CSV reports.
  5. Keep PostGIS spatial tables, hotspot detection, and ML pipelines ready for authorized incident-level GPS datasets once obtained.
- **Solution:** A full-stack FastAPI + PostgreSQL/PostGIS + React/TypeScript/Leaflet/Recharts platform enforcing JWT authentication, strict dataset isolation, idempotent ETL pipelines, and honest empty states wherever incident-level data is unavailable.

---

## Current Data Status & Explicit Limitations

RoadShield strictly separates incompatible data granularities across independent PostgreSQL tables and **never fabricates records, statistics, or GPS coordinates**. Current Alembic head: **`0012_create_morth_companions`**.

| Table | Rows | Period / Scope | Geographic Precision | Source |
|---|---:|---|---|---|
| `dataset_sources` | **9** | Verified registry (`2` legacy + `7` MoRTH 2024 companions) | N/A (metadata) | Provenance & checksum registry |
| `state_annual_statistics` | **148** (144 + 4 Total) | India, 2021–2024 | State/UT aggregates (no GPS) | MoRTH *Road Accidents in India* — Annexure 2 (2024) |
| `state_annual_casualties` | **148** (144 + 4 Total) | India, 2021–2024 (`edition_year=2024`) | State/UT aggregates (no GPS) | MoRTH Annexures 3 (Killed), 4 (Injured), 6 (Severity) |
| `state_annual_road_category_stats` | **444** (148 × 3 categories) | India, 2021–2024 | State/UT aggregates (no GPS) | MoRTH Annexures 10 (NH), 15 (SH), 19 (Other Roads) |
| `state_urban_rural_statistics` | **111** (37 × 3 areas) | India, 2024 | State/UT aggregates (no GPS) | MoRTH Annexure 39 (Urban, Rural & Total) |
| `official_blackspots` | **273** (30 States/UTs; 10 TN) | India, 2016–2018 | Highway chainage (`260`) & location name (`13`) — **no GPS** | [MoRTH Official Top-10 Blackspots (data.gov.in)](https://data.gov.in/resource/states-wise-list-top-ten-black-spots-2016-2018) |
| `state_boundaries` | **36** | India ADM1 polygons (`0.005°` simplified) | PostGIS `MultiPolygon` (`geom` + `geom_simplified`, `GiST`) | geoBoundaries / Data{Meet} India (`CC BY 2.5 IN`, non-authoritative) |
| `accident_records` | **0** | Pending verified source | PostGIS `Point` ready (`geom`, `GiST`) | None imported yet |
| `hotspot_zones` | **0** | Pending verified source | PostGIS `Point` / `Geometry` ready (`GiST`) | None generated yet |
| `ml_model_runs` | **0** | Pending sufficient verified incident data | N/A | None trained yet |
| `users` | **1** | Local account(s) | N/A | `bcrypt` + JWT auth |

**Key data limitations:**
- **No incident-level crash records or GPS hotspot points exist yet** (`accident_records = 0`, `hotspot_zones = 0`, `ml_model_runs = 0`). The Overview incident KPIs and Accident Map incident layers honestly display empty states until authorized geocoded data is imported.
- **Official blackspots (`2016–2018`) contain chainage/location text only, never GPS coordinates.** Six States/UTs did not report records in that resource (A&N Islands, Dadra & Nagar Haveli, Daman & Diu, Lakshadweep, Puducherry, Sikkim). `has_chainage_format_note` (`111` rows) flags non-plain-numeric notations including valid highway formats (`114+750`, `508/8`) plus two Excel-coerced entries (`'02-May'`). `27` rows omit route numbers (`'NH'`); `9` carry accident sum mismatches and `8` carry fatality sum mismatches (published totals preserved verbatim).
- **State/UT boundaries** (`state_boundaries`) are a non-authoritative visualization layer derived from `geoBoundaries-IND-ADM1_simplified.geojson` (`boundaryYearRepresented: 2011`, `CC BY 2.5 IN` attribution required) — not legal borders.
- **Provisional indicators & rounding:** `2022` road-length rates in `state_annual_statistics` and `state_annual_casualties` carry provisional flags (`(P)`). `Delhi 2021` severity (`26.3`) reflects MoRTH half-up rounding of `26.25%`; `Lakshadweep 2024` severity (`0.0`) is published with a `0`-accident denominator — both are preserved verbatim. `severity_index` is non-additive and is never summed.
- **NULL vs zero:** Missing tokens (`NA`) are stored as SQL `NULL` and displayed as `N/A` (e.g., `Ladakh 2022` vehicle rates, NH/SH accident & injury columns). Legitimate zeros remain `0` / `0.0` (e.g., `Lakshadweep 2024`, `Delhi`/`Chandigarh` State Highways, `Tripura` rural minor injuries).
- **Unrecorded `source_url`:** For the eight MoRTH 2024 CSV resources (`Annexures 2, 3, 4, 6, 10, 15, 19, 39`), `source_url` remains `NULL` rather than inventing page URLs. `Annexure 10` (`NH`, `UP 2024 = 9,560`, `Total = 64,772`) and `Annexure 15` (`SH`, `Delhi/Chandigarh = 0`, `Total = 39,277`) are confirmed against the official MoRTH *Road Accidents in India – 2024* report and `data.gov.in` NTFS `Zone.Identifier` download origin.
- **Documented non-blocking UI notes:** Missing `favicon.ico` returns a `404` in browser DevTools; `frontend/dist/assets/index-*.js` exceeds Vite's default 500 kB chunk warning threshold.

---

## System Architecture

```text
roadshield/
├── frontend/        # React 18, TypeScript, Vite 6, Tailwind CSS, Recharts, React Leaflet, Lucide, Framer Motion
├── backend/         # FastAPI, SQLAlchemy 2, GeoAlchemy2, Alembic, Pydantic v2, ReportLab, PyJWT, bcrypt
├── database/        # PostgreSQL 16 + PostGIS 3.7 init scripts and schema documentation
├── data_pipeline/   # Isolated ETL, SHA-256 verification, validation, spatial, and ML scripts (raw files ignored by Git)
├── docs/            # Institutional academic data-access request documentation package
├── docker-compose.yml
└── .env.example
```

- **Frontend:** Typed React SPA communicating exclusively via `apiRequest()` (`frontend/src/lib/api-client.ts`) with JWT Bearer headers, request timeouts, and typed `ApiError` handling. Uses lazy-loaded tab panels and in-memory caching inside `StateAdvancedAnalyticsSection`.
- **Backend:** FastAPI application factory (`backend/app/main.py`) with versioned routers under `/api/v1`, explicit exception handlers, CORS allowlist exposing `Content-Disposition`, and isolated domain services so aggregate tables, blackspots, boundaries, and incident tables never cross-contaminate.
- **Database:** PostgreSQL 16.16 + PostGIS 3.7.0 managed through 12 Alembic migrations (`0001`–`0012`). Companion tables enforce `ON DELETE RESTRICT` foreign keys to protect provenance integrity.

---

## Prerequisites & Installation

- **Node.js** 18+ and **npm**
- **Python** 3.11+ (verified on Python 3.13)
- **PostgreSQL 16 + PostGIS 3.x** (verified on `16.16` / `3.7.0`) or Docker Desktop

### 1. Environment Configuration

Copy the example environment files (all `*.env` files are ignored by `.gitignore`):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

- `backend/.env`: `DATABASE_URL`, `CORS_ORIGINS` (`http://localhost:5173,http://127.0.0.1:5173`), `JWT_ENABLED=true`, `JWT_SECRET_KEY`, `JWT_ALGORITHM=HS256`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60`, `JWT_REMEMBER_ME_EXPIRE_DAYS=7`.
- `frontend/.env`: `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1`, `VITE_APP_NAME=RoadShield`, `VITE_DEFAULT_REGION=india`, `VITE_REQUEST_TIMEOUT_MS=8000`.

> **Security notice:** `backend/app/core/config.py` defines local-development fallback values for `DATABASE_URL` and `JWT_SECRET_KEY`. Always override both with strong secrets in staging/production environments. Never commit `.env` files.

### 2. Database Setup

- **Local Windows PostgreSQL 16 + PostGIS:** Run `backend/scripts/setup_local_db.ps1` (idempotent; enables PostGIS and configures `roadshield_app`).
- **Docker Compose:** `docker compose up -d db`.

Apply migrations from `backend/` (head: **`0012_create_morth_companions`**):

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

See [database/README.md](database/README.md) for full table definitions, constraints, indexes, and migration history. See [data_pipeline/README.md](data_pipeline/README.md) for verified raw files, SHA-256 checksums, and idempotent ETL commands.

### 3. Running Locally

**Backend (`http://127.0.0.1:8000`):**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
OpenAPI docs: `http://127.0.0.1:8000/docs`.

**Frontend (`http://127.0.0.1:5173`):**
```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

**Build & Type Checks:**
```powershell
cd frontend
npm run typecheck   # tsc --noEmit
npm run build       # tsc -b && vite build
```

---

## Security & Authentication

- Passwords are stored exclusively as `bcrypt` hashes (`backend/app/core/security.py`).
- Access tokens use `PyJWT` (`HS256`) with explicit `iat`/`exp` claims and `ExpiredSignatureError`/`InvalidTokenError` handling.
- Public routes: `/`, `/api/v1/health`, `/api/v1/health/db`, `/api/v1/meta`, and `/api/v1/auth/{status,register,login,logout,forgot-password}`.
- All 40 remaining analytical, map, blackspot, data-management, reporting, and profile (`/auth/me`) endpoints require `Depends(get_current_user)` and return `401 Unauthorized` when unauthenticated.
- `CORSMiddleware` enforces an explicit origin allowlist, allowed methods/headers, and exposes `Content-Disposition` for file downloads.
- Note: The project directory is not yet initialized as a Git repository; `.gitignore` already excludes `*.env`, `data_pipeline/raw/*`, `*.csv`, `*.pdf`, `*.geojson`, `.venv/`, `node_modules/`, and `dist/`.

---

## Frontend Modules & Routes

Public routes: `/login`, `/register`, `/forgot-password`.

| Route | Module | Current Status |
|---|---|---|
| `/` | Overview | Incident KPIs honestly empty (`accident_records=0`); **State & UT Annual Statistics** (`2021–2024`, 148 rows) live |
| `/accident-analysis` | Accident Analysis | Incident-level tabs honestly empty; **8-tab State & UT Annual Analytics** live: `Comparison`, `Growth`, `Population Rates`, `Multi-Year Trends`, `Insights`, **`Casualties`**, **`Road Categories`**, **`Urban & Rural`** |
| `/accident-map` | Accident Map | Live OpenStreetMap + PostGIS **State/UT Annual Accident Choropleth** (`2021–2024`, 36 polygons, full state history on click) + honest empty incident layer linking to `/official-blackspots` |
| `/official-blackspots` | Official Blackspots | Searchable/sortable/paginated registry (`273` rows), detail panel, and SQL-aggregated State/District/Highway/Fatality/Data-Quality analytics |
| `/risk-analysis` | Risk Analysis | Honest ML readiness state (no model trained without verified incident data) |
| `/decision-support` | Decision Support | Honest empty state (no unsupported recommendations generated) |
| `/data-management` | Data Management | CSV preview/validation/import + source registry displaying all **9** mapped sources (`0` `"none"`), filenames, SHA-256 prefixes, OGD IDs, and disabled **`Protected`** state for `ON DELETE RESTRICT` companion sources |
| `/reports` | Reports | Incident PDF/CSVs, **State/UT Statistics PDF + 4 CSVs**, and **Official Blackspots PDF + CSV** |
| `/about` | About | Mission, scope, and methodology |
| `/settings` | Settings | Account and system preferences |

---

## REST API Reference (48 OpenAPI Operations)

| Group | Method & Path | Auth | Purpose |
|---|---|---:|---|
| Root / Health | `GET /` *(hidden from OpenAPI)*, `GET /api/v1/health`, `GET /api/v1/health/db`, `GET /api/v1/meta` | No | Service metadata, liveness, DB/PostGIS status |
| Auth | `GET /api/v1/auth/status`, `POST /api/v1/auth/{register,login,logout,forgot-password}` | No | Registration, login, logout, reset |
| Auth | `GET /api/v1/auth/me` | Yes | Current authenticated user profile |
| Overview | `GET /api/v1/overview`, `GET /api/v1/overview/filters` | Yes | Incident-level overview & verified filter options |
| Map | `GET /api/v1/map/filters`, `GET /api/v1/map/data`, `GET /api/v1/map/state-choropleth` | Yes | Map filters, incident/hotspot layers, State/UT choropleth (`2021–2024`) |
| Analysis | `GET /api/v1/analysis`, `GET /api/v1/analysis/compare`, `GET /api/v1/analysis/filters` | Yes | Temporal, severity, factor, geographic, and comparative analysis |
| Risk & Decision | `GET /api/v1/risk/analysis`, `GET /api/v1/decision-support/recommendations` | Yes | ML readiness and evidence-based recommendations |
| Data Mgmt | `GET /api/v1/data/catalog`, `GET /api/v1/data/sources`, `DELETE /api/v1/data/sources/{dataset_id}`, `POST /api/v1/data/upload/{preview,commit}` | Yes | Source catalog, 9-source provenance & row counts, CSV validation/import |
| State Stats (A2) | `GET /api/v1/statistics/{overview,years,trends,states,states/{state},rankings,growth,multi-year,insights}` | Yes | State/UT annual accident totals, rankings, growth, trajectories, insights |
| Companion Stats | `GET /api/v1/statistics/casualties` | Yes | Persons killed, injured & severity index (Annexures 3, 4, 6; independent FKs, `edition_year`) |
| Companion Stats | `GET /api/v1/statistics/road-categories` | Yes | NH, SH & Other Roads annual statistics (Annexures 10, 15, 19) |
| Companion Stats | `GET /api/v1/statistics/urban-rural` | Yes | Urban, Rural & Total annual breakdown (Annexure 39; `2024`) |
| Blackspots | `GET /api/v1/blackspots`, `GET /api/v1/blackspots/{blackspot_id}`, `GET /api/v1/blackspots/{summary,states,districts,breakdown}` | Yes | Official MoRTH blackspot reference registry & SQL aggregations |
| Reports | `GET /api/v1/reports/{pdf,csv/{dataset}}`, `GET /api/v1/reports/state-statistics/{pdf,csv/{dataset}}`, `GET /api/v1/reports/blackspots/{pdf,csv}` | Yes | ReportLab PDFs & UTF-8 CSV exports (`Content-Disposition` exposed) |

---

## Testing & Verification Status

- **Frontend:** `npm run typecheck` (`tsc --noEmit`) **PASS** (`exit 0`); `npm run build` (`tsc -b && vite build`) **PASS** (`exit 0`).
- **Backend & Live DB:** Verified via FastAPI `TestClient` + live PostgreSQL `16.16` / PostGIS `3.7.0`:
  - `401 Unauthorized` enforced on unauthenticated requests to all protected endpoints.
  - All 9 Data Management sources mapped to exact storage tables (`0` `"none"`).
  - All 3 companion APIs verified for filtering, pagination, `NULL` vs `0`, provisional flags, `National Average` label, `404`/`422` handling.
  - All 15 existing backend regressions pass (`statistics/*`, `map.state_choropleth`, `blackspots/*`, dashboard `overview` isolation `data_available=False`).
  - All 5 SQL cross-dataset reconciliations pass (`0` mismatches) and repeat ETL `--commit` confirmed strict idempotency (`0` inserts/updates, identical IDs and timestamps).
- **Browser QA:** Isolated Chrome `159` CDP confirmed `/login`, protected route redirects (`/data-sources`, `/analysis`), desktop/mobile zero horizontal overflow, and zero JS exceptions (only missing `favicon.ico` `404`). Authenticated interactive testing was manually confirmed by the project owner.
- **Note:** No formal `backend/tests/` pytest suite is currently checked into the repository.

---

## Related Documentation

- [database/README.md](database/README.md) — PostgreSQL/PostGIS schema, constraints, indexes, and Alembic history (`0001`–`0012`)
- [data_pipeline/README.md](data_pipeline/README.md) — Verified raw datasets, SHA-256 checksums, ETL safety rules, and commands
- [docs/data_access_request/](docs/data_access_request/) — Formal academic request package for authorized incident-level Tamil Nadu / national GPS data

---

## License

RoadShield's source code is licensed under the **MIT License**. See the [LICENSE](LICENSE) file in the repository root for the full license text.

External datasets, geographical boundaries, and third-party resources referenced or processed by RoadShield (such as Ministry of Road Transport and Highways / `data.gov.in` statistical tables and `geoBoundaries` / `Data{Meet}` India administrative boundary polygons under `CC BY 2.5 IN`) retain their respective original licenses and usage terms. The MIT License applies to the RoadShield software only and does not override third-party data licensing requirements.
