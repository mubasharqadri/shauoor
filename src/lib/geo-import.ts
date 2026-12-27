import { NextResponse } from "next/server";
import { db } from "@/db";
import { areas, cities, countries, districts, provinces } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { requireAccess } from "@/lib/access";
import { toUserMessage } from "@/lib/api-errors";


/**
 * CSV importers for the geography tables.
 *
 * The parent of each row can be given by id **or** by name/code, so a plain
 * spreadsheet (`Punjab, Pakistan`) imports without the user having to look up
 * numeric ids first. Existing rows are matched by (name + parent) and skipped
 * instead of being duplicated.
 */

export interface GeoImportResult {
  /** Number of rows inserted. */
  count: number;
  /** Rows that were skipped (already present or with an unknown parent). */
  skipped: number;
  rows: Array<Record<string, unknown>>;
  /** Rows whose parent could not be resolved, with the reason. */
  failed: Array<{ row: number; reason: string }>;
}

function text(value: unknown): string {
  return String(value ?? "").trim();
}

async function loadParents() {
  const [countryRows, provinceRows, districtRows, cityRows] = await Promise.all([
    db.select({ id: countries.id, name: countries.name, isoCode: countries.isoCode }).from(countries),
    db.select({ id: provinces.id, name: provinces.name, countryId: provinces.countryId }).from(provinces),
    db
      .select({ id: districts.id, name: districts.name, provinceId: districts.provinceId })
      .from(districts),
    db.select({ id: cities.id, name: cities.name, districtId: cities.districtId }).from(cities),
  ]);

  const match = (reference: unknown, rows: Array<{ id: number; name: string; code?: string }>) => {
    const value = text(reference);
    if (!value) return null;
    const asNumber = Number(value);
    if (Number.isFinite(asNumber) && asNumber > 0) {
      const byId = rows.find((row) => row.id === asNumber);
      if (byId) return byId;
    }
    const lower = value.toLowerCase();
    const byName = rows.find((row) => row.name.trim().toLowerCase() === lower);
    if (byName) return byName;
    const byCode = rows.find((row) => (row.code || "").trim().toLowerCase() === lower);
    return byCode ?? null;
  };

  return {
    country: (reference: unknown) =>
      match(
        reference,
        countryRows.map((row) => ({ id: row.id, name: row.name, code: row.isoCode || "" }))
      ),
    province: (reference: unknown) =>
      match(reference, provinceRows.map((row) => ({ id: row.id, name: row.name }))),
    district: (reference: unknown) =>
      match(reference, districtRows.map((row) => ({ id: row.id, name: row.name }))),
    city: (reference: unknown) =>
      match(reference, cityRows.map((row) => ({ id: row.id, name: row.name }))),
  };
}

function parseRows(body: unknown): Array<Record<string, unknown>> {
  const raw = body as { importRows?: unknown };
  if (raw?.importRows === undefined) return [];
  return Array.isArray(raw.importRows) ? (raw.importRows as Array<Record<string, unknown>>) : [];
}

/* ------------------------------- provinces -------------------------------- */
export async function importProvinces(req: Request): Promise<NextResponse | null> {
  const body = await req.json();
  const rows = parseRows(body);
  if (rows.length === 0) return null;

  const auth = await requireAccess("setup", "import");
  if ("error" in auth) return auth.error;

  try {
    const parents = await loadParents();
    const existing = await db
      .select({ name: provinces.name, countryId: provinces.countryId })
      .from(provinces);
    const seen = new Set(existing.map((row) => `${row.name.trim().toLowerCase()}|${row.countryId}`));

    const values: Array<{ name: string; countryId: number }> = [];
    const failed: Array<{ row: number; reason: string }> = [];

    rows.forEach((row, index) => {
      const name = text(row.name);
      const country = parents.country(row.countryId ?? row.country ?? row.countryName ?? row.isoCode);
      if (!name) return failed.push({ row: index + 2, reason: "Province name is required." });
      if (!country) {
        return failed.push({
          row: index + 2,
          reason: `Country "${text(row.countryName ?? row.country ?? row.countryId)}" not found.`,
        });
      }
      const key = `${name.toLowerCase()}|${country.id}`;
      if (seen.has(key)) return failed.push({ row: index + 2, reason: `${name} already exists.` });
      seen.add(key);
      values.push({ name, countryId: country.id });
    });

    const inserted =
      values.length > 0 ? await db.insert(provinces).values(values).returning() : [];

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "setup",
      action: "import",
      recordId: "bulk:provinces",
      summary: `Imported ${inserted.length} province(s) from CSV`,
    });

    return NextResponse.json({
      count: inserted.length,
      rows: inserted,
      skipped: failed.length,
      failed,
    } satisfies GeoImportResult);
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Province import failed.") },
      { status: 400 }
    );
  }
}

/* -------------------------------- districts -------------------------------- */
export async function importDistricts(req: Request): Promise<NextResponse | null> {
  const body = await req.json();
  const rows = parseRows(body);
  if (rows.length === 0) return null;

  const auth = await requireAccess("setup", "import");
  if ("error" in auth) return auth.error;

  try {
    const parents = await loadParents();
    const existing = await db
      .select({ name: districts.name, provinceId: districts.provinceId })
      .from(districts);
    const seen = new Set(existing.map((row) => `${row.name.trim().toLowerCase()}|${row.provinceId}`));

    const values: Array<{ name: string; provinceId: number }> = [];
    const failed: Array<{ row: number; reason: string }> = [];

    rows.forEach((row, index) => {
      const name = text(row.name);
      const province = parents.province(row.provinceId ?? row.province ?? row.provinceName);
      if (!name) return failed.push({ row: index + 2, reason: "District name is required." });
      if (!province) {
        return failed.push({
          row: index + 2,
          reason: `Province "${text(row.provinceName ?? row.province ?? row.provinceId)}" not found.`,
        });
      }
      const key = `${name.toLowerCase()}|${province.id}`;
      if (seen.has(key)) return failed.push({ row: index + 2, reason: `${name} already exists.` });
      seen.add(key);
      values.push({ name, provinceId: province.id });
    });

    const inserted =
      values.length > 0 ? await db.insert(districts).values(values).returning() : [];

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "setup",
      action: "import",
      recordId: "bulk:districts",
      summary: `Imported ${inserted.length} district(s) from CSV`,
    });

    return NextResponse.json({
      count: inserted.length,
      rows: inserted,
      skipped: failed.length,
      failed,
    } satisfies GeoImportResult);
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "District import failed.") },
      { status: 400 }
    );
  }
}

/* ---------------------------------- areas --------------------------------- */
export async function importAreas(req: Request): Promise<NextResponse | null> {
  const body = await req.json();
  const rows = parseRows(body);
  if (rows.length === 0) return null;

  const auth = await requireAccess("setup", "import");
  if ("error" in auth) return auth.error;

  try {
    const parents = await loadParents();
    const existing = await db.select({ name: areas.name, cityId: areas.cityId }).from(areas);
    const seen = new Set(existing.map((row) => `${row.name.trim().toLowerCase()}|${row.cityId}`));

    const values: Array<{ name: string; cityId: number }> = [];
    const failed: Array<{ row: number; reason: string }> = [];

    rows.forEach((row, index) => {
      const name = text(row.name);
      const city = parents.city(row.cityId ?? row.city ?? row.cityName);
      if (!name) return failed.push({ row: index + 2, reason: "Area name is required." });
      if (!city) {
        return failed.push({
          row: index + 2,
          reason: `City "${text(row.cityName ?? row.city ?? row.cityId)}" not found.`,
        });
      }
      const key = `${name.toLowerCase()}|${city.id}`;
      if (seen.has(key)) return failed.push({ row: index + 2, reason: `${name} already exists.` });
      seen.add(key);
      values.push({ name, cityId: city.id });
    });

    const inserted = values.length > 0 ? await db.insert(areas).values(values).returning() : [];

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "setup",
      action: "import",
      recordId: "bulk:areas",
      summary: `Imported ${inserted.length} area(s) from CSV`,
    });

    return NextResponse.json({
      count: inserted.length,
      rows: inserted,
      skipped: failed.length,
      failed,
    } satisfies GeoImportResult);
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Area import failed.") },
      { status: 400 }
    );
  }
}

/** True when the request body carries a CSV import payload. */
export function hasImportRows(body: unknown): boolean {
  const raw = body as { importRows?: unknown };
  return Array.isArray(raw?.importRows) && raw.importRows.length > 0;
}
