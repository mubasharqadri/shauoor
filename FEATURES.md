> **Release safety update (2027-01-01):** [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) supersedes automatic database initialization, demo credential, backup, and financial import instructions below. Use the explicit guarded provisioner and additive patch.

# Shauoor Welfare Society — Complete Developed Features Documentation

> **Full-Stack NGO Management, Transparency Portal & Double-Entry ERP**
>
> <!-- SYNC:METRICS:START -->
- **Node.js Target:** `24.14.1` (`.nvmrc` / `.node-version`) · **TypeScript Target:** `ES2024`
- **Framework:** Next.js `^16.5.3` (App Router + `(erp)` server-layout auth guard) · React `^19.3.1` · Tailwind CSS `^4.3.5`
- **Database:** PostgreSQL + Drizzle ORM `^0.45.4` (`pg` `^8.23.1`)
- **Scale:** `46` PostgreSQL tables · `106` explicit Drizzle indexes (`152` total PG indexes) · `99` API route handlers · `51` UI pages · `199` source files under `src/`
- **Last Synced:** `2026-12-29`
<!-- SYNC:METRICS:END -->

---

## Table of Contents

1. [Demo Credentials & Quick Access](#1-demo-credentials--quick-access)
2. [Public Website (No Login Required)](#2-public-website-no-login-required)
3. [Donor Impact Portal](#3-donor-impact-portal)
4. [Volunteer / Helper Portal](#4-volunteer--helper-portal)
5. [ERP Dashboard](#5-erp-dashboard)
6. [Donations Module](#6-donations-module)
7. [CRM Module](#7-crm-module)
8. [HRM & Payroll Module](#8-hrm--payroll-module)
9. [Double-Entry Accounting Module](#9-double-entry-accounting-module)
10. [Field Operations — Missions](#10-field-operations--missions)
11. [Content, Media & Vendors](#11-content-media--vendors)
12. [Administration, RBAC Security & Audit Compliance](#12-administration-rbac-security--audit-compliance)
13. [Setup & Cascading Geography](#13-setup--cascading-geography)
14. [Database Backup & Bulk CSV Upload](#14-database-backup--bulk-csv-upload)
15. [Print & Export Engine](#15-print--export-engine)
16. [Database Schema Inventory (All 45 Tables)](#16-database-schema-inventory-all-45-tables)

---

## 1. Demo Credentials & Quick Access

| Portal / Role | Login URL | Email | Password | Access Scope |
|---|---|---|---|---|
| **ERP Super Admin** | `/login` | `admin@shauoor.org` | `[obsolete credential removed; set a unique password]` | Full unrestricted access (`*`) |
| **ERP Finance & Accounts** | `/login` | `accounts@shauoor.org` | `[obsolete credential removed; set a unique password]` | Accounting, Receipts, Disbursements, Vendors |
| **ERP HR Manager** | `/login` | `hr@shauoor.org` | `[obsolete credential removed; set a unique password]` | Employees, Attendance, Leaves, Payroll, Advances, Loans |
| **ERP Field & CRM Officer** | `/login` | `field@shauoor.org` | `[obsolete credential removed; set a unique password]` | Field Missions, Donees, Campaigns, Leads, Media, Posts |
| **Donor Impact Portal** | `/donor/login` | `donor@demo.org` | `[obsolete credential removed; set a unique password]` | Personal receipts, supported donees, field impact media |
| **Volunteer / Helper Portal** | `/volunteer/login` | `volunteer@demo.org` | `[obsolete credential removed; set a unique password]` | Assigned missions, self-join, mobile result submission |

---

## 2. Public Website (No Login Required)

| Page | URL | API Endpoint | Implemented Capabilities |
|---|---|---|---|
| **Home** | `/` | `/api/public/home` | Hero banner with live PostgreSQL stats (Total Collected, Total Disbursed, Lives Touched, Active Donors), featured campaigns, open field missions, latest stories, and portal entry cards |
| **About** | `/about` | `/api/public/about` | Mission, Vision, History, and Accountability Principles loaded dynamically from `site_pages` |
| **Campaigns** | `/campaigns` | `/api/public/campaigns` | All 8 humanitarian campaigns (*Maan Ghar, Qurbani, Eid, Langar, Ramadan Ration, Orphan Education, Medical Relief, Clean Water Wells*) with progress bars |
| **Campaign Detail** | `/campaigns/[slug]` | `/api/public/campaigns?slug=` | Detailed goal progress, dates, description, and linked field media gallery |
| **Stories & Gallery** | `/stories` | `/api/public/stories` | Daily columns, field updates, ground reports, plus full photo & video impact gallery |
| **Story Detail** | `/stories/[slug]` | `/api/public/stories?slug=` | Full article reader with author, category, and publication date |
| **Public Missions** | `/missions` | `/api/public/missions` | Publicly shared rescue/relief missions showing urgency, area/city, and team capacity |
| **Mission Detail** | `/missions/[id]` | `/api/public/missions/[id]` | Full brief, assigned helpers, verified field outcomes, and one-click **"Join This Mission"** for signed-in volunteers |
| **Financial Transparency** | `/transparency` | `/api/public/transparency` | Live **Income & Expenditure Account** and **Balance Sheet** computed directly from active double-entry vouchers with fiscal year filter |
| **Contacts** | `/contacts` | `/api/public/contacts` | Contact & CSR inquiry form persisted directly to `contact_messages` |

---

## 3. Donor Impact Portal

- **Login & Auth (`/donor/login` · `/api/portal/donor/*`)**: Separate `httpOnly` cookie authentication (`shauoor_donor_token`) backed by per-donor credentials (`portalEmail`, `passwordHash`, `portalActive`).
- **Donor Dashboard (`/donor/dashboard`)**:
  - Live summary cards: **Total Contributed**, **Official Receipts**, **Lives Touched**, and **Supported Families**.
  - **Supported Donees**: Beneficiary cards with photos, category, problem type, family size, and case summary.
  - **Impact Media**: Field photos and videos linked to supported donees and receipts.
  - **Month-Wise Support Schedule**: Month-by-month breakdown from `donation_distributions` showing allocated vs. disbursed amounts.
  - **Official Receipt History**: Receipt numbers, dates, accounting voucher references, instrument numbers, and remarks.

---

## 4. Volunteer / Helper Portal

- **Registration (`/volunteer/register` · `/api/portal/volunteer/register`)**: Self-registration capturing full name, email, password, phone, city, helper type (`Student`, `Citizen`, `Professional`, `Philanthropist`, `Social Worker`), and skills.
- **Login (`/volunteer/login` · `/api/portal/volunteer/*`)**: Separate `httpOnly` cookie session (`shauoor_volunteer_token`).
- **Helper Dashboard (`/volunteer/dashboard`)**:
  - Assigned missions list with due dates, urgency badges, location, and admin instructions.
  - Field result submission form: select assigned mission, outcome (`success`, `partial`, `pending`, `failed`), GPS/area location, feedback report, mobile/PC photo & video upload (`/api/upload`), and **"Share on public website"** toggle.
  - Direct self-join capability on `/missions/[id]`.

---

## 5. ERP Dashboard

- **Protected Route (`/dashboard` · `/api/dashboard`)**: Permission-gated (`dashboard.view`) overview with:
  - **8 Live KPI Cards**: Total Collected, Total Disbursed, Registered Donors, Active Donees, Employees, Active Campaigns, Open CRM Leads, Posted Vouchers.
  - **6-Month Collection vs. Disbursement Chart**: Monthly bar comparison built from active receipts and paid disbursement batches.
  - **Fund / Cost-Center Breakdown**: Conic donut + horizontal percentage progress bars.
  - **Operational Lists**: Recent donation receipts (with clickable voucher ref), recent disbursement batches (with workflow status badges), and Top 5 Donors leaderboard.

---

## 6. Donations Module

### 6.1 Donors (`/donations/donors` · `/api/donations/donors`)
- Full CRUD modal organized in 7 sections: **Identity** (photo upload, CNIC, guardian, gender, DOB, occupation, religion, nationality, blood group), **Membership & Tax** (auto-suggest next membership no + live duplicate check, NTN, STN), **Cascading Location** (`Country → Province → District → City → Area` with inline area creation), **Contact**, **Support & Portal Credentials** (`portalEmail`, password reset, `portalActive`), **Destitute Reference**, and **Remarks**.
- Nationality and remarks are real record fields: visible in the list columns, included in Excel/CSV/PDF exports, and carried onto the printed registration form — which prints geography **names** (country, province, district, city, area), never ids.
- Search, type/support filters, Excel/PDF/CSV export and A4 list print (Portrait/Landscape toggle). **Excel/CSV carry every table column; PDF and the A4 print show only the important columns** so documents stay short and readable.
- **Registration form print** (A4/A5): branded head with photo + registration number, one hairline card per form section, geography **names** and a four-way signature strip. The preview window has **Previous / Next / Edit / Print** buttons, so the operator can walk neighbouring donors (or jump straight into the edit form) without going back to the list.
- CSV template & import, and per-row audit history.

### 6.2 Donees (`/donations/donees` · `/api/donations/donees`)
- Full CRUD organized in 7 sections: **Identity** (donee type, category, problem type, case status, photo, 30+ nationalities, qualifications, occupations), **Contact & Cascading Location** (phone plus **mobile no**), **Registration** (membership no, **membership date**, duplicate check), **Family Survey** (home status, work ability, men/women/boy/girl counts, family & personal income), **Case & Verification** (searchable **Case Coordinator** dropdown fed by the Case Coordinators register), **Bank Details**, and **Remarks**.
- Donee lists, exports and the printed registration form resolve geography ids to names and show the coordinator by name.
- Same document behaviour as donors: Excel exports every column, PDF/print stay curated, and the registration-form preview offers Previous / Next / Edit / Print.

### 6.3 Case Coordinators (`/donations/case-coordinators` · `/api/donations/case-coordinators`)
- Standalone register of the field officers who own beneficiary cases: code, name, designation, CNIC, city (searchable lookup), mobile/phone/email, address, active flag and remarks.
- Backs the searchable **Case Coordinator** dropdown on the Donee form (`/api/options?entity=caseCoordinators`); picking one stores the coordinator id **and** the coordinator name on the donee.

### 6.4 Donation Receipts (`/donations/receipts` · `/api/donations/receipts`)
- Master-detail receipt creation with multiple beneficiary detail lines and fund restriction toggle.
- **Month-Wise Release Schedule (auto, then editable)**: one donation may cover one month or many. `fromDate → toDate` is split into equal monthly amounts in `donation_distributions`, and every line shows that schedule in the form — expand it and type a different amount for any month (e.g. 60 % in the first month). The schedule must still add up to the line, so the receipt and the schedule can never disagree; “Reset to equal split” restores the automatic figures. The same month-wise schedule drives disbursements.
- **Purpose & NGO operations share**: each receipt is either **Program** (beneficiary support, needs lines) or **NGO Operations** (core funding for salaries, rent, utilities — no beneficiary lines, no schedule). A programme donation can also carry an **NGO share %** that is kept for running costs; the form shows donation → NGO share → to beneficiaries live, and only the beneficiary part is scheduled for release.
- **Automatic Double-Entry Voucher Posting**: Automatically posts `CRV` (Cash Receipt) or `BRV` (Bank Receipt) — `Dr Cash/Bank`, `Cr Donation Income / Zakat Income` with donor partner subledger link. When an NGO share is deducted the credit is split: `Cr Donation Income` for the programme part and `Cr NGO Operations Income (4030)` for the running-cost part, so programme income is never overstated. A core-funding receipt credits `4030` directly.
- **CSV import posts vouchers too**: rows that share a receipt number (or a donor + date) become one receipt; every imported receipt is saved and its CRV/BRV voucher is posted automatically, exactly like the form. The import summary reports how many vouchers were posted, and any voucher problem is shown as a warning instead of losing the donation.
- Actions: View details + monthly schedule, A4 Receipt Print, 80mm Thermal Print, Email PDF to donor (logged to `email_outbox`), Cancel (cancels linked voucher too), and Delete.
- **Single-receipt print** hydrates the receipt lines/distribution first (the grid endpoint stays light), then renders a professional A4/A5 receipt: donor & payment summary, amount in words, beneficiary lines, month-wise distribution, remarks and three signatures.
- List exports follow the same rule as donors: Excel = every column, PDF/print = important columns only. All documents use the ink-light house style (pale header wash, hairline grid, soft greys).

### 6.5 Disbursements (`/donations/disbursements` · `/api/donations/disbursements`)
- Batch → lines workflow (`draft → approved → paid / cancelled`) linking back to source donor receipts, donees, and cost centers.
- Workflow timestamps & staff tracking (`generatedBy`, `approvedBy`, `proceededBy`).
- Marking a batch **Paid** automatically posts a `CPV` or `BPV` payment voucher (`Dr Welfare Relief Expense`, `Cr Cash/Bank`).
- **Bank-portal import completes the batch**: uploading the membership list resolves every row to its donor + receipt, creates the batch and — because the file records money already paid out — posts the **CPV/BPV payment voucher and marks the batch Paid** in the same step, then refreshes each receipt's month-wise released amounts. An import dialog switch keeps the batch as a draft for review when approval is required first (a role without `disbursements.edit` always gets a draft).
- **Monthly disbursement basis**: each line settles one month of its receipt's schedule. Picking a receipt fills the open month and its remaining amount; the operator can switch to another month. Months show what is still open (`allocated − released`).
- **The schedule follows the money**: marking a batch paid, cancelling it or deleting it recalculates `donation_distributions.disbursed_amount` from the paid batches (idempotent — no double counting), so donors, receipts and the donor portal always show what has actually been released. Over-payments roll forward to the next month instead of being lost.
- **Beneficiary lines editor**: one heading row, one single-line row per beneficiary (membership no · donor · receipt ref · month · donee · amount · program · remark · remove) inside a horizontally scrollable sheet, with a live count badge and running total.
- A4/A5 Landscape batch sheet with grid lines: batch summary, one row per paid beneficiary including the schedule **month**, total in words and four signature lines. Single-batch print hydrates its lines first, so it never prints an empty sheet.

---

## 7. CRM Module

- **Campaigns (`/crm/campaings` & `/crm/campaigns`)**: Full CRUD for fundraising drives (`SMS`, `Email`, `WhatsApp`, `Event`, `Social`), target vs. raised amounts, cover photo, and public website feature toggle.
- **Leads (`/crm/leads`)**: Donor inquiry pipeline (`New → Contacted → Qualified → Converted / Lost`), lead source tracking, campaign linking, and staff assignment.
- **CRM Reports (`/crm/reports`)**: Lead pipeline stage chart, conversion rate KPI, total raised vs. target, and campaign performance table with Excel/PDF export.

---

## 8. HRM & Payroll Module

- **Employees (`/hrm/employees`)**: Complete employee records including per-employee shift timings (`timeIn`/`timeOut`), probation months, resign/rejoin history, structured JSON row editors (qualifications, work experience, family members, salary history), and **NADRA CNIC Verification** button (`CnicNadraInput` calling `/api/hrm/nadra` to auto-fill verified citizen details).
- **Attendance (`/hrm/attendance`)**:
  - Attendance register computing **late minutes** against each employee's own `timeIn` shift; `Absent`/`Leave` statuses auto-clear check-in/out times.
  - **Remote Work Requests**: Employee request workflow where HR approval automatically marks `Present (remote)` attendance across the date range while skipping Saturday/Sunday weekends.
  - Bulk CSV attendance import.
- **Leaves (`/hrm/leaves`)**: Supports `Casual`, `Sick`, `Annual`, `Maternity`, `Hajj`, `Umrah`, and `Special` leaves with automatic day count and HR approve/reject actions.
- **Salaries & Payroll (`/hrm/salaries` & `/hrm/salaries/generate`)**:
  - Editable **Pakistan Income Tax Slabs (Finance Act 2024–25)** in-place.
  - Monthly payroll preview with editable allowances, other deductions + descriptions, automatic tax calculation on annualized gross, loan installment recovery, and advance deduction.
  - Posts balanced `BPV` payroll voucher (`Dr Staff Salaries`, `Cr Withholding Tax Payable`, `Cr Bank`).
- **Employee Advances (`/hrm/advances`)**: Enforces company policies (cannot exceed monthly salary; after the 15th max 50% of salary; probation employees capped at pro-rata attended days). Approving automatically posts a `CPV` voucher (`Dr 1200 Staff Advances`, `Cr 1000 Cash`) with clickable `VoucherViewDialog`.
- **Employee Loans (`/hrm/loans`)**: Enforces company policies (not allowed during probation; max 3 months' salary combined cap; max 2 active loans; 1–12 monthly installments). Automatically calculates monthly payroll deduction and posts a `BPV` voucher (`Dr 1210 Staff Loans`, `Cr 1010 Bank`).
- **HRM Reports (`/hrm/reports`)**: Payroll by department (with Excel/PDF export), attendance summary, leave balance entitlement report, and active loans report.

---

## 9. Double-Entry Accounting Module

- **Chart of Accounts (`/accounting/accounts`)**: Account code, name, type (`Asset`, `Liability`, `Income`, `Expense`, `Equity`), opening balance, and **Control Account flag + Partner Class** (`donor`, `donee`, `vendor`).
- **Double-Entry Vouchers (`/accounting/vouchers`)**:
  - **Type-First 2-Step Wizard**: Choose `CRV`, `CPV`, `BRV`, `BPV`, `JV`, or `CV` before entering voucher lines.
  - Account dropdown grouped by type; entering Debit auto-clears Credit and vice versa; real-time Debit = Credit balance enforcement.
  - Partner subledger tagging (`donor`, `donee`, `vendor`) and **Analytical Distribution** cost-center percentage splits (`100%` validated).
  - Edit date/narration, Cancel (excluded from all financial statements), Delete, A4 voucher print (with PKR Crore/Lakh amount in words), and bulk CSV import grouped by voucher number.
- **Financial Statements (`/accounting/reports`)**: All 5 audited statements with date-range filters and cancelled-voucher exclusion:
  1. Trial Balance (Opening Dr/Cr, Period Dr/Cr, Closing Dr/Cr — verified balanced)
  2. Income & Expenditure Account
  3. Balance Sheet (Assets = Liabilities + Equity + Accumulated Surplus)
  4. Cash Flow Statement
  5. Statement of Changes in Financial Position
- **Analytical Distribution (`/accounting/analytical`)**: Cost-center allocation donut + bars and Expense Head × Program Matrix.
- **Partner Subledger (`/accounting/partners`)**: Donor Receivable (`1100`), Donee Payable (`2000`), and Vendor Payable (`2200`) control account reconciliation with expandable partner transaction ledgers.

---

## 10. Field Operations — Missions

- **Field Missions (`/field/missions` · `/api/field/missions`)**:
  - 13 built-in mission types + community-proposed custom types confirmed in `mission_types_custom`.
  - Cascading `Country → Province → District → City` + area text, max helper limit, and public website sharing toggle.
  - Multi-select volunteer search & assignment dialog with dispatch notes.
  - Full inspection modal showing assigned team (including public self-joins) and submitted mobile/PC field outcomes + media.

---

## 11. Content, Media & Vendors

- **Posts & Columns (`/posts`)**: Full CRUD for publishing stories, columns, and updates with cover photos and live publish toggle.
- **Media Library (`/media`)**: Upload photos/videos to `/public/uploads/` via `/api/upload` or link URLs to `Donee`, `Campaign`, `Mission`, `Post`, `Donor`, or `General`.
- **Vendors (`/vendors`)**: Supplier, contractor, and service provider directory reconciled with `2200 Vendor Payable Control`.

---

## 12. Administration, RBAC Security & Audit Compliance

- **Users (`/administration/users`)**: Staff user management with SHA-256 password hashing (`timingSafeEqual` verification) and role assignment.
- **Roles & Rights Matrix (`/administration/roles`)**: Interactive matrix across all 29 modules × 7 actions (`view`, `create`, `edit`, `delete`, `print`, `import`, `cancel`) plus wildcard rules (`*`, `module.*`, `*.print`). Automatically hides unauthorized sidebar items and blocks unauthorized API calls with `403`.
- **Audit Log (`/administration/audit`)**: Filterable audit trail across module, action, user, record ID, and date range with expandable column-level `old → new` value diffs and automatic masking of password fields.

---

## 13. Setup & Cascading Geography

- **Organization & Locations (`/setup/locations`)**: Full management of Companies, Countries, Provinces, Districts, Cities, Areas, and Cost Centers/Funds.

---

## 14. Database Backup & Bulk CSV Upload

- **Database Backup (`/database/backup`)**: Displays live PostgreSQL row counts across all 45 tables and provides a one-click SQL backup export (`/api/database/backup?download=sql`).
- **Bulk CSV Upload (`/database/upload`)**: 9 import targets (`Donors`, `Donees`, `Employees`, `Chart of Accounts`, `Cost Centers`, `Countries`, `Cities`, `Campaigns`, `CRM Leads`) with CSV template download, file parsing, preview table, and validated batch insert.

---

## 15. Print & Export Engine

Implemented in `src/lib/exports.ts` & `src/components/ExportButtons.tsx`:
- **Excel (`.xlsx`)**: Auto-sized column widths via `xlsx`.
- **PDF (A4)**: Branded header, alternating row table, and page numbers via `jspdf` + `jspdf-autotable`.
- **CSV**: UTF-8 BOM encoded for seamless Excel opening.
- **Print A4**: Portrait / Landscape toggle with `@page` CSS rules.
- **Thermal 80mm**: Monospace receipt formatting for POS printers.
- **Specialized A4 Forms**: Donor/Donee Registration Form, Donation Receipt with Month-Wise Schedule, Double-Entry Voucher with PKR Crore/Lakh `amountInWords()`, and Disbursement Batch Sheet.

---

## 16. Database Schema Inventory (Auto-Synced)

<!-- SYNC:TABLES:START -->
**46 PostgreSQL Tables (`106` explicit Drizzle indexes):**
1. `companies` · 2. `countries` · 3. `provinces` · 4. `districts` · 5. `cities` · 6. `areas` · 7. `cost_centers` · 8. `roles` · 9. `users` · 10. `audit_logs` · 11. `donors` · 12. `donees` · 13. `case_coordinators` · 14. `accounts` · 15. `vouchers` · 16. `voucher_lines` · 17. `voucher_analytical_lines` · 18. `donation_receipts` · 19. `donation_receipt_lines` · 20. `donation_distributions` · 21. `disbursement_batches` · 22. `disbursement_lines` · 23. `campaigns` · 24. `leads` · 25. `employees` · 26. `attendance_logs` · 27. `remote_work_requests` · 28. `leave_requests` · 29. `tax_slabs` · 30. `salary_runs` · 31. `salary_slips` · 32. `employee_advances` · 33. `employee_loans` · 34. `vendors` · 35. `volunteers` · 36. `missions` · 37. `mission_assignments` · 38. `mission_results` · 39. `posts` · 40. `media_assets` · 41. `contact_messages` · 42. `site_pages` · 43. `email_outbox` · 44. `mission_types_custom` · 45. `nadra_records` · 46. `donor_impact_links`
<!-- SYNC:TABLES:END -->

---

## 17. Related Documentation & Maintenance

- Technical Architecture & Engineering Reference: [`TECHNICAL_ARCHITECTURE.md`](./TECHNICAL_ARCHITECTURE.md)
- Windows / Linux / Web Installation Guide: [`INSTALLATION.md`](./INSTALLATION.md)
- Complete SQL Schema + Demo Dump: [`database/shauoor_ngo_complete.sql`](./database/shauoor_ngo_complete.sql)
- Keep documentation metrics & inventories synchronized during development:
  ```bash
  node scripts/sync-docs.mjs
  ```
