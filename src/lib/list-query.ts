import { and, asc, count, desc, getTableColumns, sql, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";

/**
 * Shared list/pagination primitives for every ERP collection endpoint.
 *
 * WHY: earlier API handlers loaded whole tables into memory and filtered them in
 * JavaScript. That is O(n) in memory and O(n) in response size, so any table with
 * a few thousand rows became noticeably slow. All list endpoints now push
 * searching, filtering, sorting and paging into PostgreSQL and return a bounded
 * page of rows plus the exact total.
 */

/** Rows returned when the caller does not ask for a page size. */
export const DEFAULT_PAGE_SIZE = 25;
/** Hard ceiling for a single page — protects the database and the browser. */
export const MAX_PAGE_SIZE = 200;
/** Hard ceiling for a whole-collection export (Excel/PDF/CSV). */
export const MAX_EXPORT_ROWS = 50_000;

export type SortDirection = "asc" | "desc";

export interface ListParams {
  /** 1-based page number. */
  page: number;
  pageSize: number;
  /** Pre-computed SQL offset (0-based). */
  offset: number;
  /** Sanitised search term (trimmed, lower-cased). */
  q: string;
  /** Whitelisted sort column key, or null for the table default. */
  sortKey: string | null;
  sortDir: SortDirection;
  /** Validated `filter_<column>` values. */
  filters: Record<string, string>;
  /** True when the caller asked for the whole collection (export). */
  exportAll: boolean;
}

export interface ListMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  /** True when an export request was capped at MAX_EXPORT_ROWS. */
  truncated: boolean;
}

export interface ListResult<T> extends ListMeta {
  rows: T[];
}

export interface ParseListOptions {
  defaultPageSize?: number;
  maxPageSize?: number;
  /** Column keys that may be used for `?sort=`. */
  allowedSorts?: string[];
  defaultSort?: string;
  defaultDir?: SortDirection;
  /** Column keys that may be used for `?filter_<column>=`. */
  allowedFilters?: string[];
}

function toPositiveInt(value: string | null, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.trunc(n);
}

/** Escapes the PostgreSQL LIKE wildcards so user input is always literal. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

/**
 * Parses list controls from the request URL:
 * `?page=2&pageSize=50&q=ali&sort=name&dir=asc&all=1&filter_status=Active`
 */
export function parseListParams(
  url: URL,
  options: ParseListOptions = {}
): ListParams {
  const {
    defaultPageSize = DEFAULT_PAGE_SIZE,
    maxPageSize = MAX_PAGE_SIZE,
    allowedSorts = [],
    defaultSort,
    defaultDir = "desc",
    allowedFilters = [],
  } = options;

  const searchParams = url.searchParams;
  const exportAll = ["1", "true", "all"].includes(
    (searchParams.get("all") || "").toLowerCase()
  );

  const pageSize = Math.min(
    toPositiveInt(searchParams.get("pageSize"), defaultPageSize),
    maxPageSize
  );
  const page = toPositiveInt(searchParams.get("page"), 1);

  const requestedSort = searchParams.get("sort");
  const sortKey =
    requestedSort && allowedSorts.includes(requestedSort)
      ? requestedSort
      : defaultSort && allowedSorts.includes(defaultSort)
        ? defaultSort
        : null;
  const sortDir: SortDirection =
    (searchParams.get("dir") || "").toLowerCase() === "asc"
      ? "asc"
      : (searchParams.get("dir") || "").toLowerCase() === "desc"
        ? "desc"
        : defaultDir;

  const filters: Record<string, string> = {};
  if (allowedFilters.length > 0) {
    for (const key of allowedFilters) {
      const value = searchParams.get(`filter_${key}`);
      if (value) filters[key] = value.trim();
    }
  }

  const q = (searchParams.get("q") || "").trim().slice(0, 120);

  return {
    page: exportAll ? 1 : page,
    pageSize: exportAll ? MAX_EXPORT_ROWS : pageSize,
    offset: exportAll ? 0 : (page - 1) * pageSize,
    q,
    sortKey,
    sortDir,
    filters,
    exportAll,
  };
}

/** Returns the Drizzle column map for a table, typed for dynamic access. */
export function columnsOf(table: PgTable): Record<string, PgColumn> {
  return getTableColumns(table) as unknown as Record<string, PgColumn>;
}

/**
 * Case-insensitive "contains" search across one or more columns, evaluated by
 * PostgreSQL (`lower(col::text) LIKE ...`) so no row ever leaves the database
 * just to be filtered.
 */
export function containsSearch(
  q: string,
  columns: Array<PgColumn | undefined | null>
): SQL | undefined {
  if (!q) return undefined;
  const usable = columns.filter((c): c is PgColumn => Boolean(c));
  if (usable.length === 0) return undefined;
  const pattern = `%${escapeLike(q.toLowerCase())}%`;
  const predicates = usable.map(
    (column) => sql`lower(${column}::text) like ${pattern}`
  );
  return sql`(${sql.join(predicates, sql` or `)})`;
}

/** Case-insensitive exact match, used for `filter_<column>` values. */
export function exactFilter(
  column: PgColumn,
  value: string
): SQL | undefined {
  if (!value) return undefined;
  return sql`lower(${column}::text) = ${value.toLowerCase()}`;
}

/** Combines optional SQL conditions into a single `and(...)` clause. */
export function combine(conditions: Array<SQL | undefined>): SQL | undefined {
  const usable = conditions.filter((c): c is SQL => Boolean(c));
  if (usable.length === 0) return undefined;
  return usable.length === 1 ? usable[0] : and(...usable);
}

/** Builds the ORDER BY term for a validated sort key. */
export function orderByColumn(
  column: PgColumn,
  direction: SortDirection
): SQL {
  return direction === "asc" ? asc(column) : desc(column);
}

/** Normalises a raw count (PostgreSQL returns bigint as a string). */
export function normalizeCount(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Convenience wrapper around `count()` for filtered totals. */
export const countExpr = count();

/**
 * Turns a page of rows and the matching total into a self-describing payload.
 */
export function buildListResult<T>(
  rows: T[],
  total: number,
  params: ListParams
): ListResult<T> {
  const pageSize = params.exportAll ? rows.length || 1 : params.pageSize;
  const totalPages = params.exportAll
    ? 1
    : Math.max(1, Math.ceil(total / pageSize));
  return {
    rows,
    total,
    page: params.exportAll ? 1 : params.page,
    pageSize,
    totalPages,
    hasMore: !params.exportAll && params.page < totalPages,
    truncated: params.exportAll && total > rows.length,
  };
}

/** Applies LIMIT/OFFSET unless the caller is exporting the whole collection. */
export function pageWindow(params: ListParams): {
  limit: number;
  offset: number;
} {
  return {
    limit: params.exportAll ? MAX_EXPORT_ROWS : params.pageSize,
    offset: params.exportAll ? 0 : params.offset,
  };
}

/** ISO date (YYYY-MM-DD) helper that never shifts across time zones. */
export function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
