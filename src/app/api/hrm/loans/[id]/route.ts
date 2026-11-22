import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employeeLoans } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("loans", "edit");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const body = await req.json();

  const [updated] = await db
    .update(employeeLoans)
    .set({
      status: body.status || "Settled",
      ...(body.status === "Settled"
        ? { remainingAmount: "0.00" }
        : body.remainingAmount !== undefined
        ? { remainingAmount: String(body.remainingAmount) }
        : {}),
    })
    .where(eq(employeeLoans.id, Number(id)))
    .returning();

  return NextResponse.json({ row: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("loans", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  await db.delete(employeeLoans).where(eq(employeeLoans.id, Number(id)));
  return NextResponse.json({ ok: true });
}
