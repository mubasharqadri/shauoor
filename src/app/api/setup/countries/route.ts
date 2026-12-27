import { NextRequest } from "next/server";
import { countries } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { importGeoRequest } from "@/lib/geo-import";

const h = createCrudHandlers({
  table: countries,
  module: "setup",
  label: "Country",
  searchFields: ["name", "isoCode"],
  defaultOrder: "asc",
});

export const GET = h.GET;

/** Creates one country, or imports a CSV of countries (name, ISO, phone code). */
export async function POST(req: NextRequest) {
  const imported = await importGeoRequest(req.clone(), "countries");
  if (imported) return imported;
  return h.POST(req);
}
