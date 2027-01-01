# RoadShield Data Pipeline

This directory is isolated from the web API so data ingestion, validation, geospatial preparation, and modeling remain reproducible and auditable.

## Directory Layout

- `raw/` — Authentic, source-attributed government files (ignored by Git).
- `interim/` — Partially cleaned staging files (ignored by Git).
- `processed/` — Validated outputs ready to load into PostgreSQL/PostGIS (ignored by Git).
- `src/` — Python ETL, validation, spatial, hotspot, and ML modules.

## Verified Raw Datasets & ETL Scripts

| Raw File | Size (B) | SHA-256 | OGD Resource ID | ETL Script | Target Table | Loaded Rows |
|---|---:|---|---|---|---:|---:|
| `Transport_2024_Annexure_2.csv` | 4,074 | `fdfa67d0a031e5494178ed409ae41fb3be8063ca97f4ac8a1486de3020eab6c7` | `74624e5e-c174-4bfa-a25d-36ea3f580727` | `src/import_morth_annexure2.py` | `state_annual_statistics` | 148 |
| `Transport_2024_Annexure_3.csv` | 4,079 | `3c6a85b14d2a965b90a018c50f5b80da7a7045b7a227a2f17c75b058b3bb4275` | `c3af8cc2-5861-46fd-9a28-2e2075402ca6` | `src/import_morth_2024_companions.py` | `state_annual_casualties` (`killed_*`) | 148 |
| `Transport_2024_Annexure_4.csv` | 4,381 | `83134b56385f31aa3b14019c50f2037208deb362aef221ce68dcaaf554f2aa76` | `69e505c6-bcb4-40ac-b7f4-7f114ed3e586` | `src/import_morth_2024_companions.py` | `state_annual_casualties` (`injured_*`) | 148 |
| `Transport_2024_Annexure_6.csv` | 1,479 | `6fe94692e02080b671a33675d6916d24e08ef58c86a321f519eafe4ad8eb9da9` | `6b3cde9d-132c-415d-9f56-89bc27ddfda5` | `src/import_morth_2024_companions.py` | `state_annual_casualties` (`severity_*`) | 148 |
| `Transport_2024_Annexure_10.csv` | 1,335 | `ffbd57ca0f488155641351be57180b137ef4bae9864ba2b02fd141daf6f20e14` | `c7b25477-3d5c-4592-a03d-01252b624717` | `src/import_morth_2024_companions.py` | `state_annual_road_category_stats` (`national_highway`) | 148 |
| `Transport_2024_Annexure_15.csv` | 1,294 | `85f9d3537ad6d7f7657d3026b7f4b4121b86b750cdd1762f3fefac66e4e57eb7` | `89e7e7e5-6ba1-40fc-9465-643bdc26bb27` | `src/import_morth_2024_companions.py` | `state_annual_road_category_stats` (`state_highway`) | 148 |
| `Transport_2024_Annexure_19.csv` | 3,824 | `48096f6ad8d2139061a032db3b5c09ca8eed99bec7c58f90ace49b0a971cc14c` | `f7361f93-77ab-420c-a9a3-d4654b4d7d3a` | `src/import_morth_2024_companions.py` | `state_annual_road_category_stats` (`other_roads`) | 148 |
| `Transport_2024_Annexure_39.csv` | 3,608 | `00b91a2b16b8e94b94c69da2acf851099f4424eb5c289f5aded16f89feaa55e7` | `7d4c13a0-f961-4b69-afcb-71e1e3031e89` | `src/import_morth_2024_companions.py` | `state_urban_rural_statistics` | 111 |
| `RA2019_A52.csv` | 25,355 | `7fb2f81574cdcee48925fa7917863bccf9aebd7103e6a9c3dd7173f7e8223be6` | `states-wise-list-top-ten-black-spots-2016-2018` | `src/import_morth_blackspots.py` | `official_blackspots` | 273 |
| `geoBoundaries-IND-ADM1_simplified.geojson` | 4,490,966 | `9bd20917e3f73a6d0837aedec4fae6b818b4f5132fe3f57feffcfc1ba92fdc71` | geoBoundaries IND ADM1 (`CC BY 2.5 IN`) | `src/import_state_boundaries.py` | `state_boundaries` | 36 |

*(Note: Annexures 3, 4, and 6 merge onto the same 148 rows of `state_annual_casualties` with three independent source FKs. Annexures 10, 15, and 19 populate 444 total rows in `state_annual_road_category_stats`. Legacy `Annexure 2` and `RA2019_A52` pre-date migration `0011`, so their structured `source_resource_id` / `sha256_checksum` columns remain `NULL` while checksums are preserved in `notes`.)*

Other modules in `src/`:
- `config.py`, `validation.py`, `spatial.py` (`EPSG:4326`), `hotspot.py` (pending incident GPS data), `risk_ml.py` (pending sufficient verified incident data).

## ETL Safety & Provenance Rules

- All import scripts verify exact SHA-256 checksums, encodings, and headers before processing.
- Every script defaults strictly to `--dry-run`; database writes require explicit `--commit` inside a single PostgreSQL transaction (full rollback on any error).
- `import_morth_2024_companions.py` uses PostgreSQL `ON CONFLICT ... DO UPDATE ... WHERE <owned cols IS DISTINCT FROM EXCLUDED>` with `RETURNING (xmax = 0)` so identical re-runs produce **zero writes and zero `updated_at`/`imported_at` churn**, preserve `id` and `created_at`, and never overwrite sibling dataset columns in `state_annual_casualties`.
- Missing values (`NA`) map strictly to SQL `NULL`; genuine zeros (`0` / `0.0`) are preserved verbatim.
- `Annexure 10` (NH: `UP 2024 = 9,560`, `Total = 64,772`) and `Annexure 15` (SH: `Delhi/Chandigarh = 0`, `Total = 39,277`) identity is confirmed by the official MoRTH *Road Accidents in India – 2024* publication and direct `data.gov.in` NTFS `Zone.Identifier` download origin.
- `official_blackspots` retains verbatim raw strings and never generates GPS coordinates from chainage/location text.

## Data Integrity Commands (Dry-Run Examples)

```powershell
# Default dry-run (read-only, zero DB writes)
& "backend\.venv\Scripts\python.exe" "data_pipeline\src\import_morth_2024_companions.py" --dry-run
& "backend\.venv\Scripts\python.exe" "data_pipeline\src\import_morth_annexure2.py" --dry-run
& "backend\.venv\Scripts\python.exe" "data_pipeline\src\import_morth_blackspots.py" --dry-run
& "backend\.venv\Scripts\python.exe" "data_pipeline\src\import_state_boundaries.py" --dry-run
```

Pass `--commit` explicitly only when intending to persist verified updates.

## Data Integrity Policy

No synthetic, interpolated, or fabricated accident records or coordinates belong in this workspace.
