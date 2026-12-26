import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  accounts,
  vouchers,
  voucherLines,
  donors,
  donees,
  vendors,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import {
  buildListResult,
  combine,
  containsSearch,
  parseListParams,
} from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

/** Ledger transactions shown per partner when a row is expanded. */
const TXNS_PER_PARTNER = 50;

type PartnerClass = "donors" | "donees" | "vendors";
type PartnerType = "donor" | "donee" | "vendor";

interface PartnerSource {
  // oxlint-disable-next-line no-explicit-any
  table: any;
  partnerType: PartnerType;
  searchColumns: SQL[] | unknown[];
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("partners", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const requestedClass = url.searchParams.get("type") || "donors";
    const cls: PartnerClass =
      requestedClass === "donees" || requestedClass === "vendors"
        ? requestedClass
        : "donors";

    const params = parseListParams(url, {
      defaultPageSize: 50,
      allowedSorts: ["name", "balance", "totalDebit"],
      defaultSort: "balance",
      defaultDir: "desc",
    });

    // 1. Chart of accounts (small, bounded table).
    const allAccounts = await db
      .select({
        id: accounts.id,
        code: accounts.code,
        name: accounts.name,
        type: accounts.type,
        partnerClass: accounts.partnerClass,
        openingBalance: accounts.openingBalance,
      })
      .from(accounts);

    // 2. Totals per GL account — aggregated in PostgreSQL, never in JS.
    const accountTotals = await db
      .select({
        accountId: voucherLines.accountId,
        debit: sql<string>`coalesce(sum(${voucherLines.debit}), 0)`,
        credit: sql<string>`coalesce(sum(${voucherLines.credit}), 0)`,
      })
      .from(voucherLines)
      .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
      .where(ne(vouchers.status, "cancelled"))
      .groupBy(voucherLines.accountId);

    const accountTotalsMap = new Map(
      accountTotals.map((row) => [row.accountId, row])
    );

    const sources: Record<PartnerClass, PartnerSource> = {
      donors: {
        table: donors,
        partnerType: "donor",
        searchColumns: [donors.name, donors.membershipNo, donors.cnic, donors.mobile],
      },
      donees: {
        table: donees,
        partnerType: "donee",
        searchColumns: [donees.name, donees.membershipNo, donees.category],
      },
      vendors: {
        table: vendors,
        partnerType: "vendor",
        searchColumns: [vendors.name, vendors.vendorType, vendors.ntn],
      },
    };

    const buildSection = async (key: PartnerClass) => {
      const source = sources[key];
      const table = source.table;
      const controlAcc = allAccounts.find(
        (account) => account.partnerClass === source.partnerType
      );
      const controlAccId = controlAcc?.id ?? null;
      const isDebitControl = controlAcc?.type === "Asset";

      // Control-account balance = opening balance + signed movements.
      let controlBalance = num(controlAcc?.openingBalance);
      if (controlAccId) {
        const totals = accountTotalsMap.get(controlAccId);
        if (totals) {
          controlBalance += isDebitControl
            ? num(totals.debit) - num(totals.credit)
            : num(totals.credit) - num(totals.debit);
        }
      }

      // Sum of every partner's control-account movement (all partners, not
      // just the page being displayed) so reconciliation stays exact.
      const controlMovementRows = controlAccId
        ? await db
            .select({
              total: sql<string>`coalesce(sum(case when ${isDebitControl} then ${voucherLines.debit} - ${voucherLines.credit} else ${voucherLines.credit} - ${voucherLines.debit} end), 0)`,
            })
            .from(voucherLines)
            .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
            .where(
              and(
                eq(voucherLines.accountId, controlAccId),
                eq(voucherLines.partnerType, source.partnerType),
                ne(vouchers.status, "cancelled")
              )
            )
        : [{ total: "0" }];

      const openingRows =
        key === "vendors"
          ? await db
              .select({ total: sql<string>`coalesce(sum(${vendors.openingBalance}), 0)` })
              .from(vendors)
          : [{ total: "0" }];

      const openingTotal = num(openingRows[0]?.total);

      const subledgerTotal =
        openingTotal + num(controlMovementRows[0]?.total);

      // 3. Page of partners with their SQL-aggregated ledger totals.
      const searchCondition = containsSearch(
        params.q,
        source.searchColumns as never[]
      );

      const debitExpr = sql<string>`coalesce(sum(case when ${vouchers.status} is distinct from 'cancelled' then ${voucherLines.debit} else 0 end), 0)`;
      const creditExpr = sql<string>`coalesce(sum(case when ${vouchers.status} is distinct from 'cancelled' then ${voucherLines.credit} else 0 end), 0)`;
      const controlNetExpr = controlAccId
        ? sql<string>`coalesce(sum(case when ${vouchers.status} is distinct from 'cancelled' and ${voucherLines.accountId} = ${controlAccId} and ${isDebitControl} then ${voucherLines.debit} - ${voucherLines.credit} when ${vouchers.status} is distinct from 'cancelled' and ${voucherLines.accountId} = ${controlAccId} then ${voucherLines.credit} - ${voucherLines.debit} else 0 end), 0)`
        : sql<string>`'0'`;

      const balanceExpr =
        key === "vendors"
          ? sql`${vendors.openingBalance} + (${controlNetExpr})`
          : sql`(${controlNetExpr})`;

      const where = combine([searchCondition as SQL | undefined]);

      const rowsQuery = db
        .select({
          id: table.id,
          name: table.name,
          membershipNo: table.membershipNo ?? sql<string>`''`,
          subtitle:
            key === "donors"
              ? sql<string>`coalesce(${donors.membershipNo}, '') || case when ${donors.donorType} is null or ${donors.donorType} = '' then '' else ' · ' || ${donors.donorType} end`
              : key === "donees"
                ? sql<string>`coalesce(${donees.category}, '') || case when ${donees.membershipNo} is null or ${donees.membershipNo} = '' then '' else ' · ' || ${donees.membershipNo} end`
                : sql<string>`coalesce(${vendors.vendorType}, '')`,
          totalDebit: debitExpr,
          totalCredit: creditExpr,
          balance: balanceExpr,
        })
        .from(table)
        .leftJoin(
          voucherLines,
          and(
            eq(voucherLines.partnerType, source.partnerType),
            eq(voucherLines.partnerId, table.id)
          )
        )
        .leftJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
        .where(where)
        .groupBy(table.id)
        .orderBy(
          params.sortKey === "name"
            ? asc(table.name)
            : params.sortKey === "totalDebit"
              ? desc(sql`coalesce(sum(${voucherLines.debit}), 0)`)
              : desc(sql`abs(${balanceExpr})`)
        )
        .limit(params.pageSize)
        .offset(params.offset);

      const countQuery = db
        .select({ value: sql<string>`count(*)` })
        .from(table)
        .where(where);

      const [rows, countRows] = await Promise.all([rowsQuery, countQuery]);
      const total = num(countRows[0]?.value);

      // 4. Transactions for the partners on this page only.
      const partnerIds = rows.map((row) => Number(row.id));
      const txnsByPartner = new Map<number, Array<Record<string, unknown>>>();

      if (partnerIds.length > 0) {
        const txns = await db
          .select({
            partnerId: voucherLines.partnerId,
            voucherNo: vouchers.voucherNo,
            voucherDate: vouchers.voucherDate,
            narration: voucherLines.narration,
            debit: voucherLines.debit,
            credit: voucherLines.credit,
          })
          .from(voucherLines)
          .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
          .where(
            and(
              eq(voucherLines.partnerType, source.partnerType),
              inArray(voucherLines.partnerId, partnerIds),
              ne(vouchers.status, "cancelled")
            )
          )
          .orderBy(desc(vouchers.voucherDate), desc(vouchers.id))
          .limit(partnerIds.length * TXNS_PER_PARTNER);

        for (const txn of txns) {
          const id = Number(txn.partnerId);
          const list = txnsByPartner.get(id) ?? [];
          if (list.length < TXNS_PER_PARTNER) {
            list.push({
              voucherNo: txn.voucherNo,
              voucherDate: txn.voucherDate,
              narration: txn.narration,
              debit: txn.debit,
              credit: txn.credit,
            });
            txnsByPartner.set(id, list);
          }
        }
      }

      const partners = rows.map((row) => {
        const id = Number(row.id);
        return {
          id,
          name: String(row.name ?? ""),
          subtitle: String(row.subtitle ?? ""),
          totalDebit: num(row.totalDebit),
          totalCredit: num(row.totalCredit),
          balance: num(row.balance),
          transactions: txnsByPartner.get(id) ?? [],
        };
      });

      return {
        summary: {
          controlAccount: controlAcc
            ? `${controlAcc.code} — ${controlAcc.name}`
            : "Not Configured",
          controlBalance,
          subledgerTotal,
          difference: controlBalance - subledgerTotal,
          reconciled: Math.abs(controlBalance - subledgerTotal) < 0.05,
        },
        partners,
        total,
      };
    };

    // Only the requested partner class is computed, so switching tabs stays fast
    // even with tens of thousands of partners.
    const section = await buildSection(cls);

    // Flattened payload: reconciliation summary + paging metadata + the page rows.
    return NextResponse.json({
      ...section.summary,
      ...buildListResult(section.partners, section.total, params),
    });
  } catch (err) {
    console.error("GET partners error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to build the partner subledger.") },
      { status: 500 }
    );
  }
}
