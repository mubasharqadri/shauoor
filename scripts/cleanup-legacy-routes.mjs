#!/usr/bin/env node
/**
 * Legacy Route Cleanup Tool (Node.js 24.14.x — Windows / Linux / macOS)
 *
 * WHY: ERP pages were moved from `src/app/<module>` into the route group
 * `src/app/(erp)/<module>` (URLs are unchanged). If the project was updated by
 * copying/extracting files over an older folder, the old folders remain and
 * Next.js fails with:
 *   "You cannot have two parallel pages that resolve to the same path."
 * The old `src/proxy.ts` / `src/middleware.ts` also break Vercel builds.
 *
 * SAFE: a legacy folder is deleted ONLY when the matching `(erp)` folder exists,
 * so no page can be lost.
 *
 * Usage:
 *   node scripts/cleanup-legacy-routes.mjs           # clean up
 *   node scripts/cleanup-legacy-routes.mjs --check   # report only (exit 1 if issues)
 */

import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const APP_DIR = path.join(ROOT, "src", "app");
const ERP_DIR = path.join(APP_DIR, "(erp)");

const ERP_MODULES = [
  "accounting",
  "administration",
  "crm",
  "dashboard",
  "database",
  "donations",
  "field",
  "hrm",
  "media",
  "posts",
  "setup",
  "vendors",
];

// Old network-boundary files that must not exist anymore
const LEGACY_FILES = [
  path.join(ROOT, "src", "proxy.ts"),
  path.join(ROOT, "src", "middleware.ts"),
  path.join(ROOT, "proxy.ts"),
  path.join(ROOT, "middleware.ts"),
];

async function main() {
  const checkOnly = process.argv.includes("--check");

  if (!existsSync(APP_DIR)) {
    throw new Error(`Run this from the project root (folder containing package.json). Not found: ${APP_DIR}`);
  }
  if (!existsSync(ERP_DIR)) {
    throw new Error(`Route group folder not found: ${ERP_DIR}. Copy the latest src/app/(erp) folder first.`);
  }

  const issues = [];

  for (const mod of ERP_MODULES) {
    const legacy = path.join(APP_DIR, mod);
    const modern = path.join(ERP_DIR, mod);
    if (!existsSync(legacy)) continue;
    if (!existsSync(modern)) {
      console.warn(`SKIPPED src/app/${mod} — src/app/(erp)/${mod} is missing, keeping old folder to avoid data loss.`);
      continue;
    }
    issues.push({ type: "dir", target: legacy, label: `src/app/${mod}` });
  }

  for (const file of LEGACY_FILES) {
    if (existsSync(file)) {
      issues.push({ type: "file", target: file, label: path.relative(ROOT, file) });
    }
  }

  const nextCache = path.join(ROOT, ".next");

  if (issues.length === 0) {
    console.log("No legacy duplicate routes or proxy/middleware files found. Project structure is clean.");
    return;
  }

  if (checkOnly) {
    console.error("Legacy items found (would be removed):");
    for (const i of issues) console.error(" -", i.label);
    process.exit(1);
  }

  for (const i of issues) {
    await rm(i.target, { recursive: true, force: true });
    console.log(`Removed ${i.label}`);
  }

  // Stale build output still references the old paths
  if (existsSync(nextCache)) {
    await rm(nextCache, { recursive: true, force: true });
    console.log("Removed stale .next build cache");
  }

  console.log(`\nCleanup complete (${issues.length} item(s)). Now run: npm run build`);
}

main().catch((err) => {
  console.error("cleanup-legacy-routes failed:", err.message);
  process.exit(1);
});
