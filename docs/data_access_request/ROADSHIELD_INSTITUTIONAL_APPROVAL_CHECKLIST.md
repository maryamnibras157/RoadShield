# RoadShield — Institutional Approval & Submission Checklist

> **STATUS: PREPARATION CHECKLIST — NO SUBMISSION MADE.**  
> Use this checklist to review required internal documents and potential custodian conditions **before** dispatching any request. Requirements vary by receiving authority — conditional items below are **not** universally mandatory.

---

## A. Institutional Review Items (Prepare Internally Before Dispatch)

- [ ] **HOD / Faculty Guide Review & Recommendation** — Internal academic review of the request package, confirming supervision, non-commercial research scope, and active project oversight.
- [ ] **Project Synopsis** — Reviewed copy of [ROADSHIELD_PROJECT_SYNOPSIS.md](ROADSHIELD_PROJECT_SYNOPSIS.md) (with all institutional placeholders replaced).
- [ ] **Official College / University Letterhead & Authorized Signature** — Finalized [ROADSHIELD_DATA_ACCESS_REQUEST.md](ROADSHIELD_DATA_ACCESS_REQUEST.md) placed on official letterhead with reference number, date, authorized signature, and institutional seal.
- [ ] **Technical Dataset Specification & Draft Undertaking** — Attach [ROADSHIELD_DATA_SPECIFICATION.md](ROADSHIELD_DATA_SPECIFICATION.md) and reviewed [ROADSHIELD_DATA_PROTECTION_UNDERTAKING.md](ROADSHIELD_DATA_PROTECTION_UNDERTAKING.md).
- [ ] **Student Bonafide Certificate** *(if required by the institution or receiving authority)* — Confirms active enrolment of the student applicant(s).
- [ ] **Recipient Contact Verification** — Directly verify current officer designation, postal address, and active email inbox on the official portal (`coers.iitm.ac.in`, `morth.gov.in`, `irad.parivahan.gov.in`, `tnsta.gov.in`, `tnega.tn.gov.in`, or `tngis.tn.gov.in`) immediately before dispatch.

---

## B. Authority-Dependent Items (Conditional — Only If Requested by Custodian)

- [ ] **Non-Disclosure Agreement (NDA)** — Required only if specified by the custodian for restricted/non-public extracts.
- [ ] **Data Sharing Agreement (DSA) or Institutional MoU** — May be required by MoRTH/NIC, TNeGA/TNGIS, Tamil Nadu departments, or IIT Madras for controlled research access.
- [ ] **Ethics / IRB Approval** — May be requested if the receiving authority classifies anonymized crash/injury microdata as requiring ethics oversight.
- [ ] **Data Fees or Academic Waiver Confirmation** — Confirm in writing whether any pricing schedule applies (e.g., under the Tamil Nadu Data Policy for non-open datasets) or whether academic waivers exist.
- [ ] **Additional Security Requirements (incl. Encryption at Rest)** — Verify institutional host/disk/database encryption and backup-deletion controls before signing any security undertaking (RoadShield JWT authentication alone does **not** provide disk/database encryption).
- [ ] **Written Map Visualization & Publication Permission** — Required before rendering coordinate-level restricted records on any authenticated demo map or publishing generalized maps externally.

---

## C. Pre-Dispatch Technical Readiness Checks (Internal)

- [ ] Confirm `.gitignore` excludes `data_pipeline/raw/`, `data_pipeline/interim/`, `data_pipeline/processed/`, and data/report extensions (`*.csv`, `*.pdf`, `*.geojson`, `*.gpkg`, `*.shp`, etc.).
- [ ] Confirm every `[bracketed placeholder]` is replaced across all enclosed documents.
- [ ] Confirm **zero** PII fields are requested anywhere in the package.
- [ ] Confirm **no** unverified claims of prior approval, government partnership, live GPS accident mapping, or validated ML prediction appear in the letter or synopsis.
- [ ] Retain a dated PDF copy of the signed packet and track reference numbers internally.

---

## D. Proposed Outreach Sequence

| Step | Target Authority | Purpose | Status |
|---:|---|---|---|
| 1 | **CoERS / RBG Labs, IIT Madras** | Academic guidance & referral for iRAD / e-DAR research access | Not contacted |
| 2 | **MoRTH / NIC iRAD–eDAR PMU** | National data-access procedure inquiry (copy / follow-up) | Not contacted |
| 3 | **Tamil Nadu Commissionerate of Transport & Road Safety** | State-level RADMS / e-DAR inquiry or referral to TN Police / Highways Dept. | Not contacted |
| 4 | **TNeGA / TNGIS** | Geospatial sharing policy & agreement terms *(only if referred by the data owner)* | Not contacted |

---

## E. Post-Approval Compliance (Only After Written Permission Is Granted)

- [ ] Record custodian approval reference, licence terms, retention deadline, and citation wording in `dataset_sources` metadata.
- [ ] Verify SHA-256 checksum and perform isolated PII screening **before** staging or importing any file.
- [ ] Evaluate whether schema extensions are needed (e.g., `source_accident_id`, nullable `fatalities`/`injuries`, `positional_accuracy_m`, generalized-coordinate map handling) **before** importing.
- [ ] Keep newly authorized geographic records strictly separate from `state_annual_statistics` (`2021–2024`) and `official_blackspots` (`2016–2018`).
- [ ] Coordinate retention/deletion of working copies and managed backups with institutional IT prior to expiry.
