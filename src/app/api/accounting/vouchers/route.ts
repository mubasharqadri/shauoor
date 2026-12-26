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
import { asc, count, eq, inArray } from "drizzle-orm";
import {
  buildListResult,
  combine,
  containsSearch,
  exactFilter,
  orderByColumn,
  pageWindow,
  parseListParams,
} from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("vouchers", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["id", "voucherNo", "voucherDate", "voucherType", "totalDebit", "status"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status", "voucherType"],
    });

    const where = combine([
      containsSearch(params.q, [
        vouchers.voucherNo,
        vouchers.voucherType,
        vouchers.narration,
        vouchers.status,
        vouchers.createdBy,
      ]),
      params.filters.status
        ? exactFilter(vouchers.status, params.filters.status)
        : undefined,
      params.filters.voucherType
        ? exactFilter(vouchers.voucherType, params.filters.voucherType)
        : undefined,
    ]);

    const sortColumn =
      params.sortKey === "voucherNo"
        ? vouchers.voucherNo
        : params.sortKey === "voucherDate"
          ? vouchers.voucherDate
          : params.sortKey === "voucherType"
            ? vouchers.voucherType
            : params.sortKey === "totalDebit"
              ? vouchers.totalDebit
              : params.sortKey === "status"
                ? vouchers.status
                : vouchers.id;

    const { limit, offset } = pageWindow(params);

    const [pageRows, totalRows] = await Promise.all([
      db
        .select()
        .from(vouchers)
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db.select({ value: count() }).from(vouchers).where(where),
    ]);

    const voucherIds = pageRows.map((row) => row.id);

    const lines =
      voucherIds.length > 0
        ? await db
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
            .leftJoin(costCenters, eq(voucherLines.costCenterId, costCenters.id))
            .where(inArray(voucherLines.voucherId, voucherIds))
            .orderBy(asc(voucherLines.voucherId), asc(voucherLines.lineNo), asc(voucherLines.id))
        : [];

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

    const analByLine = new Map<number, typeof analLines>();
    for (const analytic of analLines) {
      const list = analByLine.get(analytic.voucherLineId) ?? [];
      list.push(analytic);
      analByLine.set(analytic.voucherLineId, list);
    }

    const linesByVoucher = new Map<number, Array<Record<string, unknown>>>();
    for (const line of lines) {
      const list = linesByVoucher.get(line.voucherId) ?? [];
      list.push({ ...line, analytical: analByLine.get(line.id) ?? [] });
      linesByVoucher.set(line.voucherId, list);
    }

    const enriched = pageRows.map((voucher) => ({
      ...voucher,
      lines: linesByVoucher.get(voucher.id) ?? [],
    }));

    return NextResponse.json(
      buildListResult(enriched, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET vouchers error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch vouchers.") },
      { status: 500 }
    );
  }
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
