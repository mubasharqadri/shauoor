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
import { createVoucher } from "@/lib/posting";
import { logAudit } from "@/lib/audit";
import { desc, eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("vouchers", "view");
  if ("error" in auth) return auth.error;

  const q = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();

  const allVouchers = await db.select().from(vouchers).orderBy(desc(vouchers.id));
  const lines = await db
    .select({
      id: voucherLines.id,
      voucherId: voucherLines.voucherId,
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
    .leftJoin(costCenters, eq(voucherLines.costCenterId, costCenters.id));

  const analLines = await db
    .select({
      voucherLineId: voucherAnalyticalLines.voucherLineId,
      costCenterId: voucherAnalyticalLines.costCenterId,
      costCenterName: costCenters.name,
      percentage: voucherAnalyticalLines.percentage,
      amount: voucherAnalyticalLines.amount,
    })
    .from(voucherAnalyticalLines)
    .innerJoin(costCenters, eq(voucherAnalyticalLines.costCenterId, costCenters.id));

  const analByLine = new Map<number, typeof analLines>();
  for (const a of analLines) {
    const arr = analByLine.get(a.voucherLineId) || [];
    arr.push(a);
    analByLine.set(a.voucherLineId, arr);
  }

  let enriched = allVouchers.map((v) => ({
    ...v,
    lines: lines
      .filter((l) => l.voucherId === v.id)
      .map((l) => ({
        ...l,
        analytical: analByLine.get(l.id) || [],
      })),
  }));

  if (q) {
    enriched = enriched.filter(
      (v) =>
        v.voucherNo.toLowerCase().includes(q) ||
        v.voucherType.toLowerCase().includes(q) ||
        (v.narration || "").toLowerCase().includes(q) ||
        v.status.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ rows: enriched });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  // CSV Bulk Voucher Import (grouped by voucherNo)
  if (Array.isArray(body.importRows)) {
    const auth = await requireAccess("vouchers", "import");
    if ("error" in auth) return auth.error;

    try {
      const allAccs = await db.select().from(accounts);
      const accByCode = new Map(allAccs.map((a) => [a.code, a.id]));
      const groups = new Map<string, Array<Record<string, unknown>>>();

      for (const r of body.importRows) {
        const key = String(r.voucherNo || `IMP-${Date.now()}`);
        const arr = groups.get(key) || [];
        arr.push(r);
        groups.set(key, arr);
      }

      const createdList = [];
      for (const [vNo, rows] of groups.entries()) {
        const first = rows[0];
        const vLines = rows.map((r) => {
          const accId =
            Number(r.accountId) || accByCode.get(String(r.accountCode || "")) || 0;
          if (!accId) throw new Error(`Unknown account code: ${r.accountCode}`);
          return {
            accountId: accId,
            debit: Number(r.debit || 0),
            credit: Number(r.credit || 0),
            narration: String(r.narration || first.narration || ""),
            costCenterId: r.costCenterId ? Number(r.costCenterId) : null,
          };
        });
        const v = await createVoucher({
          voucherNo: vNo,
          voucherType: String(first.voucherType || "JV"),
          voucherDate: String(first.voucherDate || new Date().toISOString().slice(0, 10)),
          narration: String(first.narration || "Imported voucher"),
          createdBy: auth.user.fullName,
          lines: vLines,
        });
        createdList.push(v);
      }
      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: "vouchers",
        action: "import",
        recordId: `bulk:${createdList.length}`,
        summary: `Imported ${createdList.length} balanced voucher(s)`,
      });
      return NextResponse.json({ rows: createdList }, { status: 201 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Voucher import failed";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  const auth = await requireAccess("vouchers", "create");
  if ("error" in auth) return auth.error;

  try {
    const v = await createVoucher({
      voucherType: body.voucherType || "JV",
      voucherDate: body.voucherDate || new Date().toISOString().slice(0, 10),
      narration: body.narration || "",
      sourceModule: "accounting",
      createdBy: auth.user.fullName,
      lines: body.lines || [],
    });

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "vouchers",
      action: "create",
      recordId: String(v.id),
      summary: `Posted ${v.voucherType} ${v.voucherNo} (PKR ${v.totalDebit})`,
    });

    return NextResponse.json({ row: v }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to post voucher";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
