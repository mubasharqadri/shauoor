import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { requireAccess } from "./access";
import { logAudit, diffRows } from "./audit";
import { count, eq, getTableColumns } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import {
  buildListResult,
  columnsOf,
  combine,
  containsSearch,
  exactFilter,
  orderByColumn,
  pageWindow,
  parseListParams,
  DEFAULT_PAGE_SIZE,
} from "./list-query";
import { toUserMessage } from "./api-errors";

export interface CrudConfig {
  // Drizzle PgTable dynamic reference
  // oxlint-disable-next-line no-explicit-any
  table: any;
  module: string;
  label: string;
  searchFields?: string[];
  defaultOrder?: "asc" | "desc";
  defaultPageSize?: number;
  /** Columns that may never be searched (e.g. password hashes). */
  unsearchableFields?: string[];
  sanitizeRow?: (row: Record<string, unknown>) => Record<string, unknown>;
  /**
   * Adds derived/joined fields to list rows (e.g. the parent country name next
   * to `countryId`). Runs after `sanitizeRow`, before the response is built.
   */
  enrichRows?: (
    rows: Record<string, unknown>[]
  ) => Promise<Record<string, unknown>[]>;
  /**
   * Same as `enrichRows`, for a single row (create/update/get responses) so a
   * freshly saved record prints/exports exactly like a row from the list.
   */
  enrichRow?: (row: Record<string, unknown>) => Promise<Record<string, unknown>>;
  beforeCreate?: (
    body: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;
  beforeUpdate?: (
    id: number,
    body: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;
}

/** Maximum number of rows accepted by one bulk import request. */
const MAX_IMPORT_ROWS = 5_000;
/** Rows per INSERT statement during a bulk import. */
const IMPORT_BATCH_SIZE = 250;

interface DrizzleColumnMeta {
  dataType: string;
  columnType: string;
  notNull: boolean;
  hasDefault: boolean;
}

/** Parses a route `[id]` segment, returning null for anything invalid. */
function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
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

/** Chunks an array so bulk inserts stay inside PostgreSQL parameter limits. */
function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export function createCrudHandlers(config: CrudConfig) {
  async function GET(req: NextRequest) {
    const auth = await requireAccess(config.module, "view");
    if ("error" in auth) return auth.error;

    try {
      const columns = columnsOf(config.table);
      const params = parseListParams(new URL(req.url), {
        defaultPageSize: config.defaultPageSize ?? DEFAULT_PAGE_SIZE,
        allowedSorts: Object.keys(columns),
        defaultSort: "id",
        defaultDir: config.defaultOrder ?? "desc",
        allowedFilters: Object.keys(columns),
      });

      // Search only the configured fields, or every text column as a fallback.
      const searchKeys = (
        config.searchFields?.length
          ? config.searchFields
          : Object.entries(columns)
              .filter(([, column]) => column.dataType === "string")
              .map(([key]) => key)
      ).filter((key) => columns[key] && !config.unsearchableFields?.includes(key));

      const conditions: Array<SQL | undefined> = [
        containsSearch(params.q, searchKeys.map((key) => columns[key])),
      ];

      for (const [key, value] of Object.entries(params.filters)) {
        conditions.push(exactFilter(columns[key], value));
      }

      const where = combine(conditions);
      const sortColumn = params.sortKey ? columns[params.sortKey] : columns.id;
      const orderBy = sortColumn
        ? [orderByColumn(sortColumn, params.sortDir), orderByColumn(columns.id, "desc")]
        : [orderByColumn(columns.id, "desc")];
      const { limit, offset } = pageWindow(params);

      const [rawRows, totalRows] = await Promise.all([
        db
          .select()
          .from(config.table)
          .where(where)
          .orderBy(...orderBy)
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(config.table).where(where),
      ]);

      const total = Number(totalRows[0]?.value ?? 0);
      let rows = config.sanitizeRow
        ? (rawRows as Record<string, unknown>[]).map(config.sanitizeRow)
        : (rawRows as Record<string, unknown>[]);

      if (config.enrichRows) rows = await config.enrichRows(rows);

      return NextResponse.json(buildListResult(rows, total, params));
    } catch (err) {
      console.error(`GET ${config.module} error:`);
      return NextResponse.json(
        { error: toUserMessage(err, `Failed to fetch ${config.label} records.`) },
        { status: 500 }
      );
    }
  }

  async function POST(req: NextRequest) {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    // Bulk import support
    if (Array.isArray(body.importRows)) {
      const auth = await requireAccess(config.module, "import");
      if ("error" in auth) return auth.error;

      const createAuth=await requireAccess(config.module,"create");
      if("error" in createAuth)return createAuth.error;
      const importRows = body.importRows as Record<string, unknown>[];
      if (importRows.length === 0) {
        return NextResponse.json(
          { error: "No rows found in the uploaded file." },
          { status: 400 }
        );
      }
      if (importRows.length > MAX_IMPORT_ROWS) {
        return NextResponse.json(
          {
            error: `Too many rows in one import (${importRows.length}). Please split the file into chunks of ${MAX_IMPORT_ROWS} rows or fewer.`,
          },
          { status: 400 }
        );
      }

      try {
        const prepared: Record<string, unknown>[] = [];
        for (const rawItem of importRows) {
          const withHooks = config.beforeCreate
            ? await config.beforeCreate(rawItem)
            : rawItem;
          prepared.push(
            normalizePayloadForTable(config.table, withHooks, "create")
          );
        }

        // Batched inserts inside one transaction: all rows or none.
        const inserted = await db.transaction(async (tx) => {
          const out: Record<string, unknown>[] = [];
          for (const batch of chunk(prepared, IMPORT_BATCH_SIZE)) {
            const res = (await tx
              .insert(config.table)
              .values(batch)
              .returning()) as unknown as Record<string, unknown>[];
            out.push(...res);
          }
          return out;
        });

        await logAudit({
          userId: auth.user.userId,
          userName: auth.user.fullName,
          module: config.module,
          action: "import",
          recordId: `bulk:${inserted.length}`,
          summary: `Imported ${inserted.length} ${config.label} record(s)`,
        });

        return NextResponse.json(
          { rows: config.sanitizeRow ? inserted.map(config.sanitizeRow) : inserted, count: inserted.length },
          { status: 201 }
        );
      } catch (err) {
        return NextResponse.json(
          { error: toUserMessage(err, "Import failed. Please check the file contents.") },
          { status: 400 }
        );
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
      let created = config.sanitizeRow ? config.sanitizeRow(row) : row;
      if (config.enrichRow) created = await config.enrichRow(created);
      return NextResponse.json({ row: created }, { status: 201 });
    } catch (err) {
      return NextResponse.json(
        { error: toUserMessage(err, `Failed to create ${config.label}.`) },
        { status: 400 }
      );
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
    const numId = parseId(id);
    if (numId === null) {
      return NextResponse.json({ error: "Invalid record id." }, { status: 400 });
    }

    const [row] = await db
      .select()
      .from(config.table)
      .where(eq(config.table.id, numId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    let clean = config.sanitizeRow
      ? config.sanitizeRow(row as Record<string, unknown>)
      : (row as Record<string, unknown>);
    if (config.enrichRow) clean = await config.enrichRow(clean);
    return NextResponse.json({ row: clean });
  }

  async function PATCH(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) {
    const auth = await requireAccess(config.module, "edit");
    if ("error" in auth) return auth.error;

    const { id } = await context.params;
    const numId = parseId(id);
    if (numId === null) {
      return NextResponse.json({ error: "Invalid record id." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(config.table)
      .where(eq(config.table.id, numId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    try {
      const body = (await req.json()) as Record<string, unknown>;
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

      let saved = config.sanitizeRow ? config.sanitizeRow(newObj) : newObj;
      if (config.enrichRow) saved = await config.enrichRow(saved);
      return NextResponse.json({ row: saved });
    } catch (err) {
      return NextResponse.json(
        { error: toUserMessage(err, "Update failed.") },
        { status: 400 }
      );
    }
  }

  async function DELETE(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) {
    const auth = await requireAccess(config.module, "delete");
    if ("error" in auth) return auth.error;

    const { id } = await context.params;
    const numId = parseId(id);
    if (numId === null) {
      return NextResponse.json({ error: "Invalid record id." }, { status: 400 });
    }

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
      return NextResponse.json(
        {
          error: toUserMessage(
            err,
            "Cannot delete this record because it is referenced by other transactions."
          ),
        },
        { status: 400 }
      );
    }
  }

  return { GET, PATCH, DELETE };
}
