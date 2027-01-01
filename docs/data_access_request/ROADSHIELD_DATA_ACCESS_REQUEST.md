# RoadShield — Formal Academic Data-Access Request Letter

> **STATUS: DRAFT TEMPLATE — NOT SENT.**  
> Replace every `[bracketed placeholder]` with verified institutional details before review and signature. Confirm recipient designations, postal addresses, and email addresses directly on the official portal immediately before dispatch. **Do not send without formal institutional approval.**  
> No organization listed below has agreed to provide data, approved access, or endorsed RoadShield.

---

## Recipient Blocks (Select One Primary Addressee per Submission)

### Option 1 — CoERS / RBG Labs, IIT Madras *(Academic Guidance & Referral)*
*Source note: Contact details observed on `iitm.ac.in` (`Stage 6.2`). Re-confirm current faculty/office designation on `coers.iitm.ac.in` before sending.*

```text
To,
[Unverified current title — confirm on coers.iitm.ac.in: e.g., The Head / Faculty Director],
Centre of Excellence for Road Safety (CoERS) / RBG Labs,
Room No. ED 305 / ED 315, Department of Engineering Design,
Indian Institute of Technology Madras (IIT Madras),
Chennai – 600036, Tamil Nadu, India
Email: vboffice@rbg.iitm.ac.in  (verify active inbox before sending)
CC: office@rbg.iitm.ac.in
Phone: +91 44 2257 5618
```
*Inquiry focus:* Guidance on whether an anonymized academic research extract from iRAD / e-DAR or related Tamil Nadu studies may be requested, and the appropriate approval pathway for an academic project.

---

### Option 2 — MoRTH / NIC iRAD–eDAR Project Management Unit *(National Data-Access Inquiry)*
*Source note: Email addresses observed on `parivahan.gov.in` (`irad.parivahan.gov.in`). Postal address, nodal officer designation, and active status of `pmu.irad@gmail.com` are **unverified** — confirm directly on `morth.gov.in` / `irad.parivahan.gov.in` before sending.*

```text
To,
[Unverified — confirm Nodal Officer / Project Director designation],
Project Management Unit (iRAD / e-DAR),
Ministry of Road Transport and Highways (MoRTH), Government of India,
[Postal address unverified — confirm on morth.gov.in]
Email: pmu.irad@nic.in  (verify active inbox before sending)
CC: pmu.irad@gmail.com  (unverified — confirm active inbox before sending)
```
*Inquiry focus:* Formal inquiry regarding institutional eligibility and procedure for obtaining an anonymized, non-PII historical extract from the national iRAD / e-DAR database.

---

### Option 3 — Tamil Nadu Commissionerate of Transport and Road Safety *(State-Level Data-Access Inquiry)*
*Source note: Address and email appeared in secondary directory listings referencing `tnsta.gov.in`; treat officer designation, postal address, and email activity as **unverified — confirm directly on `tnsta.gov.in` / `tn.gov.in`** before sending.*

```text
To,
[Unverified — confirm current designation: e.g., The Transport Commissioner],
Commissionerate of Transport and Road Safety, Government of Tamil Nadu,
Ezhilagam, PWD Estate, Chepauk, Triplicane,
Chennai – 600005, Tamil Nadu, India  (verify on tnsta.gov.in before sending)
Email: tc.tn@nic.in  (unverified — confirm active official inbox on tnsta.gov.in)
```
*Inquiry focus:* State-level inquiry for anonymized historical road-accident spatial data (e.g., RADMS / e-DAR extracts) or referral to the appropriate Tamil Nadu Police / State Traffic Planning Cell / Highways Department custodian.

---

### Option 4 — Tamil Nadu e-Governance Agency (TNeGA) / TNGIS *(Geospatial Sharing Guidance — Only if Referred by Data Owner)*
*Source note: Official nodal agency for the Tamil Nadu Data Policy and TNGIS (`tngis.tn.gov.in`). **Specific nodal officer name, postal address, and data-request email are unverified** — obtain directly from `tnega.tn.gov.in` / `tngis.tn.gov.in` upon referral.*

```text
To,
[Unverified — confirm Nodal Officer / Chief Executive Officer designation],
Tamil Nadu e-Governance Agency (TNeGA) — TNGIS Geospatial Division,
[Postal address unverified — confirm on tnega.tn.gov.in]
Email: [Unverified — confirm on tnega.tn.gov.in / tngis.tn.gov.in]
```
*Inquiry focus:* Geospatial sharing guidelines, applicable agreement/pricing framework under the Tamil Nadu Data Policy, and approved layer access — submitted only if referred by the owning line department (Transport, Police, or Highways).

---

## Formal Request Letter Body

```text
[PLACE ON OFFICIAL COLLEGE / UNIVERSITY LETTERHEAD]

Reference No.: [INST/DEPT/YEAR/XXX]
Date: [DD Month YYYY]

[INSERT SELECTED RECIPIENT BLOCK FROM ABOVE]

Subject: Request for Anonymized, Non-PII Historical Road Accident Geographic
         Data (or Approved Spatial Alternative) for Academic Research —
         Project "RoadShield"

Respected Sir / Madam,

On behalf of [Department Name], [Institution Name], we respectfully request
your guidance and, if permissible, authorization to access an anonymized,
non-personally identifiable historical road accident dataset covering
[Requested Region, e.g., Tamil Nadu / selected National Highway corridors / India]
for the period [Requested Years, e.g., 2021–2024] strictly for non-commercial
academic research and education.

1. Project Overview and Academic Purpose
   "RoadShield — Road Accident Hotspot & Safety Analytics" is an academic road
   safety intelligence platform developed within [Degree / Course / Research
   Program] under the supervision of [Faculty Guide Name, Designation]. Built
   using open-source technologies (React, TypeScript, FastAPI, PostgreSQL with
   PostGIS, and Leaflet with OpenStreetMap), RoadShield aims to study historical
   road-accident patterns, severity distributions, hotspot concentrations, and
   evidence-based safety planning using exclusively verified data. No synthetic
   or fabricated accident records are generated or displayed.

2. Current Data Status & Why Existing Public Datasets Are Insufficient
   RoadShield currently contains zero verified incident-level geographic
   accident records (accident_records: 0 rows) and zero identified hotspot zones
   (hotspot_zones: 0 rows); consequently, the Accident Map displays no accident
   markers. Two publicly available Ministry of Road Transport and Highways
   (MoRTH) datasets are already integrated strictly separately:
     - State/UT annual aggregate accident counts and exposure rates (Annexure 2,
       2021–2024; 148 rows), which provide macro-level totals without incident
       dates, severity breakdowns, or geographic coordinates.
     - Official top-ten highway blackspot reference records (2016–2018; 273 rows,
       including 10 Tamil Nadu entries), which provide highway chainage and
       textual location descriptions only, with no latitude/longitude coordinates.
   Neither dataset permits reproducible coordinate-based hotspot identification,
   corridor-level spatial queries, or incident-level severity mapping.

3. Data Requested (Strictly Excluding Personally Identifiable Information)
   We respectfully request an anonymized historical extract matching the attached
   Technical Dataset Specification (ROADSHIELD_DATA_SPECIFICATION.md). We do
   NOT request, require, or wish to receive any personally identifiable
   information (PII), including names, contact numbers, addresses, Aadhaar or
   driving-licence numbers, vehicle registration numbers, FIR narratives, or
   medical/hospital records.

   Along with any releasable extract, we kindly request:
     - An official data dictionary / codebook for all coded attributes;
     - The coordinate reference system (CRS) and estimated positional accuracy;
     - Exact reporting period, geographic coverage, and known completeness or
       missing-value limitations; and
     - Written licensing, attribution, and reuse conditions.

4. Generalized or Aggregated Spatial Alternatives
   If exact incident-level latitude/longitude coordinates cannot be released for
   privacy, operational, or policy reasons, we would welcome an approved
   alternative such as generalized/rounded coordinates (with documented
   generalization radius), verified road-segment or corridor-level identifiers
   with geometry, fixed spatial grid summaries, or audited district-level
   breakdowns with documented methodology.

5. Visualization, Publication, and Data Protection Commitments
   Exact GPS or coordinate-level map visualization remains strictly subject to
   your prior written permission. We request written clarification on whether:
     - Anonymized records or approved spatial aggregates may be displayed on an
       authenticated, non-public academic demonstration map (JWT-protected local
       or institutional deployment); and
     - Aggregated charts, tables, and summary findings may be cited in our
       academic thesis, project report, or peer-reviewed research publications.

   Our project team will not display any restricted data on a public map, commit
   raw datasets to public repositories (including GitHub), redistribute data to
   third parties, or attempt re-identification. Attached is our draft Data
   Protection & Non-Redistribution Undertaking
   (ROADSHIELD_DATA_PROTECTION_UNDERTAKING.md), and we are prepared to execute
   any official NDA, Data Sharing Agreement (DSA), or institutional MoU required
   by your office.

6. Enclosures
   1. Institutional Recommendation Letter signed by [HOD / Dean / Registrar]
   2. Academic Project Synopsis — RoadShield (ROADSHIELD_PROJECT_SYNOPSIS.md)
   3. Technical Dataset Specification (ROADSHIELD_DATA_SPECIFICATION.md)
   4. Draft Data Protection Undertaking (ROADSHIELD_DATA_PROTECTION_UNDERTAKING.md)
   5. Student Bonafide Certificate (attach if required by the receiving authority)

We kindly request your advice on the applicable approval procedure, required
forms, custodian referrals, or any eligible dataset that may be shared for
non-commercial academic research.

Thank you for your time and consideration.

Yours sincerely,

[Signature]                                  [Signature & Institutional Seal]
[Student / Principal Applicant Name]         [Faculty Guide / HOD Name]
[Program / Roll Number]                      [Designation, Department]
[Institutional Email] | [Phone]              [Institution Name]
                                             [Official Institutional Email]
```
