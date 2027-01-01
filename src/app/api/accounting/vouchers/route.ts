import { normalizeImportRef,importFingerprint,priorImport,saveImport } from "@/lib/import-reference";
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
    console.error("GET vouchers error:");
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch vouchers.") },
      { status: 500 }
    );
  }
}

async function POSTHandler(req: NextRequest) {
  const body = await req.json();

  // --------------------------------------------------------------------- //
  // CSV voucher import — one row per voucher **line**.
  //  · rows sharing a voucher no. become one voucher;
  //  · blank numbers are grouped by date + type + narration and auto-numbered;
  //  · accounts resolve by code or id, cost centers by name or id, partners by
  //    type + name;
  //  · every voucher goes through createVoucher, so the balance check applies.
  // --------------------------------------------------------------------- //
  if (Array.isArray(body.importRows)) {
    const auth = await requireAccess("vouchers", "import");
    if ("error" in auth) return auth.error;

    try {
      const createAuth=await requireAccess("vouchers","create");if("error" in createAuth)return createAuth.error;
      const importRows = body.importRows as Array<Record<string, unknown>>;
      if(importRows.length>2500)throw new Error("Maximum 2,500 voucher lines per upload.");
      if (importRows.length === 0) {
        return NextResponse.json({ error: "No rows found in the uploaded file." }, { status: 400 });
      }

      const [allAccs, allCostCenters] = await Promise.all([
        db.select().from(accounts),
        db.select({ id: costCenters.id, name: costCenters.name, code: costCenters.code }).from(costCenters),
      ]);

      const accByCode = new Map(allAccs.map((a) => [a.code.trim().toUpperCase(), a.id]));
      const accById = new Map(allAccs.map((a) => [a.id, a.id]));
      const ccByName = new Map(
        allCostCenters.map((cc) => [cc.name.trim().toLowerCase(), cc.id])
      );
      const ccByCode = new Map(
        allCostCenters.map((cc) => [(cc.code ?? "").trim().toLowerCase(), cc.id])
      );
      const ccById = new Map(allCostCenters.map((cc) => [cc.id, cc.id]));

      const resolveAccount = (row: Record<string, unknown>): number => {
        const byId = Number(row.accountId);
        if (Number.isInteger(byId) && accById.has(byId)) return byId;
        const code = String(row.accountCode ?? "").trim().toUpperCase();
        const byCode = accByCode.get(code);
        if (byCode) return byCode;
        throw new Error(
          code
            ? `Row with account code "${code}" — no such account in the chart of accounts.`
            : "Every line needs an account code (or account id)."
        );
      };

      const resolveCostCenter = (row: Record<string, unknown>): number | null => {
        const raw = row.costCenterId ?? row.costCenter ?? row.costCenterName;
        const value = String(raw ?? "").trim();
        if (!value) return null;
        const asNumber = Number(value);
        if (Number.isInteger(asNumber) && ccById.has(asNumber)) return asNumber;
        return (
          ccByName.get(value.toLowerCase()) ??
          ccByCode.get(value.toLowerCase()) ??
          null
        );
      };

      const groups = new Map<string, Array<Record<string, unknown>>>();
      importRows.forEach((row) => {
        const explicit = String(row.voucherNo ?? "").trim();
        const key = normalizeImportRef(row.externalRef || explicit);
        const list = groups.get(key) ?? [];
        list.push(row);
        groups.set(key, list);
      });

      const createdList: Array<{ id: number; voucherNo: string; voucherType: string }> = [];
      const skipped: Array<{ voucherNo: string; reason: string }> = [];
      let duplicates=0;

      for (const [externalRef, rows] of groups.entries()) {
        const first = rows[0];
        const explicitNo = String(first.voucherNo ?? "").trim();
        const voucherType = String(first.voucherType || "JV").trim().toUpperCase();

        try {
          for(const f of ["voucherNo","voucherDate","voucherType","narration"])if(rows.some(r=>String(r[f]??"")!==String(first[f]??"")))throw new Error("Conflicting "+f+" within one voucher.");
          const fingerprint=importFingerprint(rows);
          const previous=await priorImport("voucher",externalRef,fingerprint);
          if(previous){duplicates++;skipped.push({voucherNo:previous.localNo,reason:"Already imported"});continue;}
          const vLines = rows.map((row) => ({
            accountId: resolveAccount(row),
            debit: Number(row.debit ?? 0),
            credit: Number(row.credit ?? 0),
            narration: String(
              row.lineNarration || row.lineNarrationText || row.narration || first.narration || ""
            ),
            costCenterId: resolveCostCenter(row),
            partnerType: String(row.partnerType ?? "").trim() || undefined,
            partnerName: String(row.partnerName ?? "").trim() || undefined,
          }));

          const voucher = await createVoucher({
            voucherNo: explicitNo || undefined,
            voucherType,
            voucherDate: String(first.voucherDate || new Date().toISOString().slice(0, 10)),
            narration: String(first.narration || "Imported voucher"),
            sourceModule: "import",
            createdBy: auth.user.fullName,
            lines: vLines,
          });

          await saveImport("voucher",externalRef,fingerprint,voucher.id,voucher.voucherNo);
          createdList.push({
            id: voucher.id,
            voucherNo: voucher.voucherNo,
            voucherType: voucher.voucherType,
          });
        } catch (err) {
          skipped.push({
            voucherNo: explicitNo || `${voucherType} (${String(first.voucherDate ?? "")})`,
            reason: toUserMessage(err,"Invalid voucher"),
          });
        }
      }

      if (createdList.length === 0 && !duplicates) {
        return NextResponse.json(
          {
            error:
              skipped.length > 0
                ? `No voucher could be imported. ${skipped[0].voucherNo}: ${skipped[0].reason}`
                : "No voucher could be imported.",
            skipped,
          },
          { status: 400 }
        );
      }

      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: "vouchers",
        action: "import",
        recordId: `bulk:${createdList.length}`,
        summary: `Imported ${createdList.length} balanced voucher(s)${
          skipped.length ? `, ${skipped.length} rejected` : ""
        }`,
      });

      return NextResponse.json({ rows: createdList, skipped, duplicates }, { status: 201 });
    } catch (err) {
      return NextResponse.json({ error: toUserMessage(err,"Voucher could not be posted.") }, { status: 400 });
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
    return NextResponse.json({ error: toUserMessage(err,"Voucher could not be posted.") }, { status: 400 });
  }
}

export const POST=financialRoute(POSTHandler);
