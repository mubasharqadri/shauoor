import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import {
  countries,
  provinces,
  districts,
  cities,
  areas,
  costCenters,
} from "@/db/schema";
import { asc } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const [c, p, d, ct, a, cc] = await Promise.all([
    db.select().from(countries).orderBy(asc(countries.name)),
    db.select().from(provinces).orderBy(asc(provinces.name)),
    db.select().from(districts).orderBy(asc(districts.name)),
    db.select().from(cities).orderBy(asc(cities.name)),
    db.select().from(areas).orderBy(asc(areas.name)),
    db.select().from(costCenters).orderBy(asc(costCenters.code)),
  ]);
  return NextResponse.json({
    countries: c,
    provinces: p,
    districts: d,
    cities: ct,
    areas: a,
    costCenters: cc,
  });
}
