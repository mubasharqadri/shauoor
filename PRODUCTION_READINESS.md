# Shauoor ERP — production hardening and release guide

This guide supersedes the older automatic initialization and demo credential
instructions in INSTALLATION.md, FEATURES.md and TECHNICAL_ARCHITECTURE.md.
Never use the historical SQL dump against a populated database.

## Audit findings and changes

- **Critical:** a published fallback JWT secret and publicly displayed default demo
  credentials. Removed the fallback and login prefills; 32+ character private
  secret required. ERP, donor and volunteer tokens have separate audiences, 12-hour
  expiration, database-backed revocation, current-account permission checks and
  password-bound fingerprints. Rate limits are shared across server instances.
  Known legacy demo passwords are no longer accepted. Existing accounts must
  have unique credentials; changing passwords revokes previous sessions.
- **Critical:** the old HTTP bootstrap could run a destructive SQL dump and
  create demo users. HTTP now only checks schema readiness. New databases
  are explicitly provisioned, inside a transaction and with a database-name
  guard. Existing customer databases are never seeded or reinitialized.
- **High:** cross-origin mutations, overly broad user/role edits and bulk-import
  rights, and raw SQL error details. Added Next.js 16 proxy, secure cookies,
  super-admin protection, target permissions, safe errors and masked credentials.
- **High:** donation, voucher, disbursement and HR financial writes could partially
  commit; repost, retry, cancellation or concurrent payment could diverge.
  A shared transaction fence, exact integer-paisa checks and linked-source
  restrictions enforce consistent accounting. Imported records have stable
  external references, retries skip identical transactions, changed references
  reject and voucher-number collisions obtain a new ERP number.
- **High:** payout reference fallback could select a different donor's receipt;
  invalid receipts/amounts, overspending a month and duplicate payment now reject.
  Payment vouchers allocate the expense to individual beneficiary lines.
- **High:** payroll previously posted gross minus tax as bank movement, ignoring
  cash mode, loan, advance and other deductions. New postings credit actual
  net cash/bank, staff recoveries and configured payroll deductions payable;
  duplicate month and negative net are rejected. Loan recoveries and fully
  settled advances update atomically. Posted financial source records cannot
  be directly edited/deleted; arrange accountant-approved corrections/reversals.
- **High:** browser SQL export reported a truncated 500-row/table dump as a
  backup and included credential hashes. Replaced with bounded, consistent,
  super-admin-only business JSON export; credentials/session records omitted.
  Full provider snapshots/pg_dump remain necessary.
- **Privacy:** sensitive beneficiary details and unrelated numeric-ID media in
  donor portal, inactive portal accounts, unassigned volunteer result submissions,
  unverified NADRA claims, and spoofed/SVG uploads were corrected. NADRA remains
  a simulation/format check, not a government verification. Media uses validated
  raster/video types, maximum 2 MiB inline storage; sustained large uploads
  need a dedicated private object store.
- **Performance and usability:** set-based membership suggestion, bounded files,
  batch inserts, indexed persistent auth, scoped data transfer permissions,
  CSV/XLSX templates with examples marked non-importable, and guarded exact
  reference matching. Reports already aggregate in PostgreSQL. Long-range
  general-ledger exports, large media workloads, webhook/email providers and
  production-scale concurrent load still require environment-specific checks.
- **Dependencies:** supported Node 24 and ESLint 10, Next.js 16 proxy. Drizzle Kit
  still brings the upstream deprecated esbuild-kit loaders and development-only
  moderate esbuild advisories. Do not run npm audit fix --force to downgrade
  Drizzle. Monitor the upstream stable replacement.

## Local testing

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run test:smoke
npm audit --omit=dev
node scripts/check-deprecated.mjs
```

The smoke harness starts a local PostgreSQL-compatible PGlite database and the
actual optimized Next.js HTTP server. It does not use DATABASE_URL from the
operator. It exercises sign-in, permissions, CSRF, financial posting, retry and
rollback, payroll, reports, portals, privacy, backup and logout. It is not a
substitute for the final Neon/Vercel preview and accountant acceptance check.

## Existing database — do not run a baseline or seed

1. Identify the exact Neon project/branch/database used by **Preview** and by
   **Production**. Create a verified restorable backup and an isolated test
   branch/clone. Keep real data out of Preview.
2. Check the existing schema against the current branch; verify the previous
   December patches are present. Do not run drizzle-kit push blindly.
3. On the clone, apply `database/patches/2027-01-01-auth-hardening.sql` and
   `database/patches/2027-01-01-legacy-schema-drift.sql`. Both are additive and
   rerunnable. The latter reconciles 14 columns missing in the older Neon schema
   (donation purpose/operations allocation, disbursement month, HR payment fields).
   It backfills legacy receipt program totals only when adding the column.
   Historical unlinked disbursements remain unlinked; do not invent references.
   Review the default cash payment mode for historical payroll records.
4. Run `database/verify-integrity.sql` before and after. Legacy business
   discrepancies must be reviewed, not automatically rewritten.
5. Configure a private random JWT_SECRET (32+ characters) in Vercel Preview,
   correct isolated DATABASE_URL with sslmode=verify-full, and create/reset a
   unique admin password securely. Do not share passwords in chat or commit .env.
   The old demo passwords will not work. Existing sessions must sign in again.
6. Test authenticated Preview with that separate database, donor/volunteer
   permissions, receipts, disbursements, vouchers, statements, and payroll with
   accountant-approved fiscal-year tax slabs. Confirm current chart codes
   1000, 1010, 1200, 1210, 2300, 4000, 4010, 4030, 5000 and 5100.
7. Only after explicit production approval and validated backups, apply the
   same additive patches to Production; deploy the verified commit, verify login
   and read-only health, reconcile accounting totals. Retain the existing
   instance and rollback plan. Rolling back the code would reintroduce the old
   authentication vulnerabilities, so restrict access if a rollback is needed.

## New disposable demo database or brand-new live database

PowerShell example: configure DATABASE_URL and JWT_SECRET securely in your local
environment, then set the exact target name `SHAUOOR_CONFIRM_DATABASE`,
`SHAUOOR_ADMIN_EMAIL`, `SHAUOOR_ADMIN_PASSWORD` (unique, 12–128 characters)
and for live `SHAUOOR_COMPANY_NAME`. Avoid shell history when entering secrets.

```sh
npm run db:provision -- --demo
# OR, only if a brand-new blank production database:
npm run db:provision -- --live
```

Demo mode loads the historical fixtures only on an entirely empty schema, sets
a new administrator credential, and disables all other seeded logins and
donor/volunteer portal passwords until intentionally provisioned. Live mode
uses the fresh schema, administrator and starter posting accounts only; no demo
customers, beneficiaries, employees or vouchers. For an existing active
super-admin who uses an obsolete default password, the separate operator-only
`--reset-admin` command requires the exact database and active admin email.
It changes only that admin's password, not its roles or business records.
Do not use the obsolete database/import-db.mjs or direct historical dump in
production.
