#!/usr/bin/env node
/**
 * Living Documentation & Database Sync Tool (Node.js 24.14.x)
 *
 * Scans the live codebase (src/, package.json, tsconfig.json, .nvmrc, src/db/schema.ts)
 * and keeps TECHNICAL_ARCHITECTURE.md, FEATURES.md, and INSTALLATION.md synchronized.
 *
 * Usage:
 *   node scripts/sync-docs.mjs            # Update all <!-- SYNC:* --> sections
 *   node scripts/sync-docs.mjs --check    # Exit 1 if any docs are out of sync
 *   node --env-file=.env scripts/sync-docs.mjs --dump-db  # Also refresh SQL dump
 */

import { readdir, readFile, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import process from "node:process";

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walk(full)));
    } else {
      results.push(full.split(path.sep).join("/"));
    }
  }
  return results;
}

function pageRouteFromFile(filePath) {
  const rel = filePath
    .replace(/^src\/app/, "")
    .replace(/\/page\.tsx$/, "")
    // Route groups like (erp) do not appear in the URL
    .replace(/\/\([^/]+\)/g, "");
  return rel === "" ? "/" : rel;
}

function apiRouteFromFile(filePath) {
  return filePath.replace(/^src\/app/, "").replace(/\/route\.ts$/, "");
}

function replaceSyncBlock(content, blockName, newBody) {
  const startTag = `<!-- SYNC:${blockName}:START -->`;
  const endTag = `<!-- SYNC:${blockName}:END -->`;
  const startIdx = content.indexOf(startTag);
  const endIdx = content.indexOf(endTag);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return content;
  }
  return (
    content.slice(0, startIdx + startTag.length) +
    "\n" +
    newBody.trim() +
    "\n" +
    content.slice(endIdx)
  );
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has("--check");
  const dumpDb = args.has("--dump-db");

  const pkg = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
  const tsconfig = JSON.parse(await readFile(path.join(ROOT, "tsconfig.json"), "utf8"));
  const nvmrc = (await readFile(path.join(ROOT, ".nvmrc"), "utf8")).trim();
  const schemaText = await readFile(path.join(ROOT, "src/db/schema.ts"), "utf8");

  const srcFiles = (await walk("src")).sort();
  const dbDirFiles = (await walk("database")).sort();

  const pages = srcFiles.filter((f) => f.endsWith("/page.tsx"));
  const apis = srcFiles.filter((f) => f.endsWith("/route.ts"));
  const libs = srcFiles.filter((f) => f.startsWith("src/lib/"));
  const comps = srcFiles.filter((f) => f.startsWith("src/components/"));
  const dbCodeFiles = srcFiles.filter((f) => f.startsWith("src/db/"));

  const tables = [...schemaText.matchAll(/pgTable\(\s*"([^"]+)"/g)].map((m) => m[1]);
  const explicitIndexes = [...schemaText.matchAll(/(?:uniqueIndex|index)\(\s*"([^"]+)"/g)].map(
    (m) => m[1]
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const totalPgIndexes = tables.length + explicitIndexes.length;

  const metricsBlock = [
    `- **Node.js Target:** \`${nvmrc}\` (\`.nvmrc\` / \`.node-version\`) · **TypeScript Target:** \`${tsconfig.compilerOptions?.target || "ES2024"}\``,
    `- **Framework:** Next.js \`${pkg.dependencies?.next || "16"}\` (App Router + \`(erp)\` server-layout auth guard) · React \`${pkg.dependencies?.react || "19"}\` · Tailwind CSS \`${pkg.devDependencies?.tailwindcss || "4"}\``,
    `- **Database:** PostgreSQL + Drizzle ORM \`${pkg.dependencies?.["drizzle-orm"] || ""}\` (\`pg\` \`${pkg.dependencies?.pg || ""}\`)`,
    `- **Scale:** \`${tables.length}\` PostgreSQL tables · \`${explicitIndexes.length}\` explicit Drizzle indexes (\`${totalPgIndexes}\` total PG indexes) · \`${apis.length}\` API route handlers · \`${pages.length}\` UI pages · \`${srcFiles.length}\` source files under \`src/\``,
    `- **Last Synced:** \`${todayIso}\``,
  ].join("\n");

  const tablesBlock = [
    `**${tables.length} PostgreSQL Tables (\`${explicitIndexes.length}\` explicit Drizzle indexes):**`,
    tables.map((t, i) => `${i + 1}. \`${t}\``).join(" · "),
  ].join("\n");

  const inventoryBlock = [
    `### Libraries (\`src/lib/\` — ${libs.length} files)`,
    ...libs.map((f) => `- \`${f}\``),
    "",
    `### Shared Components (\`src/components/\` — ${comps.length} files)`,
    ...comps.map((f) => `- \`${f}\``),
    "",
    `### Database Layer (\`src/db/\` & \`database/\` — ${dbCodeFiles.length + dbDirFiles.length} files)`,
    ...dbCodeFiles.map((f) => `- \`${f}\``),
    ...dbDirFiles.map((f) => `- \`${f}\``),
    "",
    `### UI Pages (\`src/app/**/page.tsx\` — ${pages.length} routes)`,
    ...pages.map((f) => `- \`${pageRouteFromFile(f)}\` (\`${f}\`)`),
    "",
    `### API Route Handlers (\`src/app/api/**/route.ts\` — ${apis.length} routes)`,
    ...apis.map((f) => `- \`${apiRouteFromFile(f)}\``),
  ].join("\n");

  const docUpdates = [
    {
      file: "TECHNICAL_ARCHITECTURE.md",
      apply: (txt) => {
        let out = replaceSyncBlock(txt, "METRICS", metricsBlock);
        out = replaceSyncBlock(out, "INVENTORY", inventoryBlock);
        return out;
      },
    },
    {
      file: "FEATURES.md",
      apply: (txt) => {
        let out = replaceSyncBlock(txt, "METRICS", metricsBlock);
        out = replaceSyncBlock(out, "TABLES", tablesBlock);
        return out;
      },
    },
    {
      file: "INSTALLATION.md",
      apply: (txt) => replaceSyncBlock(txt, "METRICS", metricsBlock),
    },
  ];

  let outOfSync = false;
  for (const item of docUpdates) {
    const fullPath = path.join(ROOT, item.file);
    const current = await readFile(fullPath, "utf8");
    const next = item.apply(current);
    if (current !== next) {
      if (checkOnly) {
        console.error(`Out of sync: ${item.file}`);
        outOfSync = true;
      } else {
        await writeFile(fullPath, next, "utf8");
        console.log(`Updated ${item.file}`);
      }
    } else {
      console.log(`Up to date: ${item.file}`);
    }
  }

  if (checkOnly && outOfSync) {
    console.error("Run `node scripts/sync-docs.mjs` to update documentation.");
    process.exit(1);
  }

  if (dumpDb) {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      throw new Error("DATABASE_URL is required when passing --dump-db");
    }
    const dumpPath = path.join(ROOT, "database", "shauoor_ngo_complete.sql");
    await execFileAsync("pg_dump", [
      dbUrl,
      "--clean",
      "--if-exists",
      "--inserts",
      "--column-inserts",
      "--no-owner",
      "--no-privileges",
      "-f",
      dumpPath,
    ]);
    const rawSql = await readFile(dumpPath, "utf8");
    const sanitized = rawSql
      .split(/\r?\n/)
      .filter((line) => !line.startsWith("\\restrict ") && !line.startsWith("\\unrestrict "))
      .join("\n");
    await writeFile(dumpPath, sanitized, "utf8");
    console.log("Refreshed database/shauoor_ngo_complete.sql");
  }
}

main().catch((err) => {
  console.error("sync-docs failed:", err.message);
  process.exit(1);
});
