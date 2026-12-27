import { NextResponse } from "next/server";
import { db } from "@/db";
import { areas, cities, countries, districts, provinces } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { requireAccess } from "@/lib/access";
import { toUserMessage } from "@/lib/api-errors";
import { GEO_TEMPLATES, type GeoTarget, isGeoTarget } from "@/lib/geo-templates";

/**
 * CSV importers for the geography tables.
 *
 * A row's parent may be given by **name, ISO code or id**, so a plain
 * spreadsheet (`Lahore, Punjab`) imports without looking up numeric ids first.
 * Rows that already exist (same name under the same parent) are skipped instead
 * of being duplicated, and every rejected row is reported back with its line
 * number and reason.
 */

export interface GeoImportResult {
  target: GeoTarget;
  /** Rows inserted. */
  count: number;
  /** Rows skipped (already present / unknown parent). */
  skipped: number;
  rows: Array<Record<string, unknown>>;
  failed: Array<{ row: number; reason: string }>;
}

interface LookupRow {
  id: number;
  name: string;
  code?: string;
}

const text = (value: unknown): string => String(value ?? "").trim();

/** Matches a CSV reference against id, exact name (case-insensitive) or code. */
function matchReference(reference: unknown, rows: LookupRow[]): LookupRow | null {
  const value = text(reference);
  if (!value) return null;

  const asNumber = Number(value);
  if (Number.isInteger(asNumber) && asNumber > 0) {
    const byId = rows.find((row) => row.id === asNumber);
    if (byId) return byId;
  }

  const lower = value.toLowerCase();
  return (
    rows.find((row) => row.name.trim().toLowerCase() === lower) ??
    rows.find((row) => (row.code ?? "").trim().toLowerCase() === lower) ??
    null
  );
}

interface GeoSpec {
  table: typeof countries | typeof provinces | typeof districts | typeof cities | typeof areas;
  /** Foreign key column of the parent. */
  fk?: "countryId" | "provinceId" | "districtId" | "cityId";
  /** Parent table whose rows are searched for the reference. */
  parent?: GeoTarget;
  /** Accepted CSV keys for the parent reference, most specific first. */
  parentKeys: string[];
  /** Extra value columns copied from the sheet (e.g. ISO code). */
  valueColumns: string[];
}

const SPECS: Record<GeoTarget, GeoSpec> = {
  countries: {
    table: countries,
    parentKeys: [],
    valueColumns: ["isoCode", "phoneCode"],
  },
  provinces: {
    table: provinces,
    fk: "countryId",
    parent: "countries",
    parentKeys: ["countryId", "country", "countryName", "isoCode", "countryIsoCode"],
    valueColumns: [],
  },
  districts: {
    table: districts,
    fk: "provinceId",
    parent: "provinces",
    parentKeys: ["provinceId", "province", "provinceName"],
    valueColumns: [],
  },
  cities: {
    table: cities,
    fk: "districtId",
    parent: "districts",
    parentKeys: ["districtId", "district", "districtName"],
    valueColumns: [],
  },
  areas: {
    table: areas,
    fk: "cityId",
    parent: "cities",
    parentKeys: ["cityId", "city", "cityName"],
    valueColumns: [],
  },
};

/** Field name that carries the parent's display name on list rows. */
const PARENT_LABEL_KEY: Record<GeoTarget, string> = {
  countries: "countryName",
  provinces: "countryName",
  districts: "provinceName",
  cities: "districtName",
  areas: "cityName",
};

const PARENT_TABLE: Record<string, GeoSpec> = {
  countries: SPECS.countries,
  provinces: SPECS.provinces,
  districts: SPECS.districts,
  cities: SPECS.cities,
};

/** Loads every row of one geography table for reference matching. */
async function loadLookup(target: GeoTarget): Promise<LookupRow[]> {
  switch (target) {
    case "countries": {
      const rows = await db
        .select({ id: countries.id, name: countries.name, isoCode: countries.isoCode })
        .from(countries);
      return rows.map((row) => ({ id: row.id, name: row.name, code: row.isoCode ?? "" }));
    }
    case "provinces": {
      const rows = await db.select({ id: provinces.id, name: provinces.name }).from(provinces);
      return rows;
    }
    case "districts": {
      const rows = await db.select({ id: districts.id, name: districts.name }).from(districts);
      return rows;
    }
    case "cities": {
      const rows = await db.select({ id: cities.id, name: cities.name }).from(cities);
      return rows;
    }
    default: {
      const rows = await db.select({ id: areas.id, name: areas.name }).from(areas);
      return rows;
    }
  }
}

/** Existing (name + parent) pairs, used to skip duplicates. */
async function loadExisting(target: GeoTarget): Promise<Set<string>> {
  switch (target) {
    case "countries": {
      const rows = await db.select({ name: countries.name }).from(countries);
      return new Set(rows.map((row) => row.name.trim().toLowerCase()));
    }
    case "provinces": {
      const rows = await db
        .select({ name: provinces.name, parentId: provinces.countryId })
        .from(provinces);
      return new Set(rows.map((row) => `${row.name.trim().toLowerCase()}|${row.parentId}`));
    }
    case "districts": {
      const rows = await db
        .select({ name: districts.name, parentId: districts.provinceId })
        .from(districts);
      return new Set(rows.map((row) => `${row.name.trim().toLowerCase()}|${row.parentId}`));
    }
    case "cities": {
      const rows = await db
        .select({ name: cities.name, parentId: cities.districtId })
        .from(cities);
      return new Set(rows.map((row) => `${row.name.trim().toLowerCase()}|${row.parentId}`));
    }
    default: {
      const rows = await db.select({ name: areas.name, parentId: areas.cityId }).from(areas);
      return new Set(rows.map((row) => `${row.name.trim().toLowerCase()}|${row.parentId}`));
    }
  }
}

/**
 * Imports geography rows.
 *
 * `parentId` may be supplied on the request to force every row under one parent
 * (e.g. importing districts of a single province selected in the UI).
 */
export async function importGeoRows(
  target: GeoTarget,
  rows: Array<Record<string, unknown>>,
  options: { parentId?: number | null } = {}
): Promise<GeoImportResult> {
  const spec = SPECS[target];
  const template = GEO_TEMPLATES[target];
  const labels = template.label.replace(/s$/, "");

  const parentRows = spec.parent ? await loadLookup(spec.parent) : [];
  const existing = await loadExisting(target);

  const values: Array<Record<string, unknown>> = [];
  const failed: Array<{ row: number; reason: string }> = [];

  rows.forEach((row, index) => {
    const line = index + 2; // +1 header row, +1 for 1-based numbering
    const name = text(row.name);
    if (!name) {
      failed.push({ row: line, reason: `${labels} name is required.` });
      return;
    }

    let parentId: number | null = options.parentId ?? null;
    let parentLabel = "";

    if (spec.fk) {
      if (!parentId) {
        const reference = spec.parentKeys
          .map((key) => row[key])
          .find((value) => text(value).length > 0);
        const parent = matchReference(reference, parentRows);
        if (!parent) {
          const shown = text(reference);
          failed.push({
            row: line,
            reason: shown
              ? `${spec.parent ?? "Parent"} "${shown}" was not found.`
              : `${spec.parent ?? "Parent"} is required for every row.`,
          });
          return;
        }
        parentId = parent.id;
        parentLabel = parent.name;
      }

      const key = `${name.toLowerCase()}|${parentId}`;
      if (existing.has(key)) {
        failed.push({
          row: line,
          reason: `${name}${parentLabel ? ` (${parentLabel})` : ""} already exists.`,
        });
        return;
      }
      existing.add(key);
    } else {
      const key = name.toLowerCase();
      if (existing.has(key)) {
        failed.push({ row: line, reason: `${name} already exists.` });
        return;
      }
      existing.add(key);
    }

    const record: Record<string, unknown> = { name };
    if (spec.fk) record[spec.fk] = parentId;
    for (const column of spec.valueColumns) {
      const value = text(row[column]);
      if (value) record[column] = value;
    }
    values.push(record);
  });

  const inserted =
    values.length > 0
      ? ((await db
          .insert(spec.table)
          .values(values as never)
          .returning()) as unknown as Array<Record<string, unknown>>)
      : [];

  return {
    target,
    count: inserted.length,
    skipped: failed.length,
    rows: inserted,
    failed,
  };
}

/**
 * Shared POST hook for the five `/api/setup/<geo>` routes: intercepts a
 * `{ importRows }` payload, imports it and returns the response — or `null`
 * when the request is an ordinary single-row create.
 */
export async function importGeoRequest(
  req: Request,
  target: GeoTarget,
  moduleName = "setup"
): Promise<NextResponse | null> {
  let body: { importRows?: unknown; parentId?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return null;
  }
  if (!Array.isArray(body?.importRows) || body.importRows.length === 0) return null;

  const auth = await requireAccess(moduleName, "import");
  if ("error" in auth) return auth.error;

  try {
    const result = await importGeoRows(
      target,
      body.importRows as Array<Record<string, unknown>>,
      { parentId: body.parentId ? Number(body.parentId) : null }
    );

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: moduleName,
      action: "import",
      recordId: `bulk:${target}`,
      summary: `Imported ${result.count} ${GEO_TEMPLATES[target].label.toLowerCase()} from CSV (${
        result.skipped
      } skipped)`,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, `${GEO_TEMPLATES[target].label} import failed.`) },
      { status: 400 }
    );
  }
}

/**
 * Adds the parent **name** to list rows (`countryName`, `provinceName`,
 * `districtName`, `cityName`) so the grid shows “Pakistan”, not “Country #1”.
 */
export async function attachParentName<T extends Record<string, unknown>>(
  target: GeoTarget,
  rows: T[]
): Promise<T[]> {
  const spec = SPECS[target];
  if (!spec.fk || rows.length === 0) return rows;

  const parentLookup = await loadLookup(spec.parent as GeoTarget);
  const byId = new Map(parentLookup.map((row) => [row.id, row.name]));
  // Explicit names: naive de-pluralisation turns "countries" into "countrie".
  const labelKey = PARENT_LABEL_KEY[target];

  return rows.map((row) => {
    const id = Number(row[spec.fk as string] ?? 0);
    return { ...row, [labelKey]: byId.get(id) ?? "" };
  });
}

/** Looks one parent up by id — used by the single-row create paths. */
export async function parentNameById(
  target: GeoTarget,
  id: number | null
): Promise<string> {
  if (!id) return "";
  const spec = SPECS[target];
  if (!spec.parent) return "";
  const lookup = await loadLookup(spec.parent);
  return lookup.find((row) => row.id === id)?.name ?? "";
}

/** True when a body carries a CSV import payload. */
export function hasImportRows(body: unknown): boolean {
  const raw = body as { importRows?: unknown };
  return Array.isArray(raw?.importRows) && raw.importRows.length > 0;
}

export { isGeoTarget };
export type { GeoTarget };
