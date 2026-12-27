import { NextRequest, NextResponse } from "next/server";
import { provinces } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { importProvinces } from "@/lib/geo-import";
import { toUserMessage } from "@/lib/api-errors";

const h = createCrudHandlers({
  table: provinces,
  module: "setup",
  label: "Province",
  searchFields: ["name"],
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
 * Creates one province, or imports a CSV where the parent country may be given
 * by id, name or ISO code (`Punjab, Pakistan`).
 */
export async function POST(req: NextRequest) {
  try {
    const cloned = req.clone();
    const imported = await importProvinces(cloned);
    if (imported) return imported;
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Province import failed.") },
      { status: 400 }
    );
  }
  return h.POST(req);
}
