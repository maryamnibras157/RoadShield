# RoadShield — Draft Data Protection & Non-Redistribution Undertaking

> **STATUS: DRAFT TEMPLATE — NOT EXECUTED.**  
> This undertaking is prepared for institutional review and customization before signing. **Signing or submitting this document does not guarantee data access approval**; final terms remain solely with the providing government authority or data custodian.

---

## Undertaking Statement

I/We, the undersigned applicant(s) and supervising academic authority representing **[Institution Name]**, **[Department Name]**, hereby undertake that if any restricted, anonymized, or research-grade historical road-accident dataset ("the Dataset") is provided by **[Providing Authority / Data Custodian Name]** for the academic project **"RoadShield — Road Accident Hotspot & Safety Analytics"**, we will adhere to the following conditions (subject to formal institutional review and the custodian's final written terms):

1. **No Collection or Storage of Personally Identifiable Information (PII):**  
   We will not request, collect, ingest, link, or store any PII. If any record inadvertently contains personal identifiers (names, phone numbers, addresses, government IDs, licence numbers, vehicle registration numbers, FIR narratives, or medical details), we will halt processing immediately, securely notify the data custodian, and follow their written instructions for quarantine or deletion.

2. **No Re-Identification Attempts:**  
   We will not attempt to re-identify any individual, household, vehicle, driver, victim, witness, or specific criminal/civil case — whether independently or by combining the Dataset with external sources, news reports, court records, or social media.

3. **Access-Controlled Storage & Conditional Encryption:**  
   Approved data will be stored exclusively on **institutionally approved, access-controlled systems** accessible only to authorized project members named in the approval letter.  
   - **Encryption at rest** will be enabled where supported and required by institutional IT policy and the custodian's written terms.  
   - Actual host/disk/database encryption configuration **must be independently verified by institutional IT before this undertaking is signed**; encryption at rest is **not** claimed as an existing built-in capability of the RoadShield application.  
   - RoadShield's application-layer **JWT authentication controls user access only and is not equivalent to disk or database encryption at rest.**

4. **No Public Redistribution:**  
   We will not sell, lend, publish, mirror, email externally, or redistribute raw or row-level extracts of the Dataset to any third party, organization, or external platform without prior written authorization from the data custodian.

5. **No Raw-Data Upload to Public Repositories:**  
   No raw or derived row-level copy of the Dataset will be committed or uploaded to public version-control repositories (including GitHub, GitLab, Kaggle, Hugging Face, Zenodo, or public cloud storage buckets). Data directories (`data_pipeline/raw/`, `data_pipeline/interim/`, `data_pipeline/processed/`) will remain excluded via `.gitignore`.

6. **Academic & Non-Commercial Use Only:**  
   The Dataset will be used strictly for the approved, non-commercial academic objectives stated in the submitted project synopsis and data-access request. Any change of project scope, institution, or investigator requires prior written approval from the custodian.

7. **No Public Map Visualization Unless Explicitly Permitted:**  
   Row-level or coordinate-level spatial records will **not** be displayed on any publicly accessible web map, open demo URL, or unauthenticated dashboard. Visualization inside an authenticated local/academic environment (such as RoadShield's JWT-protected interface) or publication of generalized maps will occur **only if explicitly permitted in writing** by the data custodian.

8. **Mandatory Source Attribution & Honest Representation:**  
   Every report, chart, thesis section, presentation, or derived aggregate will clearly cite the providing custodian, dataset title, reporting period, geographic precision limitations, and any anonymization/generalization applied. No synthetic, fabricated, or interpolated coordinates will be mixed with or represented as authentic records.

9. **Retention, Archival, and Deletion Compliance:**  
   Retention and deletion of the Dataset (covering `[Start Date]` to `[End Date]`, or the period specified by the custodian) will follow **institutional IT policies** and the **custodian's written requirements**, subject to formal institutional approval.  
   - Upon expiry, project completion, or written request from the custodian, the project team will delete all local copies, staging files, and database imports under its direct control.  
   - Where institutional systems maintain automated or managed backups that the project team cannot independently control, deletion or expiry of those backups will be coordinated with institutional IT in accordance with approved retention policies, and written confirmation will be provided where supported by institutional procedures.

10. **Compliance with Additional Agreements & Laws:**  
    We will execute and comply with any formal Non-Disclosure Agreement (NDA), Data Sharing Agreement (DSA), Institutional Memorandum of Understanding (MoU), or pricing/licensing schedule specified by the custodian, as well as applicable Indian data-protection and privacy laws (including applicable provisions of the Digital Personal Data Protection Act and RTI Act privacy exemptions).

---

## Signatures (To Be Completed Only Upon Institutional & IT Review)

| Role | Name & Designation | Signature | Date |
|---|---|---|---|
| **Principal Applicant / Student** | `[Full Name, Roll No., Program]` | `____________________` | `[DD/MM/YYYY]` |
| **Faculty Guide / Supervisor** | `[Full Name, Designation]` | `____________________` | `[DD/MM/YYYY]` |
| **Head of Department (HOD) / Institutional Authority** | `[Full Name, Designation, Seal]` | `____________________` | `[DD/MM/YYYY]` |

*Note: This draft template is not legal advice. Institutional legal, administrative, and IT-security review is required prior to signing this undertaking or any binding NDA, DSA, or MoU.*
