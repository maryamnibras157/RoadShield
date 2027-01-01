# Academic Project Synopsis: RoadShield

**Full Title:** RoadShield — Road Accident Hotspot Detection & Road Safety Intelligence Platform  
**Institution:** `[Institution / College Name]`  
**Department:** `[Department Name]`  
**Program / Course:** `[Degree / Program Name]`  
**Principal Applicant(s):** `[Student / Researcher Name(s), Roll No.]`  
**Faculty Guide / Supervisor:** `[Faculty Guide Name, Designation]`  
**Date:** `[DD Month YYYY]`

---

## 1. Background and Problem Statement

Road traffic crashes remain a major public-safety and infrastructure challenge across India, including high-volume states such as Tamil Nadu. Evidence-based road safety planning relies on accurately identifying crash-prone corridors, understanding severity patterns, and examining contributing factors across space and time. However, academic and civic decision-support platforms frequently suffer from fragmented, incompatible public datasets or substitute illustrative/synthetic coordinates in place of authentic historical records.

**RoadShield** is an academic road safety intelligence platform designed to analyse exclusively authentic, source-attributed historical road accident data using open-source geospatial and web technologies, with strict separation between macro-level statistical aggregates, textual highway blackspot references, and incident-level geographic records.

---

## 2. Existing Public Data Limitations

A structured evaluation of publicly accessible official Indian sources (including `data.gov.in`, MoRTH, NCRB, `tnsta.gov.in`, `tn.data.gov.in`, and academic open repositories) established the following verified gaps:

- Publicly downloadable government datasets are predominantly **State/UT annual aggregates**, **district-level summaries**, or **highway chainage/location descriptions without GPS coordinates**.
- Operational incident-level geographic databases — including Tamil Nadu's **RADMS / TNGIS** ecosystem and MoRTH/NIC's **iRAD / e-DAR** platform — are restricted government systems that do not expose open public CSV downloads or public APIs for raw crash coordinates.
- As a result, RoadShield currently holds **148 verified State/UT annual statistical rows (`2021–2024`)** and **273 verified historical official MoRTH blackspot reference records (`2016–2018`)**, but **zero (`0`) verified incident-level geographic accident records** and **zero (`0`) identified hotspot zones**.

---

## 3. Aim and Objectives

**Aim:** To develop a reproducible, open-source road safety intelligence platform capable of analysing authentic historical accident data across India (with detailed focus on Tamil Nadu) without fabricating statistics, coordinates, or predictive claims.

**Objectives:**
1. Maintain strict provenance, SHA-256 verification, and structural separation between incompatible data granularities (state aggregates, blackspot references, and incident-level records).
2. Deliver clear, reproducible analytics and downloadable PDF/CSV reports for all currently verified public MoRTH datasets.
3. Obtain legitimate, anonymized, non-PII historical geographic road-accident data (or an approved spatial alternative) through formal institutional channels to enable validated spatial hotspot analysis.
4. Preserve transparent data-quality flags, missing-value semantics (`NULL` ≠ `0`), and explicit operational limitations throughout the user interface and documentation.

---

## 4. Proposed Methodology

1. **Data Governance & Intake:** Accept only source-attributed, legally reusable datasets verified via checksums, column checks, duplicate detection, and explicit zero-PII screening prior to ingestion.
2. **Database Separation & Spatial Storage:** Store State/UT annual statistics (`state_annual_statistics`), textual highway blackspots (`official_blackspots`), and future incident-level geocoded records (`accident_records`) in independent PostgreSQL/PostGIS tables linked to `dataset_sources`.
3. **Deterministic Analytics & Reporting:** Compute rankings, growth rates, trajectory classifications, SQL-side State/District/Highway blackspot aggregations, and ReportLab PDF/UTF-8 CSV exports directly from PostgreSQL without client-side fabrication.
4. **Future Geographic & Hotspot Analysis *(Pending Authorized Data)*:** Upon authorized receipt of anonymized coordinates or approved spatial alternatives, execute documented spatial clustering, density binning, and PostGIS viewport queries (`ST_MakeEnvelope` / `ST_Intersects`) — evaluating model readiness strictly against real verified training data before any Scikit-learn modeling is reported.

---

## 5. Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts, Leaflet / OpenStreetMap, Framer Motion, Lucide React
- **Backend:** Python, FastAPI, SQLAlchemy, GeoAlchemy2, Alembic, ReportLab, PyJWT, bcrypt
- **Database:** PostgreSQL `16.16` with PostGIS `3.7` spatial extension (`EPSG:4326`, GiST spatial indexes)
- **Data Processing Pipeline (isolated):** Pandas, NumPy, GeoPandas, Shapely, Scikit-learn

---

## 6. Current Project Implementation (Completed vs. Pending)

| Component | Current Status | Notes |
|---|---|---|
| **Authentication & Shell** | **Completed** | JWT login/registration, protected routes, responsive layout |
| **PostgreSQL + PostGIS Schema (`0001`–`0009`)** | **Completed** | 8 public tables; GiST indexes ready on `accident_records` and `hotspot_zones` |
| **State/UT Annual Statistics (`2021–2024`)** | **Completed** | `148` verified rows (144 State/UT + 4 Total); Overview, 5-tab Analytics, PDF + 4 CSV exports |
| **Official MoRTH Blackspots (`2016–2018`)** | **Completed** | `273` verified rows (30 States/UTs, `10` Tamil Nadu); searchable registry, detail panel, SQL-aggregated State/District/Highway/Fatality/Quality charts, landscape PDF + 31-column CSV export |
| **Accident Map (`OpenStreetMap` / Leaflet)** | **Shell ready; mapping pending** | Interactive zoom/pan/region navigation live; **displays zero accident markers** because `accident_records = 0` and links honestly to Official Blackspots |
| **Live Incident GPS Hotspot Detection & ML Risk Models** | **Pending verified data** | `accident_records = 0`, `hotspot_zones = 0`, `ml_model_runs = 0`; no predictive metrics or validated hotspots claimed |

---

## 7. Proposed Geographic Accident Analysis *(Future Work)*

Subject to formal custodian approval and receipt of anonymized geographic records (or approved spatial alternatives):
- Spatial validation and CRS verification (`EPSG:4326`) with explicit handling of any required schema extensions (`source_accident_id`, nullable casualty counts, positional accuracy/generalization metadata).
- Reproducible spatial hotspot clustering and corridor density analysis distinguishing historical concentration from future crash prediction.
- Evaluation of incident-level temporal, severity, and contributing-factor patterns using only attributes actually present in the approved dataset.

---

## 8. Expected Academic Outcomes

- A working, auditable academic software prototype demonstrating responsible, non-fabricated road safety analytics using open-source GIS.
- Structured documentation comparing macro-level State/UT trends (`2021–2024`) separately from historical highway blackspot references (`2016–2018`).
- If authorized geographic data is received, reproducible spatial hotspot analysis and evidence-based safety observations limited strictly to the approved dataset's scope and documented accuracy.

---

## 9. Data Privacy and Ethical Considerations

- RoadShield requests **zero personally identifiable information (PII)** and excludes raw FIR narratives, contact details, licence/vehicle numbers, and medical records.
- Raw data directories (`data_pipeline/raw/`, `interim/`, `processed/`) are excluded from public version control via `.gitignore`.
- Any restricted dataset will be stored on institutionally approved, access-controlled systems (with encryption at rest verified separately by institutional IT where required; JWT authentication alone is not disk encryption).
- Public map visualization, external redistribution, and publication remain strictly prohibited unless explicitly authorized in writing by the data custodian.

---

## 10. Limitations and Dependencies

- **Current data dependency:** Real incident-level GPS mapping, hotspot detection, and Scikit-learn risk modeling cannot be executed or claimed until authorized verified data is obtained.
- **Historical dataset gaps:** MoRTH `2016–2018` blackspots omit GPS coordinates, exclude 6 non-reporting States/UTs, contain `27` unspecified `'NH'` entries, `9` accident / `8` fatality sum mismatches, and `111` non-plain-numeric chainage formatting notes. MoRTH Annexure 2 (`2021–2024`) has `source_url = NULL` and marks `2022` road-length rates as provisional.
- **Schema/code prerequisites:** Persistent source-ID deduplication, nullable `fatalities`/`injuries`, positional-accuracy storage, generalized-coordinate rendering, and `LineString`/grid tables require future schema/API extensions if required by an approved dataset.
- **Institutional status:** No external government agency, IIT research centre, or data custodian has yet reviewed, endorsed, or approved data access for this project.

---

## 11. Official Data Sources Currently Documented

1. **Ministry of Road Transport and Highways (TRW), Government of India** — *Road Accidents in India — Annexure 2 (2024)* (`Transport_2024_Annexure_2.csv`; 148 normalized rows, 2021–2024; `source_url` currently `NULL`).
2. **Ministry of Road Transport and Highways (TRW), Government of India** — *States wise list of top ten black spots from 2016 to 2018* (`RA2019_A52.csv`; 273 rows, 2016–2018; [data.gov.in resource](https://data.gov.in/resource/states-wise-list-top-ten-black-spots-2016-2018)).
3. **National Crime Records Bureau (NCRB)** — *Accidental Deaths & Suicides in India (ADSI)* (reference catalog only; not imported).
4. **Tamil Nadu Transport Department (`tnsta.gov.in`) / RADMS / TNGIS & MoRTH/NIC iRAD–eDAR** — documented restricted institutional platforms (reference only; no data accessed or approved).
