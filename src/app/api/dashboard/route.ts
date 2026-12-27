import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requireAccess } from "@/lib/access";
import {
  donors,
  donees,
  employees,
  campaigns,
  leads,
  vouchers,
  donationReceipts,
  disbursementBatches,
  costCenters,
} from "@/db/schema";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";
import { todayIso } from "@/lib/list-query";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Returns the last `count` month keys in `YYYY-MM` form, oldest first. */
function recentMonthKeys(count: number): Array<{ key: string; label: string }> {
  const today = todayIso();
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const months: Array<{ key: string; label: string }> = [];

  for (let offset = count - 1; offset >= 0; offset--) {
    const date = new Date(year, month - 1 - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    months.push({
      key,
      label: `${MONTH_NAMES[date.getMonth()]} ${String(date.getFullYear()).slice(2)}`,
    });
  }
  return months;
}

export async function GET() {
  await ensureSeeded();
  const auth = await requireAccess("dashboard", "view");
  if ("error" in auth) return auth.error;

  try {
    const months = recentMonthKeys(6);

    const [
      donorCount,
      doneeCount,
      employeeCount,
      campaignCount,
      openLeadCount,
      voucherCount,
      collectedRow,
      disbursedRow,
      monthlyReceipts,
      monthlyDisbursements,
      fundRows,
      topDonorRows,
      recentReceipts,
      recentDisbursements,
    ] = await Promise.all([
      db.select({ value: sql<string>`count(*)` }).from(donors),
      db.select({ value: sql<string>`count(*)` }).from(donees),
      db.select({ value: sql<string>`count(*)` }).from(employees),
      db
        .select({ value: sql<string>`count(*)` })
        .from(campaigns)
        .where(eq(campaigns.status, "Active")),
      db
        .select({ value: sql<string>`count(*)` })
        .from(leads)
        .where(sql`${leads.stage} not in ('Converted', 'Lost')`),
      db
        .select({ value: sql<string>`count(*)` })
        .from(vouchers)
        .where(ne(vouchers.status, "cancelled")),
      db
        .select({ value: sql<string>`coalesce(sum(${donationReceipts.totalAmount}), 0)` })
        .from(donationReceipts)
        .where(ne(donationReceipts.status, "cancelled")),
      db
        .select({ value: sql<string>`coalesce(sum(${disbursementBatches.totalAmount}), 0)` })
        .from(disbursementBatches)
        .where(eq(disbursementBatches.status, "paid")),
      db
        .select({
          monthKey: sql<string>`left(${donationReceipts.receiptDate}, 7)`,
          total: sql<string>`coalesce(sum(${donationReceipts.totalAmount}), 0)`,
        })
        .from(donationReceipts)
        .where(
          and(
            ne(donationReceipts.status, "cancelled"),
            sql`left(${donationReceipts.receiptDate}, 7) >= ${months[0].key}`
          )
        )
        .groupBy(sql`left(${donationReceipts.receiptDate}, 7)`),
      db
        .select({
          monthKey: sql<string>`left(${disbursementBatches.batchDate}, 7)`,
          total: sql<string>`coalesce(sum(${disbursementBatches.totalAmount}), 0)`,
        })
        .from(disbursementBatches)
        .where(
          and(
            eq(disbursementBatches.status, "paid"),
            sql`left(${disbursementBatches.batchDate}, 7) >= ${months[0].key}`
          )
        )
        .groupBy(sql`left(${disbursementBatches.batchDate}, 7)`),
      db
        .select({
          name: sql<string>`coalesce(${costCenters.name}, 'General Fund')`,
          total: sql<string>`coalesce(sum(${donationReceipts.totalAmount}), 0)`,
        })
        .from(donationReceipts)
        .leftJoin(costCenters, eq(donationReceipts.costCenterId, costCenters.id))
        .where(ne(donationReceipts.status, "cancelled"))
        .groupBy(sql`coalesce(${costCenters.name}, 'General Fund')`)
        .orderBy(desc(sql`coalesce(sum(${donationReceipts.totalAmount}), 0)`)),
      db
        .select({
          id: donationReceipts.donorId,
          name: sql<string>`coalesce(max(${donors.name}), 'Unknown Donor')`,
          total: sql<string>`coalesce(sum(${donationReceipts.totalAmount}), 0)`,
          count: sql<string>`count(*)`,
        })
        .from(donationReceipts)
        .leftJoin(donors, eq(donationReceipts.donorId, donors.id))
        .where(ne(donationReceipts.status, "cancelled"))
        .groupBy(donationReceipts.donorId)
        .orderBy(desc(sql`coalesce(sum(${donationReceipts.totalAmount}), 0)`))
        .limit(5),
      db
        .select({
          id: donationReceipts.id,
          receiptNo: donationReceipts.receiptNo,
          receiptDate: donationReceipts.receiptDate,
          donorId: donationReceipts.donorId,
          donorName: donors.name,
          costCenterId: donationReceipts.costCenterId,
          voucherNo: donationReceipts.voucherNo,
          totalAmount: donationReceipts.totalAmount,
          status: donationReceipts.status,
        })
        .from(donationReceipts)
        .leftJoin(donors, eq(donationReceipts.donorId, donors.id))
        .where(ne(donationReceipts.status, "cancelled"))
        .orderBy(desc(donationReceipts.id))
        .limit(6),
      db
        .select()
        .from(disbursementBatches)
        .orderBy(desc(disbursementBatches.id))
        .limit(6),
    ]);

    const monthlyReceiptsMap = new Map(
      monthlyReceipts.map((row) => [row.monthKey, num(row.total)])
    );
    const monthlyDisbursementsMap = new Map(
      monthlyDisbursements.map((row) => [row.monthKey, num(row.total)])
    );

    const monthlySeries = months.map((month) => ({
      monthKey: month.key,
      label: month.label,
      collected: monthlyReceiptsMap.get(month.key) ?? 0,
      disbursed: monthlyDisbursementsMap.get(month.key) ?? 0,
    }));

    const totalCollected = num(collectedRow[0]?.value);
    const fundBreakdown = fundRows.map((row) => {
      const amount = num(row.total);
      return {
        name: row.name,
        amount,
        percentage:
          totalCollected > 0 ? Math.round((amount / totalCollected) * 100) : 0,
      };
    });

    return NextResponse.json({
      stats: {
        totalCollected,
        totalDisbursed: num(disbursedRow[0]?.value),
        donorsCount: num(donorCount[0]?.value),
        doneesCount: num(doneeCount[0]?.value),
        employeesCount: num(employeeCount[0]?.value),
        activeCampaigns: num(campaignCount[0]?.value),
        openLeads: num(openLeadCount[0]?.value),
        voucherCount: num(voucherCount[0]?.value),
      },
      monthlySeries,
      fundBreakdown,
      recentReceipts,
      recentDisbursements,
      topDonors: topDonorRows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        total: num(row.total),
        count: num(row.count),
      })),
    });
  } catch (err) {
    console.error("GET dashboard error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to load dashboard metrics.") },
      { status: 500 }
    );
  }
}
