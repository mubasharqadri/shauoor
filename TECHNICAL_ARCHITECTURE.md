> **Release safety update (2027-01-01):** [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) supersedes automatic database initialization, demo credential, backup, and financial import instructions below. Use the explicit guarded provisioner and additive patch.

# Shauoor Welfare Society — Technical Architecture & Developer Reference

> **Living Technical Specification** — Maintained automatically via `node scripts/sync-docs.mjs` whenever routes, database tables, libraries, or components change during development.

<!-- SYNC:METRICS:START -->
- **Node.js Target:** `24.14.1` (`.nvmrc` / `.node-version`) · **TypeScript Target:** `ES2024`
- **Framework:** Next.js `^16.5.3` (App Router + `(erp)` server-layout auth guard) · React `^19.3.1` · Tailwind CSS `^4.3.5`
- **Database:** PostgreSQL + Drizzle ORM `^0.45.4` (`pg` `^8.23.1`)
- **Scale:** `46` PostgreSQL tables · `106` explicit Drizzle indexes (`152` total PG indexes) · `99` API route handlers · `51` UI pages · `199` source files under `src/`
- **Last Synced:** `2026-12-29`
<!-- SYNC:METRICS:END -->

---

## Table of Contents

1. [System Architecture & Runtime Topology](#1-system-architecture--runtime-topology)
2. [Node.js 24.14.x Compatibility & Toolchain](#2-nodejs-2414x-compatibility--toolchain)
3. [Authentication, Session Cookies & Proxy Boundary](#3-authentication-session-cookies--proxy-boundary)
4. [RBAC Permission Engine & API Enforcement](#4-rbac-permission-engine--api-enforcement)
5. [Database Layer, Schema Design & Seeding](#5-database-layer-schema-design--seeding)
6. [Generic CRUD Factory & Column-Level Audit Engine](#6-generic-crud-factory--column-level-audit-engine)
7. [Double-Entry Accounting & Financial Reporting Engine](#7-double-entry-accounting--financial-reporting-engine)
8. [Donations & Disbursements Data Flows](#8-donations--disbursements-data-flows)
9. [HRM Payroll, Tax Slabs & Policy Enforcement](#9-hrm-payroll-tax-slabs--policy-enforcement)
10. [Frontend Architecture, State & Optimistic Updates](#10-frontend-architecture-state--optimistic-updates)
11. [File Upload & Media Security](#11-file-upload--media-security)
12. [Print & Export Engine](#12-print--export-engine)
13. [Keeping Documentation & Database Updated During Development](#13-keeping-documentation--database-updated-during-development)
14. [Live Auto-Synced Codebase Inventory](#14-live-auto-synced-codebase-inventory)

---

## 1. System Architecture & Runtime Topology

```
┌────────────────────────────────────────────────────────────────────────────┐
│                           Browser / Mobile Client                          │
│  React 19 + Tailwind CSS 4 + TanStack React Query v5 + jsPDF / SheetJS     │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │ HTTPS / HTTP (httpOnly JWT Cookies)
┌───────────────────────────────▼────────────────────────────────────────────┐
│                   Next.js 16 App Router (Node.js 24.14.x)                  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ src/app/(erp)/layout.tsx (Server Auth Guard — ERP Cookie + DB Check) │  │
│  └────────────┬───────────────────────────────────────┬─────────────────┘  │
│               │ Public / Portal Routes                │ Protected ERP      │
│  ┌────────────▼──────────────┐          ┌─────────────▼─────────────────┐  │
│  │ Public Pages + Portals    │          │ App Router Pages (ErpShell)   │  │
│  │ /, /campaigns, /donor/*   │          │ /dashboard, /donations/*,     │  │
│  │ /volunteer/*, /missions/* │          │ /crm/*, /hrm/*, /accounting/* │  │
│  └────────────┬──────────────┘          └─────────────┬─────────────────┘  │
│               │                                       │                    │
│  ┌────────────▼───────────────────────────────────────▼─────────────────┐  │
│  │              Route Handlers: src/app/api/**/route.ts (92)            │  │
│  │  • requireAccess(module, action)   • createCrudHandlers()            │  │
│  │  • getDonorSession() / getVolunteerSession()                         │  │
│  │  • createVoucher() / computeFinancials() / logAudit()                │  │
│  └────────────────────────────┬─────────────────────────────────────────┘  │
└───────────────────────────────┼────────────────────────────────────────────┘
                                │ pg Pool (Parameterized Drizzle Queries)
┌───────────────────────────────▼────────────────────────────────────────────┐
│                     PostgreSQL 15/16/17 (app_db)                           │
│        45 Relational Tables · 103 Secondary Indexes · FK Constraints       │
└────────────────────────────────────────────────────────────────────────────┘
```

### Core Architectural Decisions
- **Single-Deployment Monolith with Strict Layer Boundaries**: UI pages live under `src/app/**/page.tsx`, backend API handlers under `src/app/api/**/route.ts`, domain logic under `src/lib/*`, reusable UI primitives under `src/components/*`, and persistence schema/seeding under `src/db/*`.
- **Zero-ORM-Bypass Integrity for Accounting**: Financial writes (`donation_receipts`, `disbursement_batches` on payment, `salary_runs`, `employee_advances` on approval, `employee_loans`, and manual `vouchers`) all pass through `createVoucher()` in `src/lib/posting.ts` to guarantee balanced debits/credits.
- **Zero-Config, Serverless-Safe Database Bootstrap**: Public and auth entry routes call `ensureSeeded()` (`src/db/seed.ts`). On a brand-new empty database it executes `database/shauoor_ngo_complete.sql` (all 45 tables + indexes + demo data); if tables exist but are empty it runs the Drizzle demo seed. A PostgreSQL session advisory lock (`pg_advisory_lock`) on a dedicated non-pooled client guarantees only one instance bootstraps, even across concurrent Vercel cold starts. The SQL dump is bundled into every serverless function via `outputFileTracingIncludes` in `next.config.ts`.
- **Serverless-Ready Infrastructure**: `src/db/index.ts` auto-enables TLS for cloud PostgreSQL (Neon/Supabase/RDS), limits pool size to `3` on serverless platforms, and reuses one pool per warm instance. `/api/upload` switches to inline base64 data-URL storage on read-only filesystems (Vercel/Netlify/Lambda).

---

## 2. Node.js 24.14.x Compatibility & Toolchain

| Component | Configuration / Version | Technical Details |
|---|---|---|
| **Node.js Pinning** | `.nvmrc` (`24.14.1`), `.node-version` (`24.14.1`) | Aligns local, CI, Docker, and cloud builds on Node 24 LTS (`Krypton`) |
| **TypeScript** | `tsconfig.json` (`target: "ES2024"`, `strict: true`) | Leverages Node 24 V8 13.6 native ES2024 features and `@types/node` `24.x` |
| **Builtin Imports** | `node:` prefix everywhere | `node:crypto`, `node:fs/promises`, `node:path`, `node:process` |
| **Native `.env` Loading** | Node 24 `--env-file=.env` + `dotenv` | Scripts such as `database/import-db.mjs` run natively without extra CLI flags |
| **Deprecated API Audit** | Zero legacy calls | Uses `new URL(...)` (no `url.parse()`), `Uint8Array` (no `SlowBuffer`), no `middleware.ts`/`proxy.ts` (route-group server layout guard instead), `timingSafeEqual` |
| **Static/Build Tooling** | `next typegen`, `tsc --noEmit`, `eslint .`, `next build` | Configured with Turbopack (`next.config.ts` sets `images.unoptimized: true`) |

---

## 3. Authentication, Session Cookies & Proxy Boundary

The system maintains **three completely isolated `httpOnly` cookie channels** signed with `HS256` via `jose` (`src/lib/jwt.ts`) so ERP staff, Donors, and Volunteers never collide even when logged in on the same browser:

| Channel | Cookie Name | Issuer Route | Verification Helper | Expiry |
|---|---|---|---|---|
| **ERP Staff** | `shauoor_erp_token` | `POST /api/auth/login` | `verifyErpToken()` + `getSessionUser()` | 7 days |
| **Donor Portal** | `shauoor_donor_token` | `POST /api/portal/donor/login` | `verifyPortalToken()` + `getDonorSession()` | 7 days |
| **Volunteer Portal** | `shauoor_volunteer_token` | `POST /api/portal/volunteer/login` & `/register` | `verifyPortalToken()` + `getVolunteerSession()` | 7 days |

### ERP Route Protection (`src/app/(erp)/layout.tsx`)
- All protected ERP pages live inside the **`(erp)` route group** (`src/app/(erp)/dashboard`, `donations`, `crm`, `hrm`, `accounting`, `field`, `administration`, `setup`, `database`, `posts`, `media`, `vendors`). Route groups do not change URLs (e.g. `/dashboard`, `/donations/donors` stay the same).
- The group's **server layout** calls `getSessionUser()` (JWT verification + live PostgreSQL `active`/permission re-check) on the Node.js runtime and `redirect("/login")` for unauthenticated or deactivated users — before any ERP page renders.
- **Why not `proxy.ts` / `middleware.ts`?** Next.js 16 renames a compiled `proxy.js` to `middleware.js` during Vercel/standalone builds without emitting `middleware.js.nft.json`, causing `ENOENT .next/server/middleware.js.nft.json` build failures. The server-layout guard removes that build path entirely, works identically on Vercel, Netlify, Docker, and VPS, and follows the Next.js 16 recommendation to perform auth close to the data.
- Public pages (`/`, `/about`, `/campaigns/*`, `/stories/*`, `/missions/*`, `/transparency`, `/contacts`), portals (`/donor/*`, `/volunteer/*`), and `/login` are outside the group and stay public; every `/api/*` handler independently enforces `requireAccess(module, action)`.

### Password Hashing (`src/lib/crypto.ts`)
- `hashPassword(password)` computes SHA-256 hex digest via `node:crypto` `createHash("sha256")`.
- `verifyPassword(password, hash)` converts both digests to fixed-length `Buffer` instances and compares them with `timingSafeEqual()` to prevent timing side-channel leaks.

---

## 4. RBAC Permission Engine & API Enforcement

Implemented in `src/lib/permissions.ts` and `src/lib/access.ts`:

- **Permission Matrix Model**: `29` modules × `7` actions (`view`, `create`, `edit`, `delete`, `print`, `import`, `cancel`).
- **Wildcard Evaluation (`hasPermission`)**:
  1. `*` → Super Admin full access
  2. `${module}.*` → All 7 actions on a single module
  3. `*.${action}` → One action across all modules (e.g., `*.print`)
  4. `${module}.${action}` → Explicit grant
- **Live DB Refresh on Every API Call**: `getSessionUser()` reads the user's current `active` flag and `roles.permissions` directly from PostgreSQL on every request, meaning role revocations or permission matrix changes take effect **immediately** without waiting for JWT expiration.
- **API Enforcement**: Every protected route calls `requireAccess(module, action)` returning HTTP `401` if unauthenticated or HTTP `403` if the permission check fails.
- **Sidebar Visibility**: `ErpShell.tsx` queries `/api/auth/me` and dynamically hides navigation groups and links for which the signed-in user lacks `<module>.view`.

---

## 5. Database Layer, Schema Design & Seeding

- **Connection Pool (`src/db/index.ts`)**: Uses `pg.Pool` singleton cached on `globalThis.__arenaNextJsPostgresqlPool` in non-production environments to avoid exhausting connections during HMR reloads.
- **Schema (`src/db/schema.ts`)**: Defines `45` PostgreSQL tables with explicit `references(...)` foreign keys, cascading delete rules where child lines belong to a header (`voucher_lines`, `donation_receipt_lines`, `disbursement_lines`, `salary_slips`, `mission_assignments`, `mission_results`), `restrict` on ledger accounts (`voucher_lines.account_id`), and `set null` on optional lookups (`cost_center_id`, `city_id`).
- **Indexes**: `103` explicit secondary & unique indexes in `src/db/schema.ts` across foreign keys, status columns, date columns, email lookups, and codes (`148` total PostgreSQL indexes including primary keys).
- **JSONB Document Columns**: Structured sub-collections on `employees` (`resign_history`, `qualifications`, `experience`, `family`, `salary_history`), `roles.permissions`, `audit_logs.changes`, `mission_results.media_urls`, and `site_pages.body`.
- **Portable SQL Dump & Node 24 Importer**:
  - `database/shauoor_ngo_complete.sql`: Complete schema DDL + foreign keys + indexes + sequences + demo `INSERT` statements.
  - `database/import-db.mjs`: Cross-platform Node.js 24 importer executing the SQL dump via `pg.Client`.

---

## 6. Generic CRUD Factory & Column-Level Audit Engine

### Generic CRUD Factory (`src/lib/crud.ts`)
- `createCrudHandlers(config)` and `createCrudItemHandlers(config)` eliminate boilerplate across standard master entities while strictly enforcing:
  - RBAC (`requireAccess(config.module, "view" | "create" | "edit" | "delete" | "import")`)
  - Search across `config.searchFields` and dynamic `?filter_<col>=<val>` query filtering
  - Bulk CSV/Excel import via `body.importRows`
  - Row sanitization (`sanitizeRow` removes `passwordHash` before returning JSON)
  - Lifecycle hooks (`beforeCreate`, `beforeUpdate`) for FK coercion, membership uniqueness validation, and password hashing

### Audit Trail (`src/lib/audit.ts`)
- `diffRows(oldRow, newRow)` computes per-column `{ old, new }` diffs while skipping `createdAt`/`updatedAt`.
- `maskValue(key, val)` automatically masks sensitive fields (`password`, `passwordHash`, `password_hash`, `token`, `secret`) as `"********"`.
- `logAudit(...)` writes to `audit_logs` on creates, updates, deletes, cancellations, imports, approvals, and logins across ERP and portals.
- `/api/audit/history` powers the per-row Change History modal in `CrudPage.tsx`.

---

## 7. Double-Entry Accounting & Financial Reporting Engine

### Voucher Posting Engine (`src/lib/posting.ts`)
- `createVoucher(input)`:
  1. Validates `lines.length >= 2`.
  2. Rejects negative amounts, zero-value lines, or lines having both `debit > 0` and `credit > 0`.
  3. Validates analytical splits per line sum to `100%` (`±0.05%` tolerance).
  4. Enforces `|totalDebit - totalCredit| <= 0.01`.
  5. Generates sequential yearly voucher numbers (`${TYPE}-${YYYY}-0001`).
  6. Inserts `vouchers`, `voucher_lines` (with optional `partnerType`/`partnerId`), and `voucher_analytical_lines`.

### Financial Statements Engine (`src/lib/financials.ts`)
`computeFinancials(fromDate, toDate)` filters out `status === "cancelled"` vouchers and computes all 5 statements from a single consistent pass over `accounts`, `voucher_lines`, and `voucher_analytical_lines`:
1. **Trial Balance**: Separates prior balances (`voucherDate < from`) into Opening Dr/Cr and in-period movements (`from <= voucherDate <= to`) into Period Dr/Cr, verifying `closingDebit === closingCredit`.
2. **Income & Expenditure Account**: Aggregates `Income` (`Cr - Dr`) vs `Expense` (`Dr - Cr`) to produce Net Surplus / (Deficit).
3. **Balance Sheet**: `Assets === Liabilities + Equity + Accumulated Surplus`.
4. **Cash Flow Statement**: Computes cash/bank (`10xx`) operating inflows/outflows while excluding internal `CV` (Contra Voucher) transfers so total cash change reconciles exactly (`openingCash + netChange === closingCash`).
5. **Statement of Changes in Financial Position**: Account-by-account opening, closing, and delta.
6. **Analytical Cost-Center Matrix**: Distributes `Expense` lines across `cost_centers` via `voucher_analytical_lines` percentage splits into both program shares and an `Expense Account × Cost Center` pivot matrix.

### Partner Subledger Reconciliation (`/api/accounting/partners`)
- Reconciles three control accounts (`1100 Donor Receivable Control`, `2000 Donee Welfare Payable Control`, `2200 Vendor Payable Control`) against individual partner transaction subledgers tagged on `voucher_lines`.

---

## 8. Donations & Disbursements Data Flows

1. **Donation Receipt Creation (`POST /api/donations/receipts`)**:
   - `purpose` decides the shape of the document: `Program` (beneficiary support, needs detail lines) or `NGO Operations` (core funding, no lines, no schedule).
   - `resolveNgoShare()` derives `admin_share_amount = total × %` and `program_amount = total − share`; `total_amount` always stays the **gross** money received. A programme share of 100 % is rejected (use the NGO operations purpose instead).
   - `scheduleForLine()` builds `donation_distributions`: the operator's editable month amounts when supplied, otherwise `splitByMonth(amount, fromDate, toDate)` (equal split, remainder on the final month, 60-month guard). Either way the schedule is reconciled to the line it belongs to, so it can never disagree with the receipt. Only the programme part (`line × (100 − share)`) is scheduled, and the whole schedule always adds up to `program_amount`.
   - Auto-posts `CRV` (`1000 Cash`) or `BRV` (`1010 Bank`) debit against `4010 Zakat Donation Income` (Zakat donors), `4030 NGO Operations Income` (core funding) or `4000 General Donation Income` with `partnerType = "donor"`. When a share is deducted the credit is split between the donation income account (`4030` for core funding) and `4030` for the running-cost part, so programme income is not overstated.
   - **CSV import** (`POST` with `importRows`) groups rows by receipt number (or donor + date), resolves donors by id / membership no / CNIC and runs the very same `createReceipt()`, so each imported receipt posts its voucher and its schedule automatically.
2. **Receipt Cancellation / Edit (`PATCH /api/donations/receipts/[id]`)**:
   - Cancel marks both `donation_receipts.status = "cancelled"` and the linked `vouchers.status = "cancelled"`.
   - An edit rebuilds the lines and the schedule; `disbursed_amount` already recorded per month is carried over by `monthKey`, and the voucher is re-posted only when something the ledger cares about changed (total, purpose, share, donor, date, type, cost center).
3. **Disbursement Batch Workflow (`POST` & `PATCH /api/donations/disbursements/[id]`)**:
   - Starts in `draft` → `approved` (logs `approvedBy`/`approvedAt`) → `paid` (logs `proceededBy`/`proceededAt` and auto-posts `CPV`/`BPV` `Dr 5000 Welfare Relief Expense` / `Cr 1000 or 1010 Cash/Bank`).
   - Every line carries a `month_key` from its receipt's schedule (`pickMonth()` = requested month → earliest month with money left → last month) and the payment amount defaults to that month's `remaining`.
   - `postDisbursementVoucher()` is the single implementation of the payment entry (`Dr 5000` / `Cr 1000 or 1010`), used by both `payDisbursementBatch()` (the “Mark paid” action) and the **bank-portal CSV import**. The import completes the batch in one step — create → post voucher → `status = "paid"` → sync the schedules — unless `postVoucher: false` is sent or the role lacks `disbursements.edit` (then a draft batch is created and a warning explains why).
   - `syncDisbursedAmounts()` recomputes `donation_distributions.disbursed_amount` from all **paid** batches after every pay / cancel / delete / line edit. Recomputing (instead of incrementing) keeps the figure correct whatever sequence the operator takes; over-payments roll forward into the next months and any excess stays visible on the last month.

---

## 9. HRM Payroll, Tax Slabs & Policy Enforcement

- **Late Minutes Calculation (`/api/hrm/attendance`)**: Compares `checkIn` against each employee's individual `employees.timeIn`; marks `Absent` or `Leave` entries with blank timestamps (`""`) and `0` late minutes.
- **Remote Work Auto-Marking (`/api/hrm/attendance/remote`)**: Approving a `remote_work_requests` record loops `fromDate → toDate`, skips weekends (`Saturday`/`Sunday`), and writes `Present (remote)` logs.
- **Pakistan Finance Act 2024–25 Tax Slabs (`/api/hrm/salaries/generate` & `tax-slabs`)**:
  - Annualizes monthly gross (`monthlyGross * 12`), matches active slab in `tax_slabs`, calculates `annualTax = fixedTax + (ratePercent / 100) * (annualGross - baseStart)`, divides by `12`, and posts a balanced payroll `BPV` (`Dr 5100 Salaries`, `Cr 2300 Tax Payable`, `Cr 1010 Bank`).
- **Salary Advance Policy (`/api/hrm/advances`)**:
  - Rejects advances exceeding 100% of monthly salary.
  - After the 15th of the month, caps advance at 50% of salary.
  - If employee `status === "Probation"`, caps advance at `(salary / 30) * attendedDaysInMonth`.
  - Approving posts `CPV`: `Dr 1200 Staff Advances Receivable`, `Cr 1000 Cash in Hand`.
- **Employee Loan Policy (`/api/hrm/loans`)**:
  - Disallows loans during `Probation`.
  - Caps installments at `1–12` months and max `2` active loans per employee.
  - Enforces combined outstanding loan principal `<= 3 * monthlySalary`.
  - Immediately posts `BPV`: `Dr 1210 Staff Loans Receivable`, `Cr 1010 Bank`.
- **NADRA Verisys Lookup (`/api/hrm/nadra`)**: Validates `XXXXX-XXXXXXX-X` format and queries `nadra_records` to auto-fill verified citizen attributes.

---

## 10. Frontend Architecture, State & Optimistic Updates

- **Global Providers (`src/components/Providers.tsx`)**: Wraps the app in TanStack `QueryClientProvider` (`staleTime: 25s`, `refetchOnWindowFocus: false`) and a custom toast notification context (`useToast()`).
- **Configurable CRUD Engine (`src/components/CrudPage.tsx`)**: Renders section-grouped forms, cascading `Country → Province → District → City → Area` dropdowns, inline area creation (`AreaSelect`), CNIC NADRA verification (`CnicNadraInput`), membership auto-suggest & duplicate check, photo upload, JSON array sub-editors, optimistic deletions with rollback on error, view modal, audit history modal, and CSV import modal.
- **ERP Navigation Shell (`src/components/ErpShell.tsx`)**: Responsive collapsible sidebar filtered in real time by `hasPermission(user.permissions, item.module, "view")`.

---

## 11. File Upload & Media Security

Implemented in `src/app/api/upload/route.ts` (`export const runtime = "nodejs"`):
- Authenticates either an ERP staff session (`getSessionUser()`) or a Volunteer portal session (`getVolunteerSession()`).
- Sanitizes filenames using `path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, "_")` with timestamp prefix.
- Resolves destination against `path.resolve(process.cwd(), "public", "uploads")` and enforces `targetPath.startsWith(uploadDir + path.sep)` to prevent directory traversal.
- Writes raw bytes as `new Uint8Array(await file.arrayBuffer())` via `node:fs/promises`.

---

## 12. Print & Export Engine

Implemented in `src/lib/exports.ts` & `src/components/ExportButtons.tsx`:
- **Excel (`exportExcel`)**: Uses `xlsx` (`SheetJS`) with auto-computed column widths (`wch`).
- **PDF (`exportPDF`)**: Uses `jspdf` + `jspdf-autotable` with emerald header bar, alternating rows, page footer (`Page X of Y`), and Portrait/Landscape auto-selection.
- **CSV (`downloadCSV`)**: Prepends UTF-8 BOM (`\uFEFF`) so Excel renders UTF-8 characters properly.
- **A4 & Thermal Printing**:
  - `printA4`: Opens clean print layout with `@page { size: A4 portrait|landscape; margin: 12mm; }`.
  - `printThermal`: Opens `80mm` receipt window using monospace font for POS thermal printers.
  - Specialized templates: `printPersonForm()` (4 signatures), `printReceiptA4()` (detail lines + month-wise schedule + 3 signatures), `printVoucherA4()` (PKR Crore/Lakh `amountInWords()` + analytical splits + 3 signatures), and `printDisbursementA4()` (landscape + 3 signatures).

---

## 13. Keeping Documentation & Database Updated During Development

Whenever you add or modify database tables, API routes, UI pages, libraries, components, or demo data during development:

1. **Sync Metrics & Inventories Automatically**:
   ```bash
   node scripts/sync-docs.mjs
   ```
   This updates all `<!-- SYNC:... -->` blocks in `TECHNICAL_ARCHITECTURE.md`, `FEATURES.md`, and `INSTALLATION.md` directly from the live filesystem and `src/db/schema.ts`.
2. **Verify Route Structure, Strict Table/Column Parity & Docs Sync (CI / Pre-Commit Check)**:
   ```bash
   node scripts/cleanup-legacy-routes.mjs --check   # no duplicate legacy ERP folders / proxy.ts
   node --env-file=.env scripts/verify-schema.mjs
   node scripts/sync-docs.mjs --check
   ```
   `scripts/cleanup-legacy-routes.mjs` (without `--check`) safely removes leftover pre-`(erp)` folders (`src/app/dashboard`, `src/app/hrm`, …), `src/proxy.ts` / `src/middleware.ts`, and the stale `.next` cache — it only deletes a legacy folder when its `src/app/(erp)/…` replacement exists.
   Exits with status code `1` if any documentation file is out of sync with the codebase.
3. **Sync Docs + Regenerate Portable SQL Dump (`database/shauoor_ngo_complete.sql`)**:
   ```bash
   node scripts/sync-docs.mjs --dump-db
   ```
   Refreshes all documentation files and dumps the live PostgreSQL schema + demo data cleanly to `database/shauoor_ngo_complete.sql`.

---

## 14. Live Auto-Synced Codebase Inventory

<!-- SYNC:INVENTORY:START -->
### Libraries (`src/lib/` — 25 files)
- `src/lib/access.ts`
- `src/lib/api-errors.ts`
- `src/lib/audit.ts`
- `src/lib/crud.ts`
- `src/lib/crypto.ts`
- `src/lib/csv.ts`
- `src/lib/disbursements.ts`
- `src/lib/exports.ts`
- `src/lib/financials.ts`
- `src/lib/general-ledger.ts`
- `src/lib/geo-import.ts`
- `src/lib/geo-templates.ts`
- `src/lib/http.ts`
- `src/lib/jwt.ts`
- `src/lib/list-query.ts`
- `src/lib/name-match.ts`
- `src/lib/options.ts`
- `src/lib/permissions.ts`
- `src/lib/person-geo.ts`
- `src/lib/portalAuth.ts`
- `src/lib/posting.ts`
- `src/lib/receipts.ts`
- `src/lib/route-handler.ts`
- `src/lib/spreadsheet.ts`
- `src/lib/table-schema.ts`

### Shared Components (`src/components/` — 16 files)
- `src/components/AppImage.tsx`
- `src/components/AreaSelect.tsx`
- `src/components/CnicNadraInput.tsx`
- `src/components/CrudPage.tsx`
- `src/components/EntrySuccessActions.tsx`
- `src/components/ErpShell.tsx`
- `src/components/ExportButtons.tsx`
- `src/components/ImportModal.tsx`
- `src/components/LookupSelect.tsx`
- `src/components/Pagination.tsx`
- `src/components/Providers.tsx`
- `src/components/PublicFooter.tsx`
- `src/components/PublicNavbar.tsx`
- `src/components/RecordViewDialog.tsx`
- `src/components/ShareActions.tsx`
- `src/components/VoucherViewDialog.tsx`

### Database Layer (`src/db/` & `database/` — 7 files)
- `src/db/index.ts`
- `src/db/schema.ts`
- `src/db/seed.ts`
- `database/import-db.mjs`
- `database/patches/2026-12-28-donations-fields-and-case-coordinators.sql`
- `database/patches/2026-12-29-monthly-schedules-and-ngo-share.sql`
- `database/shauoor_ngo_complete.sql`

### UI Pages (`src/app/**/page.tsx` — 51 routes)
- `/accounting/accounts` (`src/app/(erp)/accounting/accounts/page.tsx`)
- `/accounting/analytical` (`src/app/(erp)/accounting/analytical/page.tsx`)
- `/accounting/general-ledger` (`src/app/(erp)/accounting/general-ledger/page.tsx`)
- `/accounting/partners` (`src/app/(erp)/accounting/partners/page.tsx`)
- `/accounting/reports` (`src/app/(erp)/accounting/reports/page.tsx`)
- `/accounting/vouchers` (`src/app/(erp)/accounting/vouchers/page.tsx`)
- `/administration/audit` (`src/app/(erp)/administration/audit/page.tsx`)
- `/administration/roles` (`src/app/(erp)/administration/roles/page.tsx`)
- `/administration/users` (`src/app/(erp)/administration/users/page.tsx`)
- `/crm/campaigns` (`src/app/(erp)/crm/campaigns/page.tsx`)
- `/crm/leads` (`src/app/(erp)/crm/leads/page.tsx`)
- `/crm/reports` (`src/app/(erp)/crm/reports/page.tsx`)
- `/dashboard` (`src/app/(erp)/dashboard/page.tsx`)
- `/database/backup` (`src/app/(erp)/database/backup/page.tsx`)
- `/database/upload` (`src/app/(erp)/database/upload/page.tsx`)
- `/donations/case-coordinators` (`src/app/(erp)/donations/case-coordinators/page.tsx`)
- `/donations/disbursements` (`src/app/(erp)/donations/disbursements/page.tsx`)
- `/donations/donees` (`src/app/(erp)/donations/donees/page.tsx`)
- `/donations/donors` (`src/app/(erp)/donations/donors/page.tsx`)
- `/donations/receipts` (`src/app/(erp)/donations/receipts/page.tsx`)
- `/field/missions` (`src/app/(erp)/field/missions/page.tsx`)
- `/hrm/advances` (`src/app/(erp)/hrm/advances/page.tsx`)
- `/hrm/attendance` (`src/app/(erp)/hrm/attendance/page.tsx`)
- `/hrm/employees` (`src/app/(erp)/hrm/employees/page.tsx`)
- `/hrm/leaves` (`src/app/(erp)/hrm/leaves/page.tsx`)
- `/hrm/loans` (`src/app/(erp)/hrm/loans/page.tsx`)
- `/hrm/reports` (`src/app/(erp)/hrm/reports/page.tsx`)
- `/hrm/salaries/generate` (`src/app/(erp)/hrm/salaries/generate/page.tsx`)
- `/hrm/salaries` (`src/app/(erp)/hrm/salaries/page.tsx`)
- `/media` (`src/app/(erp)/media/page.tsx`)
- `/posts` (`src/app/(erp)/posts/page.tsx`)
- `/setup/locations` (`src/app/(erp)/setup/locations/page.tsx`)
- `/vendors` (`src/app/(erp)/vendors/page.tsx`)
- `/about` (`src/app/about/page.tsx`)
- `/campaigns/[slug]` (`src/app/campaigns/[slug]/page.tsx`)
- `/campaigns` (`src/app/campaigns/page.tsx`)
- `/contacts` (`src/app/contacts/page.tsx`)
- `/donor/dashboard` (`src/app/donor/dashboard/page.tsx`)
- `/donor/login` (`src/app/donor/login/page.tsx`)
- `/donor` (`src/app/donor/page.tsx`)
- `/login` (`src/app/login/page.tsx`)
- `/missions/[id]` (`src/app/missions/[id]/page.tsx`)
- `/missions` (`src/app/missions/page.tsx`)
- `/` (`src/app/page.tsx`)
- `/stories/[slug]` (`src/app/stories/[slug]/page.tsx`)
- `/stories` (`src/app/stories/page.tsx`)
- `/transparency` (`src/app/transparency/page.tsx`)
- `/volunteer/dashboard` (`src/app/volunteer/dashboard/page.tsx`)
- `/volunteer/login` (`src/app/volunteer/login/page.tsx`)
- `/volunteer` (`src/app/volunteer/page.tsx`)
- `/volunteer/register` (`src/app/volunteer/register/page.tsx`)

### API Route Handlers (`src/app/api/**/route.ts` — 99 routes)
- `/api/accounting/accounts/[id]`
- `/api/accounting/accounts`
- `/api/accounting/analytical`
- `/api/accounting/general-ledger`
- `/api/accounting/partners`
- `/api/accounting/reports`
- `/api/accounting/vouchers/[id]`
- `/api/accounting/vouchers`
- `/api/admin/audit`
- `/api/admin/roles/[id]`
- `/api/admin/roles`
- `/api/admin/users/[id]`
- `/api/admin/users`
- `/api/audit/history`
- `/api/auth/login`
- `/api/auth/logout`
- `/api/auth/me`
- `/api/crm/campaigns/[id]`
- `/api/crm/campaigns`
- `/api/crm/leads/[id]`
- `/api/crm/leads`
- `/api/crm/reports`
- `/api/dashboard`
- `/api/database/backup`
- `/api/database/upload`
- `/api/donations/case-coordinators/[id]`
- `/api/donations/case-coordinators`
- `/api/donations/disbursements/[id]/email`
- `/api/donations/disbursements/[id]`
- `/api/donations/disbursements`
- `/api/donations/donees/[id]`
- `/api/donations/donees/next-membership`
- `/api/donations/donees`
- `/api/donations/donors/[id]`
- `/api/donations/donors/next-membership`
- `/api/donations/donors`
- `/api/donations/receipts/[id]/email`
- `/api/donations/receipts/[id]`
- `/api/donations/receipts`
- `/api/field/missions/[id]`
- `/api/field/missions`
- `/api/field/volunteers`
- `/api/health`
- `/api/hrm/advances/[id]`
- `/api/hrm/advances`
- `/api/hrm/attendance/[id]`
- `/api/hrm/attendance/remote`
- `/api/hrm/attendance`
- `/api/hrm/employees/[id]`
- `/api/hrm/employees`
- `/api/hrm/leaves/[id]`
- `/api/hrm/leaves`
- `/api/hrm/loans/[id]`
- `/api/hrm/loans`
- `/api/hrm/nadra`
- `/api/hrm/reports`
- `/api/hrm/salaries/generate`
- `/api/hrm/salaries`
- `/api/hrm/salaries/slips/[id]`
- `/api/hrm/salaries/tax-slabs`
- `/api/media/[id]`
- `/api/media`
- `/api/notify`
- `/api/options`
- `/api/portal/donor/dashboard`
- `/api/portal/donor/login`
- `/api/portal/donor/logout`
- `/api/portal/volunteer/dashboard`
- `/api/portal/volunteer/login`
- `/api/portal/volunteer/logout`
- `/api/portal/volunteer/register`
- `/api/posts/[id]`
- `/api/posts`
- `/api/public/about`
- `/api/public/campaigns`
- `/api/public/contacts`
- `/api/public/home`
- `/api/public/missions/[id]`
- `/api/public/missions`
- `/api/public/stories`
- `/api/public/transparency`
- `/api/schema/columns`
- `/api/setup/areas/[id]`
- `/api/setup/areas`
- `/api/setup/cities/[id]`
- `/api/setup/cities`
- `/api/setup/companies/[id]`
- `/api/setup/companies`
- `/api/setup/cost-centers/[id]`
- `/api/setup/cost-centers`
- `/api/setup/countries/[id]`
- `/api/setup/countries`
- `/api/setup/districts/[id]`
- `/api/setup/districts`
- `/api/setup/provinces/[id]`
- `/api/setup/provinces`
- `/api/upload`
- `/api/vendors/[id]`
- `/api/vendors`
<!-- SYNC:INVENTORY:END -->
