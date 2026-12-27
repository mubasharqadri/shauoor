import { NextRequest } from "next/server";
import { provinces } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { attachParentName, importGeoRequest } from "@/lib/geo-import";

const h = createCrudHandlers({
  table: provinces,
  module: "setup",
  label: "Province",
  searchFields: ["name"],
  // The list shows the country name next to the province, not “Country #1”.
  enrichRows: (rows) => attachParentName("provinces", rows),
  beforeCreate: async (b) => ({
    ...b,
    countryId: Number(b.countryId),
  }),
  beforeUpdate: async (_id, b) => ({
    ...b,
    countryId: b.countryId ? Number(b.countryId) : undefined,
  }),
});

export const GET = h.GET;

/**
 * Creates one province, or imports a CSV whose parent country may be given by
 * id, name or ISO code (`Punjab, Pakistan`).
 */
export async function POST(req: NextRequest) {
  const imported = await importGeoRequest(req.clone(), "provinces");
  if (imported) return imported;
  return h.POST(req);
}
