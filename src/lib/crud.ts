import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { requireAccess } from "./access";
import { logAudit, diffRows } from "./audit";
import { desc, eq, getTableColumns } from "drizzle-orm";

export interface CrudConfig {
  // Drizzle PgTable dynamic reference
  // oxlint-disable-next-line no-explicit-any
  table: any;
  module: string;
  label: string;
  searchFields?: string[];
  defaultOrder?: "asc" | "desc";
  sanitizeRow?: (row: Record<string, unknown>) => Record<string, unknown>;
  beforeCreate?: (
    body: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;
  beforeUpdate?: (
    id: number,
    body: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;
}

interface DrizzleColumnMeta {
  dataType: string;
  columnType: string;
  notNull: boolean;
  hasDefault: boolean;
}

/**
 * Strictly whitelists only columns present on the Drizzle PgTable and coerces
 * values to match PostgreSQL column types (integer, numeric, boolean, timestamp, jsonb, text).
 */
export function normalizePayloadForTable(
  // oxlint-disable-next-line no-explicit-any
  table: any,
  raw: Record<string, unknown>,
  mode: "create" | "update"
): Record<string, unknown> {
  const columns = getTableColumns(table) as unknown as Record<string, DrizzleColumnMeta>;
  const out: Record<string, unknown> = {};

  for (const [colKey, colMeta] of Object.entries(columns)) {
    // Never allow overriding serial PK or immutable createdAt
    if (colKey === "id" || colKey === "createdAt") continue;

    if (mode === "update" && colKey === "updatedAt") {
      out.updatedAt = new Date();
      continue;
    }

    if (!(colKey in raw)) continue;
    const val = raw[colKey];
    if (val === undefined) continue;

    const { columnType, dataType, notNull, hasDefault } = colMeta;

    if (columnType === "PgTimestamp" || dataType === "date") {
      if (val === null || val === "") {
        if (!notNull) out[colKey] = null;
      } else if (val instanceof Date) {
        if (!Number.isNaN(val.getTime())) out[colKey] = val;
      } else if (typeof val === "string") {
        const parsed = new Date(val);
        if (!Number.isNaN(parsed.getTime())) out[colKey] = parsed;
      }
      continue;
    }

    if (columnType === "PgInteger") {
      if (val === null || val === "") {
        if (!notNull) out[colKey] = null;
        else if (!hasDefault) out[colKey] = 0;
      } else {
        const num = Number(val);
        if (!Number.isFinite(num)) {
          throw new Error(`Invalid integer value for "${colKey}"`);
        }
        out[colKey] = Math.trunc(num);
      }
      continue;
    }

    if (columnType === "PgNumeric") {
      if (val === null || val === "") {
        if (!notNull && !hasDefault) out[colKey] = null;
        else out[colKey] = "0";
      } else {
        const num = Number(val);
        if (!Number.isFinite(num)) {
          throw new Error(`Invalid numeric value for "${colKey}"`);
        }
        out[colKey] = String(val).trim();
      }
      continue;
    }

    if (columnType === "PgBoolean") {
      if (typeof val === "boolean") {
        out[colKey] = val;
      } else if (val === "true" || val === "1" || val === 1) {
        out[colKey] = true;
      } else if (val === "false" || val === "0" || val === 0) {
        out[colKey] = false;
      } else {
        out[colKey] = Boolean(val);
      }
      continue;
    }

    if (columnType === "PgJsonb" || dataType === "json") {
      if (typeof val === "string") {
        try {
          out[colKey] = JSON.parse(val);
        } catch {
          out[colKey] = [];
        }
      } else {
        out[colKey] = val;
      }
      continue;
    }

    // PgText and fallback
    if (val === null) {
      if (!notNull) out[colKey] = null;
    } else {
      out[colKey] = String(val);
    }
  }

  return out;
}

export function createCrudHandlers(config: CrudConfig) {
  async function GET(req: NextRequest) {
    const auth = await requireAccess(config.module, "view");
    if ("error" in auth) return auth.error;

    try {
      const url = new URL(req.url);
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const all = await db
        .select()
        .from(config.table)
        .orderBy(
          config.defaultOrder === "asc"
            ? config.table.id
            : desc(config.table.id)
        );

      let rows = all as Record<string, unknown>[];

      // Column filters (?filter_status=Active, etc.) validated against actual schema columns
      const validCols = new Set(
        Object.keys(getTableColumns(config.table) as Record<string, unknown>)
      );
      url.searchParams.forEach((val, key) => {
        if (key.startsWith("filter_") && val) {
          const field = key.slice(7);
          if (validCols.has(field)) {
            rows = rows.filter(
              (r) => String(r[field] ?? "").toLowerCase() === val.toLowerCase()
            );
          }
        }
      });

      if (q) {
        const fields = config.searchFields || [];
        rows = rows.filter((r) => {
          if (fields.length > 0) {
            return fields.some((f) =>
              String(r[f] ?? "").toLowerCase().includes(q)
            );
          }
          return Object.values(r).some((v) =>
            String(v ?? "").toLowerCase().includes(q)
          );
        });
      }

      if (config.sanitizeRow) {
        rows = rows.map(config.sanitizeRow);
      }

      return NextResponse.json({ rows, total: rows.length });
    } catch (err) {
      console.error(`GET ${config.module} error:`, err);
      return NextResponse.json(
        { error: `Failed to fetch ${config.label}` },
        { status: 500 }
      );
    }
  }

  async function POST(req: NextRequest) {
    const body = await req.json();

    // Bulk import support
    if (Array.isArray(body.importRows)) {
      const auth = await requireAccess(config.module, "import");
      if ("error" in auth) return auth.error;

      try {
        const inserted: Record<string, unknown>[] = [];
        for (const rawItem of body.importRows) {
          const prepared = config.beforeCreate
            ? await config.beforeCreate(rawItem)
            : rawItem;
          const item = normalizePayloadForTable(config.table, prepared, "create");
          const res = (await db
            .insert(config.table)
            .values(item)
            .returning()) as unknown as Record<string, unknown>[];
          if (res[0]) inserted.push(res[0]);
        }
        await logAudit({
          userId: auth.user.userId,
          userName: auth.user.fullName,
          module: config.module,
          action: "import",
          recordId: `bulk:${inserted.length}`,
          summary: `Imported ${inserted.length} ${config.label} record(s)`,
        });
        return NextResponse.json({ rows: inserted, count: inserted.length }, { status: 201 });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Import failed";
        return NextResponse.json({ error: msg }, { status: 400 });
      }
    }

    const auth = await requireAccess(config.module, "create");
    if ("error" in auth) return auth.error;

    try {
      const prepared = config.beforeCreate ? await config.beforeCreate(body) : body;
      const data = normalizePayloadForTable(config.table, prepared, "create");
      const createdRes = (await db
        .insert(config.table)
        .values(data)
        .returning()) as unknown as Record<string, unknown>[];
      const row = createdRes[0] || {};
      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: config.module,
        action: "create",
        recordId: String(row.id ?? ""),
        summary: `Created ${config.label} #${row.id ?? ""}`,
        changes: diffRows(null, row),
      });
      return NextResponse.json(
        { row: config.sanitizeRow ? config.sanitizeRow(row) : row },
        { status: 201 }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to create ${config.label}`;
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  return { GET, POST };
}

export function createCrudItemHandlers(config: CrudConfig) {
  async function GET(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) {
    const auth = await requireAccess(config.module, "view");
    if ("error" in auth) return auth.error;

    const { id } = await context.params;
    const numId = Number(id);
    const [row] = await db
      .select()
      .from(config.table)
      .where(eq(config.table.id, numId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    const clean = config.sanitizeRow
      ? config.sanitizeRow(row as Record<string, unknown>)
      : row;
    return NextResponse.json({ row: clean });
  }

  async function PATCH(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) {
    const auth = await requireAccess(config.module, "edit");
    if ("error" in auth) return auth.error;

    const { id } = await context.params;
    const numId = Number(id);
    const [existing] = await db
      .select()
      .from(config.table)
      .where(eq(config.table.id, numId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    try {
      const body = await req.json();
      const prepared = config.beforeUpdate
        ? await config.beforeUpdate(numId, body)
        : body;
      const data = normalizePayloadForTable(config.table, prepared, "update");

      const updatedRes = (await db
        .update(config.table)
        .set(data)
        .where(eq(config.table.id, numId))
        .returning()) as unknown as Record<string, unknown>[];
      const updated = updatedRes[0] || {};

      const oldObj = existing as Record<string, unknown>;
      const newObj = updated as Record<string, unknown>;
      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: config.module,
        action: "update",
        recordId: String(numId),
        summary: `Updated ${config.label} #${numId}`,
        changes: diffRows(oldObj, newObj),
      });

      return NextResponse.json({
        row: config.sanitizeRow ? config.sanitizeRow(newObj) : newObj,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Update failed";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  async function DELETE(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) {
    const auth = await requireAccess(config.module, "delete");
    if ("error" in auth) return auth.error;

    const { id } = await context.params;
    const numId = Number(id);
    const [existing] = await db
      .select()
      .from(config.table)
      .where(eq(config.table.id, numId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    try {
      await db.delete(config.table).where(eq(config.table.id, numId));
      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: config.module,
        action: "delete",
        recordId: String(numId),
        summary: `Deleted ${config.label} #${numId}`,
        changes: diffRows(existing as Record<string, unknown>, null),
      });
      return NextResponse.json({ ok: true });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Cannot delete record because it is referenced by other transactions.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  return { GET, PATCH, DELETE };
}
