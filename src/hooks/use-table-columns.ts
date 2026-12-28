"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { TableColumnMeta } from "@/lib/table-schema";
import { fkLabelKey, type ExportColumn } from "@/lib/exports";
import { readJson } from "@/lib/http";

export interface TableSchemaResponse {
  table: string;
  label: string;
  columns: TableColumnMeta[];
  /** Blank/placeholder row used as the first line of a CSV template. */
  sampleRow: Record<string, string>;
}

/**
 * Loads the complete column list of a table from `/api/schema/columns`.
 *
 * Import templates and exports are built from this so they always contain every
 * column of the underlying table, not just the handful shown on screen.
 */
export function useTableColumns(table?: string) {
  const query = useQuery<TableSchemaResponse>({
    queryKey: ["table-schema", table],
    enabled: Boolean(table),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await fetch(`/api/schema/columns?table=${encodeURIComponent(String(table))}`);
      const json = await readJson<TableSchemaResponse & { error?: string }>(res);
      if (!res.ok) throw new Error(json.error || "Failed to load the table definition.");
      return json;
    },
  });

  return {
    columns: query.data?.columns ?? [],
    label: query.data?.label ?? "",
    sampleRow: query.data?.sampleRow ?? {},
    isLoading: query.isLoading,
    error: query.error instanceof Error ? query.error.message : null,
  };
}

/** `membershipNo` → `Membership No`. */
function humanise(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

/**
 * Keys that must never reach a file, even when the API returns them.
 * The server also filters these out of `/api/schema/columns`.
 */
const HIDDEN_EXPORT_KEYS = new Set(["passwordHash", "password", "jwtSecret"]);

/** True for values that make sense in a flat CSV/Excel cell. */
function isScalar(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

/**
 * Builds the final export column list:
 *  1. the page's own columns (keeps friendly labels and column order),
 *  2. every remaining table column from the schema,
 *  3. any extra scalar fields present in the data (joined/enriched values).
 *
 * The result therefore always contains **all** columns.
 */
export function buildExportColumns(
  schemaColumns: TableColumnMeta[],
  explicitColumns: ExportColumn[],
  rows: Record<string, unknown>[]
): ExportColumn[] {
  const result: ExportColumn[] = [];
  const seen = new Set<string>();
  const sample = rows[0] ?? {};

  /**
   * Foreign keys export the related **name** when the API sent it next to the
   * id (`countryId` + `countryName`), so files never carry raw ids.
   */
  const resolve = (key: string, label: string): ExportColumn => {
    const labelKey = fkLabelKey(sample, key);
    if (!labelKey) return { key, label };
    return { key: labelKey, label: label.replace(/\s*ID$/i, "") };
  };

  const push = (key: string, label: string) => {
    if (seen.has(key) || HIDDEN_EXPORT_KEYS.has(key)) return;
    const column = resolve(key, label);
    // Another id column already exported this name — keep a single column.
    if (column.key !== key && seen.has(column.key)) {
      seen.add(key);
      return;
    }
    // Mark both keys so the "extra fields" pass cannot add them again.
    seen.add(key);
    seen.add(column.key);
    result.push(column);
  };

  for (const column of explicitColumns) push(column.key, column.label);
  for (const column of schemaColumns) push(column.key, column.label);

  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (seen.has(key) || HIDDEN_EXPORT_KEYS.has(key)) continue;
      if (!isScalar(row[key])) continue;
      seen.add(key);
      result.push({ key, label: humanise(key) });
    }
  }

  return result;
}

/** Full template columns (every table column, schema order). */
export function buildTemplateColumns(schemaColumns: TableColumnMeta[]): ExportColumn[] {
  return schemaColumns
    .filter((column) => !HIDDEN_EXPORT_KEYS.has(column.key))
    .map((column) => ({ key: column.key, label: column.label }));
}

/** Memoised variant of {@link buildExportColumns} for render paths. */
export function useExportColumns(
  schemaColumns: TableColumnMeta[],
  explicitColumns: ExportColumn[],
  rows: Record<string, unknown>[]
): ExportColumn[] {
  return useMemo(
    () => buildExportColumns(schemaColumns, explicitColumns, rows),
    [schemaColumns, explicitColumns, rows]
  );
}
