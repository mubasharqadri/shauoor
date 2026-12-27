import { NextResponse } from "next/server";
import { db } from "@/db";
import { areas, cities, countries, districts, provinces } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { requireAccess } from "@/lib/access";
import { toUserMessage } from "@/lib/api-errors";
import { GEO_TEMPLATES, type GeoTarget, isGeoTarget } from "@/lib/geo-templates";
import {
  cleanName,
  matchReference,
  normaliseName,
  type NameLookupRow,
} from "@/lib/name-match";

/**
 * CSV importers for the geography tables.
 *
 * A row's parent may be given by **name, ISO code or id**, so a plain
 * spreadsheet (`Lahore, Punjab`) imports without looking up numeric ids first.
 * Names are matched forgivingly (case, spacing, punctuation and small typos are
 * tolerated, e.g. “Khyber Pakhtunkhawah” → “Khyber Pakhtunkhwa”), missing
 * parents can be created on the fly, rows that already exist are skipped
 * instead of duplicated, and every rejected row is reported back with its line
 * number and a fixable reason.
 */

export interface GeoImportResult {
  target: GeoTarget;
  /** Rows inserted. */
  count: number;
  /** Rows not inserted (duplicates + rejected rows). */
  skipped: number;
  /** Inserted rows. */
  rows: Array<Record<string, unknown>>;
  /** Rows rejected with an actionable reason. */
  failed: Array<{ row: number; reason: string }>;
  /** Rows skipped because they already exist. */
  duplicates: Array<{ row: number; reason: string }>;
  /** Parents created on the fly (e.g. `Province “Balochistan”`). */
  createdParents: string[];
}

/* -------------------------------------------------------------------------- */
/* Table specifications                                                       */
/* -------------------------------------------------------------------------- */

interface GeoSpec {
  table: typeof countries | typeof provinces | typeof districts | typeof cities | typeof areas;
  /** Foreign key column of the parent. */
  fk?: "countryId" | "provinceId" | "districtId" | "cityId";
  /** Parent table whose rows are searched for the reference. */
  parent?: GeoTarget;
  /** Accepted CSV keys for the parent reference, most specific first. */
  parentKeys: string[];
  /** Accepted CSV keys for the row's own name. */
  nameKeys: string[];
  /** Accepted CSV keys for higher ancestors (used when parents are created). */
  countryKeys?: string[];
  provinceKeys?: string[];
  districtKeys?: string[];
  /** Extra value columns copied from the sheet (e.g. ISO code). */
  valueColumns: string[];
}

/** Common abbreviations people type instead of the full province name. */
const PROVINCE_ALIASES: Record<string, string> = {
  kpk: "Khyber Pakhtunkhwa",
  kp: "Khyber Pakhtunkhwa",
  nwfp: "Khyber Pakhtunkhwa",
  ajk: "Azad Jammu and Kashmir",
  pojk: "Azad Jammu and Kashmir",
  gb: "Gilgit-Baltistan",
  ict: "Islamabad Capital Territory",
  isb: "Islamabad Capital Territory",
};

const COUNTRY_ALIASES: Record<string, string> = {
  pk: "Pakistan",
  pak: "Pakistan",
  pakistan: "Pakistan",
};

/** Alias table for a geography level (empty when there is none). */
function aliasesFor(target: GeoTarget): Record<string, string> {
  if (target === "provinces") return PROVINCE_ALIASES;
  if (target === "countries") return COUNTRY_ALIASES;
  return {};
}

const COUNTRY_KEYS = ["countryId", "country", "countryName", "countryIsoCode", "isoCode", "parent", "parentName"];
const PROVINCE_KEYS = ["provinceId", "province", "provinceName", "parent", "parentName"];
const DISTRICT_KEYS = ["districtId", "district", "districtName", "parent", "parentName"];
const CITY_KEYS = ["cityId", "city", "cityName", "parent", "parentName"];

const SPECS: Record<GeoTarget, GeoSpec> = {
  countries: {
    table: countries,
    nameKeys: ["name", "country", "countryName", "title"],
    parentKeys: [],
    valueColumns: ["isoCode", "phoneCode"],
  },
  provinces: {
    table: provinces,
    fk: "countryId",
    parent: "countries",
    nameKeys: ["name", "province", "provinceName", "title"],
    parentKeys: COUNTRY_KEYS,
    valueColumns: [],
  },
  districts: {
    table: districts,
    fk: "provinceId",
    parent: "provinces",
    nameKeys: ["name", "district", "districtName", "title"],
    parentKeys: PROVINCE_KEYS,
    countryKeys: COUNTRY_KEYS,
    valueColumns: [],
  },
  cities: {
    table: cities,
    fk: "districtId",
    parent: "districts",
    nameKeys: ["name", "city", "cityName", "title"],
    parentKeys: DISTRICT_KEYS,
    countryKeys: COUNTRY_KEYS,
    provinceKeys: PROVINCE_KEYS,
    valueColumns: [],
  },
  areas: {
    table: areas,
    fk: "cityId",
    parent: "cities",
    nameKeys: ["name", "area", "areaName", "title"],
    parentKeys: CITY_KEYS,
    countryKeys: COUNTRY_KEYS,
    provinceKeys: PROVINCE_KEYS,
    districtKeys: DISTRICT_KEYS,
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

/** Human label of each geography level, used inside error messages. */
const TARGET_LABEL: Record<GeoTarget, string> = {
  countries: "Country",
  provinces: "Province",
  districts: "District",
  cities: "City",
  areas: "Area",
};

/** Loads every row of one geography table for reference matching. */
async function loadLookup(target: GeoTarget): Promise<NameLookupRow[]> {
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
      return new Set(rows.map((row) => normaliseName(row.name)));
    }
    case "provinces": {
      const rows = await db
        .select({ name: provinces.name, parentId: provinces.countryId })
        .from(provinces);
      return new Set(rows.map((row) => `${normaliseName(row.name)}|${row.parentId}`));
    }
    case "districts": {
      const rows = await db
        .select({ name: districts.name, parentId: districts.provinceId })
        .from(districts);
      return new Set(rows.map((row) => `${normaliseName(row.name)}|${row.parentId}`));
    }
    case "cities": {
      const rows = await db
        .select({ name: cities.name, parentId: cities.districtId })
        .from(cities);
      return new Set(rows.map((row) => `${normaliseName(row.name)}|${row.parentId}`));
    }
    default: {
      const rows = await db.select({ name: areas.name, parentId: areas.cityId }).from(areas);
      return new Set(rows.map((row) => `${normaliseName(row.name)}|${row.parentId}`));
    }
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** First non-empty value among a list of accepted CSV keys. */
function pick(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = cleanName(row[key]);
    if (value) return value;
  }
  return "";
}

interface ImportContext {
  lookups: Record<GeoTarget, NameLookupRow[]>;
  createdParents: string[];
}

/**
 * Creates a missing parent row (and, when needed, its own ancestors) from the
 * names present on the CSV row. Returns the new lookup row.
 */
async function createParent(
  parent: GeoTarget,
  name: string,
  row: Record<string, unknown>,
  context: ImportContext
): Promise<NameLookupRow> {
  const push = (target: GeoTarget, created: NameLookupRow) => {
    context.lookups[target].push(created);
    context.createdParents.push(`${TARGET_LABEL[target]} “${created.name}”`);
    return created;
  };

  const ensureCountry = async (): Promise<NameLookupRow> => {
    const reference = pick(row, COUNTRY_KEYS);
    if (reference) {
      const match = matchReference(reference, context.lookups.countries, COUNTRY_ALIASES);
      if (match.row) return match.row;
    }
    if (context.lookups.countries.length === 1) return context.lookups.countries[0];
    if (reference) {
      const name = cleanName(reference);
      const [created] = await db
        .insert(countries)
        .values({ name })
        .returning({ id: countries.id, name: countries.name });
      return push("countries", created);
    }
    throw new Error(
      "no country is defined — add a country first, or include a “country” column in the file"
    );
  };

  const ensureProvince = async (): Promise<NameLookupRow> => {
    const reference = pick(row, PROVINCE_KEYS);
    if (reference) {
      const match = matchReference(reference, context.lookups.provinces, PROVINCE_ALIASES);
      if (match.row) return match.row;
    }
    if (!reference) {
      throw new Error(
        `a province is required to create ${TARGET_LABEL[parent].toLowerCase()} “${name}” — add a “province” column`
      );
    }
    const country = await ensureCountry();
    const provinceName = matchReference(reference, [], PROVINCE_ALIASES).resolvedName;
    const [created] = await db
      .insert(provinces)
      .values({ countryId: country.id, name: provinceName })
      .returning({ id: provinces.id, name: provinces.name });
    return push("provinces", created);
  };

  const ensureDistrict = async (): Promise<NameLookupRow> => {
    const reference = pick(row, DISTRICT_KEYS);
    if (reference) {
      const match = matchReference(reference, context.lookups.districts);
      if (match.row) return match.row;
    }
    if (!reference) {
      throw new Error(
        `a district is required to create ${TARGET_LABEL[parent].toLowerCase()} “${name}” — add a “district” column`
      );
    }
    const province = await ensureProvince();
    const [created] = await db
      .insert(districts)
      .values({ provinceId: province.id, name: cleanName(reference) })
      .returning({ id: districts.id, name: districts.name });
    return push("districts", created);
  };

  switch (parent) {
    case "countries": {
      const [created] = await db
        .insert(countries)
        .values({ name })
        .returning({ id: countries.id, name: countries.name });
      return push("countries", created);
    }
    case "provinces": {
      const country = await ensureCountry();
      const [created] = await db
        .insert(provinces)
        .values({ countryId: country.id, name })
        .returning({ id: provinces.id, name: provinces.name });
      return push("provinces", created);
    }
    case "districts": {
      const province = await ensureProvince();
      const [created] = await db
        .insert(districts)
        .values({ provinceId: province.id, name })
        .returning({ id: districts.id, name: districts.name });
      return push("districts", created);
    }
    case "cities":
    default: {
      const district = await ensureDistrict();
      const [created] = await db
        .insert(cities)
        .values({ districtId: district.id, name })
        .returning({ id: cities.id, name: cities.name });
      return push("cities", created);
    }
  }
}

/**
 * Imports geography rows.
 *
 * `parentId` may be supplied on the request to force every row under one parent
 * (e.g. importing districts of a single province selected in the UI).
 * `createMissingParents` (default `true`) creates parents that the file names
 * but that do not exist yet — so a district list for a new province still
 * imports cleanly.
 */
export async function importGeoRows(
  target: GeoTarget,
  rows: Array<Record<string, unknown>>,
  options: {
    parentId?: number | null;
    createMissingParents?: boolean;
    /** 1-based row number of the first data row, used in error messages. */
    firstDataRow?: number;
  } = {}
): Promise<GeoImportResult> {
  const spec = SPECS[target];
  const template = GEO_TEMPLATES[target];
  const label = TARGET_LABEL[target];
  const createMissingParents = options.createMissingParents ?? true;
  const firstDataRow = options.firstDataRow && options.firstDataRow >= 2 ? options.firstDataRow : 2;

  const context: ImportContext = {
    lookups: {
      countries: await loadLookup("countries"),
      provinces: await loadLookup("provinces"),
      districts: await loadLookup("districts"),
      cities: await loadLookup("cities"),
      areas: await loadLookup("areas"),
    },
    createdParents: [],
  };
  const existing = await loadExisting(target);

  // A parent id supplied by the UI must exist, otherwise every row would fail
  // on the foreign key with a database error instead of a readable message.
  if (spec.fk && options.parentId) {
    const parentTarget = spec.parent as GeoTarget;
    const known = context.lookups[parentTarget].some((entry) => entry.id === options.parentId);
    if (!known) {
      return {
        target,
        count: 0,
        skipped: rows.length,
        rows: [],
        failed: rows.map((_row, index) => ({
          row: index + firstDataRow,
          reason: `The selected ${TARGET_LABEL[parentTarget].toLowerCase()} (id ${options.parentId}) no longer exists — pick it again.`,
        })),
        duplicates: [],
        createdParents: [],
      };
    }
  }

  const values: Array<Record<string, unknown>> = [];
  const failed: Array<{ row: number; reason: string }> = [];
  const duplicates: Array<{ row: number; reason: string }> = [];
  const headerLabels = new Set([
    normaliseName(label),
    normaliseName(`${label}name`),
    normaliseName("name"),
  ]);

  for (const [index, row] of rows.entries()) {
    // Row number as it appears in the spreadsheet (header + leading title rows).
    const line = index + firstDataRow;

    const name = pick(row, spec.nameKeys);
    if (!name) {
      failed.push({
        row: line,
        reason: `${label} name is required (expected a “${template.columns[0].label}” column).`,
      });
      continue;
    }

    // Spreadsheets pasted from elsewhere often repeat the header row.
    if (headerLabels.has(normaliseName(name))) continue;

    let parentId: number | null = options.parentId ?? null;
    let parentName = "";

    if (spec.fk) {
      const parentTarget = spec.parent as GeoTarget;

      if (parentId) {
        const known = context.lookups[parentTarget].find((entry) => entry.id === parentId);
        parentName = known?.name ?? "";
      } else {
        const reference = pick(row, spec.parentKeys);

        if (!reference) {
          // Only one candidate parent in the database: use it, no column needed.
          const only = context.lookups[parentTarget];
          if (only.length === 1) {
            parentId = only[0].id;
            parentName = only[0].name;
          } else {
            failed.push({
              row: line,
              reason: `${TARGET_LABEL[parentTarget]} is required for every row — add a “${
                template.columns[1]?.label ?? "parent"
              }” column, or pick a ${TARGET_LABEL[parentTarget].toLowerCase()} before uploading.`,
            });
            continue;
          }
        }

        if (!parentId && reference) {
          const match = matchReference(
            reference,
            context.lookups[parentTarget],
            aliasesFor(parentTarget)
          );

          if (match.row) {
            parentId = match.row.id;
            parentName = match.row.name;
          } else if (createMissingParents && !/^\d+$/.test(reference)) {
            try {
              const created = await createParent(
                parentTarget,
                match.resolvedName || cleanName(reference),
                row,
                context
              );
              parentId = created.id;
              parentName = created.name;
            } catch (err) {
              failed.push({
                row: line,
                reason:
                  `${TARGET_LABEL[parentTarget]} “${reference}” could not be created — ` +
                  (err instanceof Error ? err.message : "unknown error") +
                  ".",
              });
              continue;
            }
          } else {
            const isNumeric = /^\d+$/.test(reference);
            const hint = isNumeric
              ? ` No ${TARGET_LABEL[parentTarget].toLowerCase()} has the id ${reference} — use its name instead, or check the id.`
              : match.suggestions.length
                ? ` Did you mean “${match.suggestions[0]}”?`
                : ` Existing ${TARGET_LABEL[parentTarget].toLowerCase()}s: ${context.lookups[
                    parentTarget
                  ]
                    .slice(0, 8)
                    .map((entry) => entry.name)
                    .join(", ")}.`;
            failed.push({
              row: line,
              reason: `${TARGET_LABEL[parentTarget]} “${reference}” was not found.${hint}`,
            });
            continue;
          }
        }
      }

      const key = `${normaliseName(name)}|${parentId}`;
      if (existing.has(key)) {
        duplicates.push({
          row: line,
          reason: `${name}${parentName ? ` (${parentName})` : ""} already exists.`,
        });
        continue;
      }
      existing.add(key);
    } else {
      const key = normaliseName(name);
      if (existing.has(key)) {
        duplicates.push({ row: line, reason: `${name} already exists.` });
        continue;
      }
      existing.add(key);
    }

    const record: Record<string, unknown> = { name };
    if (spec.fk) record[spec.fk] = parentId;
    for (const column of spec.valueColumns) {
      const value = cleanName(row[column]);
      if (value) record[column] = value;
    }
    values.push(record);
  }

  const inserted: Array<Record<string, unknown>> = [];
  for (const batch of chunk(values, 250)) {
    const batchRows = (await db
      .insert(spec.table)
      .values(batch as never)
      .returning()) as unknown as Array<Record<string, unknown>>;
    inserted.push(...batchRows);
  }

  return {
    target,
    count: inserted.length,
    skipped: failed.length + duplicates.length,
    rows: inserted,
    failed,
    duplicates,
    createdParents: context.createdParents,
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
  let body: {
    importRows?: unknown;
    parentId?: unknown;
    createMissingParents?: unknown;
    firstDataRow?: unknown;
  } | null = null;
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
      {
        parentId: body.parentId ? Number(body.parentId) : null,
        createMissingParents: body.createMissingParents !== false,
        firstDataRow: body.firstDataRow ? Number(body.firstDataRow) : 2,
      }
    );

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: moduleName,
      action: "import",
      recordId: `bulk:${target}`,
      summary: `Imported ${result.count} ${GEO_TEMPLATES[target].label.toLowerCase()} from CSV (${
        result.skipped
      } skipped${result.createdParents.length ? `, ${result.createdParents.length} parents created` : ""})`,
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
