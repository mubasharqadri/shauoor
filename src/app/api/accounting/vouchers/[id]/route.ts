import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  accounts,
  costCenters,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { eq, inArray } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("vouchers", "view");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);

  const [v] = await db.select().from(vouchers).where(eq(vouchers.id, numId)).limit(1);
  if (!v) return NextResponse.json({ error: "Voucher not found" }, { status: 404 });

  const lines = await db
    .select({
      id: voucherLines.id,
      lineNo: voucherLines.lineNo,
      accountId: voucherLines.accountId,
      accountCode: accounts.code,
      accountName: accounts.name,
      debit: voucherLines.debit,
      credit: voucherLines.credit,
      narration: voucherLines.narration,
      partnerType: voucherLines.partnerType,
      partnerId: voucherLines.partnerId,
      partnerName: voucherLines.partnerName,
      costCenterId: voucherLines.costCenterId,
      costCenterName: costCenters.name,
    })
    .from(voucherLines)
    .innerJoin(accounts, eq(voucherLines.accountId, accounts.id))
    .leftJoin(costCenters, eq(voucherLines.costCenterId, costCenters.id))
    .where(eq(voucherLines.voucherId, numId));

  const lineIds = lines.map((line) => line.id);
  const analLines =
    lineIds.length > 0
      ? await db
          .select({
            voucherLineId: voucherAnalyticalLines.voucherLineId,
            costCenterId: voucherAnalyticalLines.costCenterId,
            costCenterName: costCenters.name,
            percentage: voucherAnalyticalLines.percentage,
            amount: voucherAnalyticalLines.amount,
          })
          .from(voucherAnalyticalLines)
          .innerJoin(costCenters, eq(voucherAnalyticalLines.costCenterId, costCenters.id))
          .where(inArray(voucherAnalyticalLines.voucherLineId, lineIds))
      : [];

  return NextResponse.json({
    row: {
      ...v,
      lines: lines.map((l) => ({
        ...l,
        analytical: analLines.filter((a) => a.voucherLineId === l.id),
      })),
    },
  });
}

async function PATCHHandler(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  const body = await req.json();

  const authCheck=await requireAccess("vouchers",body.action==="cancel"?"cancel":"edit");if("error" in authCheck)return authCheck.error;
  const [existing] = await db.select().from(vouchers).where(eq(vouchers.id, numId)).limit(1);
  if (!existing) return NextResponse.json({ error: "Voucher not found" }, { status: 404 });
  if(existing.sourceModule&&!["accounting","import"].includes(existing.sourceModule))return NextResponse.json({error:"Edit or cancel this voucher through its originating document."},{status:409});

  if (body.action === "cancel") {
    const auth = await requireAccess("vouchers", "cancel");
    if ("error" in auth) return auth.error;

    const [updated] = await db
      .update(vouchers)
      .set({ status: "cancelled" })
      .where(eq(vouchers.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "vouchers",
      action: "cancel",
      recordId: String(numId),
      summary: `Cancelled voucher ${existing.voucherNo}`,
      changes: diffRows(
        existing as unknown as Record<string, unknown>,
        updated as unknown as Record<string, unknown>
      ),
    });
    return NextResponse.json({ row: updated });
  }

  const auth = await requireAccess("vouchers", "edit");
  if ("error" in auth) return auth.error;

  const [updated] = await db
    .update(vouchers)
    .set({
      voucherDate: body.voucherDate ?? existing.voucherDate,
      narration: body.narration ?? existing.narration,
    })
    .where(eq(vouchers.id, numId))
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "vouchers",
    action: "update",
    recordId: String(numId),
    summary: `Updated voucher ${existing.voucherNo} date/narration`,
    changes: diffRows(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>
    ),
  });

  return NextResponse.json({ row: updated });
}

async function DELETEHandler(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("vouchers", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const numId = Number(id);
  const [existing]=await db.select().from(vouchers).where(eq(vouchers.id,numId)).limit(1);
  if(!existing)return NextResponse.json({error:"Voucher not found"},{status:404});
  if(existing.status==="posted"||(existing.sourceModule&&!["accounting","import"].includes(existing.sourceModule)))return NextResponse.json({error:"Posted or source-linked vouchers cannot be deleted. Use the corresponding cancellation workflow."},{status:409});
  await db.delete(vouchers).where(eq(vouchers.id, numId));
  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "vouchers",
    action: "delete",
    recordId: id,
    summary: `Deleted voucher #${id}`,
  });
  return NextResponse.json({ ok: true });
}

export const PATCH=financialRoute(PATCHHandler);

export const DELETE=financialRoute(DELETEHandler);
