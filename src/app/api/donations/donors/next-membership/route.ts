import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { donors } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/access";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const check = new URL(req.url).searchParams.get("check");
  if (check) {
    const existing = await db
      .select({ id: donors.id })
      .from(donors)
      .where(eq(donors.membershipNo, check));
    return NextResponse.json({ exists: existing.length > 0 });
  }

  const all = await db
    .select({ membershipNo: donors.membershipNo })
    .from(donors)
    .orderBy(desc(donors.id));

  let maxNum = 0;
  for (const r of all) {
    const m = String(r.membershipNo || "").match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const suggested = `DNR-${String(maxNum + 1).padStart(4, "0")}`;
  return NextResponse.json({ suggested });
}
