import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { taxSlabs } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { asc, eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("salaries", "view");
  if ("error" in auth) return auth.error;
  const rows = await db.select().from(taxSlabs).orderBy(asc(taxSlabs.minIncome));
  return NextResponse.json({ rows });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAccess("salaries", "edit");
  if ("error" in auth) return auth.error;
  const body = await req.json();
  const [updated] = await db
    .update(taxSlabs)
    .set({
      minIncome: String(body.minIncome),
      maxIncome: String(body.maxIncome),
      fixedTax: String(body.fixedTax),
      ratePercent: String(body.ratePercent),
    })
    .where(eq(taxSlabs.id, Number(body.id)))
    .returning();
  return NextResponse.json({ row: updated });
}
