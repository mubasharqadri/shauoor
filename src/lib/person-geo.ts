import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { areas, cities, countries, districts, provinces } from "@/db/schema";

/**
 * Geography **id → name** resolution for people records (donors, donees, …).
 *
 * WHY: a person only stores foreign keys (`countryId`, `cityId`, …). Lists,
 * exports and printed forms must never show those raw numbers, so every list
 * response carries the matching `countryName` / `provinceName` / `districtName`
 * / `cityName` / `areaName` next to the id.
 */

/** Field pairs: `{ idKey }` in the row → `{ nameKey }` added to the row. */
export const GEO_NAME_FIELDS = [
  { idKey: "countryId", nameKey: "countryName" },
  { idKey: "provinceId", nameKey: "provinceName" },
  { idKey: "districtId", nameKey: "districtName" },
  { idKey: "cityId", nameKey: "cityName" },
  { idKey: "areaId", nameKey: "areaName" },
] as const;

export type GeoNameKey = (typeof GEO_NAME_FIELDS)[number]["nameKey"];

async function nameMapFor(
  level: "country" | "province" | "district" | "city" | "area",
  ids: number[]
): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();

  switch (level) {
    case "country": {
      const rows = await db
        .select({ id: countries.id, name: countries.name })
        .from(countries)
        .where(inArray(countries.id, ids));
      return new Map(rows.map((row) => [row.id, row.name]));
    }
    case "province": {
      const rows = await db
        .select({ id: provinces.id, name: provinces.name })
        .from(provinces)
        .where(inArray(provinces.id, ids));
      return new Map(rows.map((row) => [row.id, row.name]));
    }
    case "district": {
      const rows = await db
        .select({ id: districts.id, name: districts.name })
        .from(districts)
        .where(inArray(districts.id, ids));
      return new Map(rows.map((row) => [row.id, row.name]));
    }
    case "city": {
      const rows = await db
        .select({ id: cities.id, name: cities.name })
        .from(cities)
        .where(inArray(cities.id, ids));
      return new Map(rows.map((row) => [row.id, row.name]));
    }
    default: {
      const rows = await db
        .select({ id: areas.id, name: areas.name })
        .from(areas)
        .where(inArray(areas.id, ids));
      return new Map(rows.map((row) => [row.id, row.name]));
    }
  }
}

/**
 * Adds `countryName`, `provinceName`, `districtName`, `cityName` and
 * `areaName` to each row. Unresolved ids become an empty string (never the id).
 */
export async function attachGeoNames<T extends Record<string, unknown>>(
  rows: T[]
): Promise<T[]> {
  if (rows.length === 0) return rows;

  const levels = ["country", "province", "district", "city", "area"] as const;
  const maps = await Promise.all(
    GEO_NAME_FIELDS.map((field, index) => {
      const ids = Array.from(
        new Set(
          rows
            .map((row) => Number(row[field.idKey] ?? 0))
            .filter((id) => Number.isFinite(id) && id > 0)
        )
      );
      return nameMapFor(levels[index], ids);
    })
  );

  return rows.map((row) => {
    const enriched: Record<string, unknown> = { ...row };
    GEO_NAME_FIELDS.forEach((field, index) => {
      const id = Number(row[field.idKey] ?? 0);
      enriched[field.nameKey] = id > 0 ? maps[index].get(id) ?? "" : "";
    });
    return enriched as T;
  });
}
