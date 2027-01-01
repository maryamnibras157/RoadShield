# RoadShield — Technical Dataset Specification

> **Purpose:** Attachment to the formal academic data-access request for **RoadShield — Road Accident Hotspot & Safety Analytics**.  
> **Important:** Availability of every field below is subject to custodian policy, privacy review, and source-system completeness. Do **not** assume all fields exist or can be released.

---

## 1. Explicitly Excluded Data (Zero PII)

RoadShield **must not** receive, ingest, or store any of the following:
- Names of victims, drivers, passengers, pedestrians, witnesses, or officers
- Phone numbers, email addresses, or residential/office addresses
- Aadhaar, PAN, passport, or driving-licence numbers
- Vehicle registration numbers or chassis/engine numbers
- Insurance policy or claim numbers
- Raw FIR narratives, investigation notes, or legal case identifiers
- Hospital, medical, or trauma-treatment records
- Victim/driver demographic identifiers where not required for aggregate safety research (e.g., identifying age/gender combinations or photo URLs)

---

## 2. Primary Specification — Anonymized Incident-Level Geographic Extract

Compared against RoadShield's verified live `accident_records` schema (`PostgreSQL 16.16` + `PostGIS 3.7`, `geom` as `geometry(POINT, 4326)` with GiST index `ix_accident_records_geom_gist`). **Compatibility notes reflect the actual live schema — no schema changes have been implemented yet.**

| # | Requested Field | Requirement | Suggested Type / Format | Live DB Column & Limit | Compatibility & Notes |
|---:|---|---|---|---|---|
| 1 | `anonymized_accident_id` | **Essential** | Opaque string / salted hash | *(No dedicated column currently exists)* | **Requires future schema extension.** Do not claim direct database compatibility. Preserve in controlled staging/provenance records until a dedicated source-ID column and uniqueness constraint are designed. Must not expose FIR or case numbers. |
| 2 | `accident_date` (or `year`) | **Essential** | ISO-8601 `YYYY-MM-DD` (or integer `YYYY`) | `occurred_at` (`TIMESTAMPTZ`, nullable) + `year` (`INTEGER NOT NULL`) | Date-only values require timezone/midnight conversion during ETL plus integer year extraction. |
| 3 | `latitude` | **Essential** *(if releasable)* | Decimal degrees (`-90.0` to `90.0`) | `latitude` (`DOUBLE PRECISION`, nullable) + `geom` (`POINT`, `SRID 4326`) | Supported directly for exact coordinates. See Section 4 for generalized/alternative spatial formats. |
| 4 | `longitude` | **Essential** *(if releasable)* | Decimal degrees (`-180.0` to `180.0`) | `longitude` (`DOUBLE PRECISION`, nullable) + `geom` (`POINT`, `SRID 4326`) | Must match stated CRS; non-`EPSG:4326` inputs require verified reprojection during ETL. |
| 5 | `country` | **Essential** *(DB compatibility)* | Text | `country` (`VARCHAR(100) NOT NULL`) | **Required by live schema.** Do not assume every record belongs to India without verifying the source dataset's geographic coverage. |
| 6 | `state` | **Essential** | Text | `state` (`VARCHAR(100) NOT NULL`) | Official State/UT name. ETL must reject or flag values exceeding 100 chars. |
| 7 | `district` | **Essential** | Text | `district` (`VARCHAR(120)`, nullable) | District or traffic police unit. ETL must reject or flag values exceeding 120 chars. |
| 8 | `accident_severity` | **Essential** | Text / documented code | `severity` (`VARCHAR(40) NOT NULL`) | Decode numeric/short codes via official codebook; ETL must flag values exceeding 40 chars. |
| 9 | `fatalities` | **Essential** | Non-negative integer or blank/`NULL` | `fatalities` (`INTEGER NOT NULL DEFAULT 0`) | **Current DB limitation:** live table enforces `NOT NULL DEFAULT 0`. Never interpret missing/unreported values as zero and never silently coerce `NULL`/blank/unknown values to `0`. Preserve original missing-value indicators in staging; a **future schema change** (not yet implemented) is required if the approved dataset contains unknown fatality counts. |
| 10 | `injuries` | **Essential** | Non-negative integer or blank/`NULL` | `injuries` (`INTEGER NOT NULL DEFAULT 0`) | **Current DB limitation:** same `NOT NULL DEFAULT 0` constraint as `fatalities`. Never coerce `NULL`/blank/unknown values to `0`. Preserve raw missingness in staging; confirm whether grievous + minor injuries are combined; a **future schema change** may be required if unknown injury counts appear. |
| 11 | `road_highway_id` | **Optional** (preferred) | Text (`NH`/`SH`/`MDR`/urban code) | `location_label` (`VARCHAR(200)`, nullable) *(no dedicated `road_number` column)* | Supported only through transformation into `location_label` (conflating route code and place text) unless a dedicated column is added later. |
| 12 | `accident_classification` | **Optional** (preferred) | Text / documented code | `category` (`VARCHAR(120)`, nullable) | Decode via codebook; detect values >120 chars without silent truncation. |
| 13 | `contributing_factors` | **Optional** | Text / documented code | `contributing_factors` (`TEXT`, nullable) | Free-text length supported directly. |
| 14 | `road_condition` | **Optional** | Text / documented code | `road_condition` (`VARCHAR(120)`, nullable) | Decode via codebook; detect values >120 chars. |
| 15 | `weather_condition` | **Optional** | Text / documented code | `weather_condition` (`VARCHAR(120)`, nullable) | Decode via codebook; detect values >120 chars. |
| 16 | `vehicle_factor` | **Optional** | Text / documented code | `vehicle_factor` (`VARCHAR(120)`, nullable) | Non-identifying category only; detect values >120 chars. |
| 17 | `human_factor` | **Optional** | Text / documented code | `human_factor` (`VARCHAR(120)`, nullable) | Generalized category only (no personal traits); detect values >120 chars. |
| 18 | `traffic_condition` | **Optional** | Text / documented code | `traffic_condition` (`VARCHAR(120)`, nullable) | E.g., junction control/density; detect values >120 chars. |

### Verified `VARCHAR` Field-Length Constraints & Validation Rule

| Column | Live Limit |
|---|---|
| `state` | `VARCHAR(100)` |
| `district` | `VARCHAR(120)` |
| `severity` | `VARCHAR(40)` |
| `location_label` | `VARCHAR(200)` |
| `category` | `VARCHAR(120)` |
| `road_condition` | `VARCHAR(120)` |
| `weather_condition` | `VARCHAR(120)` |
| `vehicle_factor` | `VARCHAR(120)` |
| `human_factor` | `VARCHAR(120)` |
| `traffic_condition` | `VARCHAR(120)` |

**Validation rule:** ETL ingestion must **detect and report overlength values** during validation rather than silently truncating source strings.

**Preferred file format:** UTF-8 CSV, GeoJSON, or GeoPackage (`GPKG`) with no merged cells, no Excel date coercion, and explicit blank/`NULL` markers.

---

## 3. Required Accompanying Metadata

| Metadata Item | Description |
|---|---|
| **Coordinate Reference System (CRS)** | Exact CRS / EPSG code (preferred: `EPSG:4326` / `WGS 84`) |
| **Positional Accuracy & Generalization Radius** | Collection method and estimated error (e.g., handheld GPS ±10 m, geocoded junction, or generalization radius). **Schema note:** `accident_records` has **no** dedicated `positional_accuracy_m` or `generalization_radius_m` columns; these attributes must be retained in approved provenance/staging metadata (e.g., `dataset_sources.notes`) or supported by a future schema extension. |
| **Data Dictionary / Codebook** | Definition of every column, numeric lookup code, and severity classification rule |
| **Reporting Period** | Exact start and end dates covered (e.g., `2021-01-01` to `2024-12-31`) |
| **Geographic Coverage** | Included countries, States/UTs, districts, cities, or highway stretches, plus known omissions |
| **Completeness & Quality Notes** | Known missing-value rates, provisional years, duplicate checks, or reporting changes |
| **Licensing & Reuse Conditions** | Explicit academic use, citation text, map-display permission, retention window, and redistribution restrictions |

---

## 4. Alternative Spatial Specifications (If Exact Coordinates Cannot Be Released)

If custodian policy prohibits releasing exact incident-level `(latitude, longitude)`, RoadShield welcomes any of the following alternatives **without converting coarse data into fabricated point coordinates**:

| Option | Precision Level | Requested Structure | Current RoadShield Support & Gap |
|---|---|---|---|
| **A. Generalized Coordinates** | Anonymized spatial radius | Rounded coordinates (e.g., 3 decimal places ≈ ~110 m), offset/jittered points, or 250 m–500 m bin centroids **with documented generalization radius** | **Not currently visualized on the map.** The current map API (`GET /api/v1/map/data`) plots **only** records with `geometry_precision = 'exact'`; non-`'exact'` rows route to district aggregations. Storage and visualization compatibility must be evaluated separately, and explicit backend/frontend support with uncertainty disclosures would be required before rendering generalized coordinates. |
| **B. Road-Segment Identifiers** | Corridor / segment reference | Unique segment ID, road/NH/SH number, start/end chainage, **plus official segment geometry** (`LineString` / `Polygon` GeoJSON or Shapefile) if available | **Requires schema extension.** `accident_records.geom` stores `POINT` only, and no `road_segments` table exists today. |
| **C. Corridor-Level Blackspot Data** | Verified hotspot stretch | Corridor/blackspot ID, road number, state, district, counts, analysis period, identification method, and official boundary/centroid (if verified) | **Supported only when verified `center_lat`/`center_lng` exist** (`hotspot_zones` enforces `NOT NULL` on both). Corridors without centroids require schema relaxation or a separate table. |
| **D. Aggregated Grid or District Data** | Grid cell / District summary | Cell ID + polygon bounds (e.g., 500 m / 1 km / 0.1° WGS 84) **or** district/traffic-unit counts by year, severity, and road category | District summaries work in tabular view (`DistrictAggregatesPanel`, never plotted as pins); **no** polygon boundary or persistent grid-cell table currently exists for choropleths. |

---

## 5. Compatibility Summary

- `accident_records` (`geom`, `POINT`, `SRID 4326`) and `hotspot_zones` (`center_geom`, `boundary_geom`, `SRID 4326`) already provide PostGIS GiST indexing for verified exact-point incidents and centroid-backed hotspots.
- Addressing `anonymized_accident_id`, nullable `fatalities`/`injuries`, `positional_accuracy_m`, `generalization_radius_m`, generalized-coordinate map display, `LineString` segments, or persistent grid polygons would require **separately approved future schema/API extensions** (not implemented in Stage 6.5).
- Existing `state_annual_statistics` (`2021–2024`, `148` rows) and `official_blackspots` (`2016–2018`, `273` rows) remain **strictly separate** from any newly authorized geographic extract.
