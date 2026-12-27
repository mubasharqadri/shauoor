import { NextRequest } from "next/server";
import { districts } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { attachParentName, importGeoRequest } from "@/lib/geo-import";

const h = createCrudHandlers({
  table: districts,
  module: "setup",
  label: "District",
  searchFields: ["name"],
  enrichRows: (rows) => attachParentName("districts", rows),
  beforeCreate: async (b) => ({
    ...b,
    provinceId: Number(b.provinceId),
  }),
});

export const GET = h.GET;

/** Creates one district, or imports a CSV whose parent province may be a name. */
export async function POST(req: NextRequest) {
  const imported = await importGeoRequest(req.clone(), "districts");
  if (imported) return imported;
  return h.POST(req);
}
