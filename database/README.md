# RoadShield Database

RoadShield uses **PostgreSQL 16** (verified on `16.16`) with **PostGIS** (verified on `3.7 USE_GEOS=1 USE_PROJ=1 USE_STATS=1`). Current Alembic head: **`0012_create_morth_companions`**.

## Tables & Relationships

| Table | Rows | Foreign Keys & Delete Rule | PostGIS Geometry & GiST Index | Purpose |
|---|---:|---|---|---|
| `dataset_sources` | 9 | — | — | Provenance registry: agency, granularity, `source_url` (nullable), `source_resource_id` (partial unique), `source_filename`, `sha256_checksum` (non-unique index, hex check), `source_updated_at` |
| `state_annual_statistics` | 148 | `dataset_id → dataset_sources.id` (`CASCADE`) | None | MoRTH Annexure 2 (2021–2024): 144 State/UT + 4 Total (`UNIQUE (dataset_id, state, year)`) |
| `state_annual_casualties` | 148 | `killed_dataset_id`, `injured_dataset_id`, `severity_dataset_id → dataset_sources.id` (`RESTRICT`) | None | MoRTH Annexures 3, 4, 6 (2021–2024, `edition_year=2024`): independent per-source ownership (`UNIQUE (country, state, year, edition_year)`) |
| `state_annual_road_category_stats` | 444 | `dataset_id → dataset_sources.id` (`RESTRICT`) | None | MoRTH Annexures 10 (NH), 15 (SH), 19 (Other Roads), 2021–2024 (`UNIQUE (dataset_id, state, year, road_category)`) |
| `state_urban_rural_statistics` | 111 | `dataset_id → dataset_sources.id` (`RESTRICT`) | None | MoRTH Annexure 39 (2024): Urban, Rural & Total incl. grievous/minor injury (`UNIQUE (dataset_id, state, year, area_type)`) |
| `official_blackspots` | 273 | `dataset_id → dataset_sources.id` (`CASCADE`) | None (chainage/location text only) | MoRTH top-10 highway blackspots (2016–2018); `geographic_precision IN ('chainage', 'location_name')` |
| `state_boundaries` | 36 | — (joined logically on `canonical_state`) | `geom`, `geom_simplified` (`MULTIPOLYGON`, `SRID 4326`, `GiST`) | Non-authoritative India ADM1 polygons (`geoBoundaries` / Data{Meet} India, `CC BY 2.5 IN`, `0.005°` simplified copy) |
| `accident_records` | 0 | `dataset_id → dataset_sources.id` (`CASCADE`) | `geom` (`POINT`, `SRID 4326`, `GiST`) | Individual/district accident records (pending verified source) |
| `hotspot_zones` | 0 | `dataset_id → dataset_sources.id` (`CASCADE`) | `center_geom`, `boundary_geom` (`SRID 4326`, `GiST`) | Computed hotspot zones (pending verified incident data) |
| `ml_model_runs` | 0 | `dataset_id → dataset_sources.id` (`CASCADE`) | None | Scikit-learn evaluation runs (pending sufficient verified incident data) |
| `users` | 1 | — | None | Application accounts (`bcrypt` password hashes, role) |
| `alembic_version` | 1 | — | None | Active migration revision (`0012_create_morth_companions`) |

## Key Integrity Constraints

- **Strict table separation:** Aggregate State/UT tables, `official_blackspots`, `state_boundaries`, and `accident_records` are never merged. None of the MoRTH aggregate or blackspot tables contain latitude, longitude, district, or geometry columns.
- **`dataset_sources` (migration `0011`):** `uq_dataset_sources_source_resource_id` is a partial unique index (`WHERE source_resource_id IS NOT NULL`); `ix_dataset_sources_sha256_checksum` is non-unique so distinct resources may share identical bytes; `ck_dataset_sources_sha256_hex` enforces 64-char lowercase hex.
- **`state_annual_casualties` (migration `0012`):** Requires at least one non-NULL source FK; couples every metric group to its owning FK (`ON DELETE RESTRICT`); enforces `is_national_total = (state = 'Total')`, non-negativity (`ranks >= 1`), and provisional flags only for `year = 2022`. Preserves `'National Average'` verbatim in `severity_source_label`.
- **`state_annual_road_category_stats` (migration `0012`):** Restricts `road_category IN ('national_highway', 'state_highway', 'other_roads')`; requires NH/SH extended accident & injury columns to remain `NULL`.
- **`state_urban_rural_statistics` (migration `0012`):** Restricts `area_type IN ('urban', 'rural', 'total')`; enforces `grievously_injured + minor_injured = total_injured` when all three are non-NULL.
- **NULL vs zero:** Source `'NA'` tokens are stored strictly as `NULL`; genuine zeros (`0` / `0.0`) are preserved verbatim.

## Initialization

- **Local Windows setup:** Run `backend/scripts/setup_local_db.ps1` (idempotent; preserves existing records).
- **Docker Compose:** `docker compose up -d db` (runs `database/init/001_enable_postgis.sql`).
- **Manual:**
  ```sql
  CREATE DATABASE roadshield;
  \c roadshield
  CREATE EXTENSION IF NOT EXISTS postgis;
  ```

## Alembic Migration History (`backend/alembic/versions/`)

1. `0001_create_users_table.py`
2. `0002_create_accident_tables.py`
3. `0003_enhance_spatial_fields.py`
4. `0004_add_analysis_dimensions.py`
5. `0005_create_ml_model_runs.py`
6. `0006_dataset_provenance_fields.py`
7. `0007_add_postgis_geometry_columns.py`
8. `0008_create_state_annual_statistics.py`
9. `0009_official_blackspots.py`
10. `0010_state_boundaries.py`
11. `0011_extend_dataset_sources_provenance.py` (`0011_dataset_sources_provenance`)
12. `0012_create_morth_companion_tables.py` (`0012_create_morth_companions`)

Apply migrations from `backend/`:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

No synthetic or fabricated accident records are seeded automatically.
