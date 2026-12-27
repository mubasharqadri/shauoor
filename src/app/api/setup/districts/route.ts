import { NextRequest, NextResponse } from "next/server";
import { districts } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { importDistricts } from "@/lib/geo-import";
import { toUserMessage } from "@/lib/api-errors";

const h = createCrudHandlers({
  table: districts,
  module: "setup",
  label: "District",
  searchFields: ["name"],
  beforeCreate: async (b) => ({
    ...b,
    provinceId: Number(b.provinceId),
  }),
});

export const GET = h.GET;

/** Creates one district, or imports a CSV whose parent province may be a name. */
export async function POST(req: NextRequest) {
  try {
    const cloned = req.clone();
    const imported = await importDistricts(cloned);
    if (imported) return imported;
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "District import failed.") },
      { status: 400 }
    );
  }
  return h.POST(req);
}
