#!/usr/bin/env node
/**
 * Cross-platform Database Importer (Node.js 24.14.x)
 * Imports database/shauoor_ngo_complete.sql (45 tables, 71 indexes, all demo data)
 * into the PostgreSQL database specified by DATABASE_URL.
 *
 * Usage:
 *   node --env-file=.env database/import-db.mjs
 *   DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/app_db" node database/import-db.mjs
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import pg from "pg";

async function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  try {
    const envRaw = await readFile(path.resolve(process.cwd(), ".env"), "utf8");
    for (const line of envRaw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      if (key === "DATABASE_URL" && val) return val;
    }
  } catch {
    // .env not found
  }
  throw new Error(
    "DATABASE_URL is not set. Provide it in .env or as an environment variable."
  );
}

async function main() {
  const databaseUrl = await loadDatabaseUrl();
  const sqlPath = path.resolve(
    process.cwd(),
    "database",
    "shauoor_ngo_complete.sql"
  );
  const sqlContent = await readFile(sqlPath, "utf8");

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    console.log("Connected to PostgreSQL. Importing shauoor_ngo_complete.sql...");
    await client.query(sqlContent);
    const { rows } = await client.query(
      "SELECT count(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public';"
    );
    console.log(
      `Import completed successfully! Public tables in database: ${rows[0]?.cnt ?? 0}`
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Database import failed:", err.message);
  process.exit(1);
});
