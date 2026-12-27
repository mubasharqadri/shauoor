import { NextRequest } from "next/server";
import { cities } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { attachParentName, importGeoRequest } from "@/lib/geo-import";

const h = createCrudHandlers({
  table: cities,
  module: "setup",
  label: "City",
  searchFields: ["name"],
  enrichRows: (rows) => attachParentName("cities", rows),
  beforeCreate: async (b) => ({
    ...b,
    districtId: Number(b.districtId),
  }),
});

export const GET = h.GET;

/** Creates one city, or imports a CSV whose parent district may be a name. */
export async function POST(req: NextRequest) {
  const imported = await importGeoRequest(req.clone(), "cities");
  if (imported) return imported;
  return h.POST(req);
}
