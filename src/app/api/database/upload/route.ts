import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { normalizePayloadForTable } from "@/lib/crud";
import { toUserMessage } from "@/lib/api-errors";
import { TABLE_REGISTRY, tableColumns } from "@/lib/table-schema";
import { importGeoRows, isGeoTarget } from "@/lib/geo-import";
import { GEO_TEMPLATES } from "@/lib/geo-templates";

/**
 * Bulk database upload.
 *
 * The import targets, the CSV templates and the actual inserts are all derived
 * from `TABLE_REGISTRY` (`src/lib/table-schema.ts`), so a downloaded template
 * carries **every** column of the table and every one of those columns is
 * persisted on upload — not just the handful the UI happens to show.
 */

const TARGET_KEYS = [
  "donors",
  "donees",
  "employees",
  "accounts",
  "costCenters",
  // Geography: parents may be given by name, ISO code or id.
  "countries",
  "provinces",
  "districts",
  "cities",
  "areas",
  "campaigns",
  "leads",
] as const;

const MAX_IMPORT_ROWS = 5_000;
const IMPORT_BATCH_SIZE = 250;

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export async function GET() {
  const auth = await requireAccess("database", "import");
  if ("error" in auth) return auth.error;

  return NextResponse.json({
    targets: TARGET_KEYS.map((key) => ({
      key,
      label: isGeoTarget(key)
        ? GEO_TEMPLATES[key].label
        : (TABLE_REGISTRY[key]?.label ?? key),
      geoTemplate: isGeoTarget(key) ? GEO_TEMPLATES[key] : undefined,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("database", "import");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const target = String(body?.target ?? "");
    const rows: Record<string, unknown>[] = Array.isArray(body?.rows) ? body.rows : [];

    const definition = Object.hasOwn(TABLE_REGISTRY,target)?TABLE_REGISTRY[target]:undefined;
    if (!definition || !(TARGET_KEYS as readonly string[]).includes(target)) {
      return NextResponse.json(
        { error: `Unknown import target "${target}".` },
        { status: 400 }
      );
    }
    const moduleAuth=await requireAccess(definition.module,"create");
    if("error" in moduleAuth)return moduleAuth.error;
    const importAuth=await requireAccess(definition.module,"import");
    if("error" in importAuth)return importAuth.error;
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Target table and non-empty rows array are required." },
        { status: 400 }
      );
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      return NextResponse.json(
        {
          error: `Too many rows in one upload (${rows.length}). Please split the file into chunks of ${MAX_IMPORT_ROWS} rows or fewer.`,
        },
        { status: 400 }
      );
    }

    /* ------------------------------------------------------------------ *
     * Geography targets carry their parent as a **name** (“Lahore, Punjab”),
     * so they go through the geo importer: parent resolution, duplicate
     * skipping and per-row error reporting.
     * ------------------------------------------------------------------ */
    if (isGeoTarget(target)) {
      const result = await importGeoRows(target, rows, {
        createMissingParents: body?.createMissingParents !== false,
        firstDataRow: body?.firstDataRow ? Number(body.firstDataRow) : 2,
      });

      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: "database",
        action: "import",
        recordId: `bulk:${target}`,
        summary: `Bulk uploaded ${result.count} ${GEO_TEMPLATES[target].label.toLowerCase()} (${
          result.skipped
        } skipped${
          result.createdParents.length ? `, ${result.createdParents.length} parents created` : ""
        })`,
      });

      return NextResponse.json(
        {
          rows: result.rows,
          count: result.count,
          skipped: result.skipped,
          failed: result.failed,
          duplicates: result.duplicates,
          createdParents: result.createdParents,
          columns: GEO_TEMPLATES[target].columns.map((column) => column.key),
        },
        { status: 201 }
      );
    }

    const columns = tableColumns(target) ?? [];

    const prepared: Record<string, unknown>[] = [];
    for (const [index, source] of rows.entries()) {
      // Credentials can never be set through a CSV upload.
      const raw: Record<string, unknown> = { ...source };
      for (const column of columns) {
        if (column.sensitive) delete raw[column.key];
      }
      // Tables with a natural slug (campaigns) derive it from the name.
      if (columns.some((column) => column.key === "slug")) {
        const slug = String(raw.slug ?? "").trim();
        if (!slug && raw.name) {
          raw.slug = String(raw.name)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
        }
      }

      const normalized = normalizePayloadForTable(definition.table, raw, "create");

      for (const column of columns) {
        if (!column.required || column.readOnly) continue;
        const value = raw[column.key];
        if (value === undefined || value === null || value === "") {
          throw new Error(
            `Row ${index + 2}: "${column.label}" (column "${column.key}") is required.`
          );
        }
      }
      prepared.push(normalized);
    }

    const inserted = await db.transaction(async (tx) => {
      const out: Record<string, unknown>[] = [];
      for (const batch of chunk(prepared, IMPORT_BATCH_SIZE)) {
        const res = (await tx
          .insert(definition.table)
          .values(batch as never)
          .returning()) as unknown as Record<string, unknown>[];
        out.push(...res);
      }
      return out;
    });

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "database",
      action: "import",
      recordId: `bulk:${inserted.length}`,
      summary: `Bulk uploaded ${inserted.length} ${definition.label} record(s)`,
    });

    return NextResponse.json(
      { rows: inserted.map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>!columns.some(c=>c.key===k&&c.sensitive)))), count: inserted.length, columns: columns.filter(c=>!c.sensitive).map((c) => c.key) },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error && /^Row \d+:/.test(err.message)
        ? err.message
        : toUserMessage(err, "Upload failed. Please check the file contents.");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
