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
import { desc, eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const auth = await requireAccess("dashboard", "view");
  if ("error" in auth) return auth.error;

  const [
    allDonors,
    allDonees,
    allEmps,
    allCampaigns,
    allLeads,
    allVouchers,
    allReceipts,
    allBatches,
    allCC,
  ] = await Promise.all([
    db.select().from(donors),
    db.select().from(donees),
    db.select().from(employees),
    db.select().from(campaigns),
    db.select().from(leads),
    db.select().from(vouchers),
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
      .orderBy(desc(donationReceipts.id)),
    db.select().from(disbursementBatches).orderBy(desc(disbursementBatches.id)),
    db.select().from(costCenters),
  ]);

  const activeReceipts = allReceipts.filter((r) => r.status !== "cancelled");
  const totalCollected = activeReceipts.reduce(
    (s, r) => s + Number(r.totalAmount || 0),
    0
  );
  const totalDisbursed = allBatches
    .filter((b) => b.status === "paid")
    .reduce((s, b) => s + Number(b.totalAmount || 0), 0);

  // Monthly collection chart (last 6 months)
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  const monthlySeries: Array<{ monthKey: string; label: string; collected: number; disbursed: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
    const collected = activeReceipts
      .filter((r) => r.receiptDate.startsWith(key))
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const disbursed = allBatches
      .filter((b) => b.status === "paid" && b.batchDate.startsWith(key))
      .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    monthlySeries.push({ monthKey: key, label, collected, disbursed });
  }

  // Fund breakdown
  const ccMap = new Map(allCC.map((c) => [c.id, c.name]));
  const fundTotals = new Map<string, number>();
  for (const r of activeReceipts) {
    const name = r.costCenterId ? ccMap.get(r.costCenterId) || "General Fund" : "General Fund";
    fundTotals.set(name, (fundTotals.get(name) || 0) + Number(r.totalAmount || 0));
  }
  const fundBreakdown = Array.from(fundTotals.entries()).map(([name, amount]) => ({
    name,
    amount,
    percentage: totalCollected > 0 ? Math.round((amount / totalCollected) * 100) : 0,
  }));

  // Top 5 donors
  const donorTotals = new Map<number, { id: number; name: string; total: number; count: number }>();
  for (const r of activeReceipts) {
    const cur = donorTotals.get(r.donorId) || {
      id: r.donorId,
      name: r.donorName || "Unknown Donor",
      total: 0,
      count: 0,
    };
    cur.total += Number(r.totalAmount || 0);
    cur.count += 1;
    donorTotals.set(r.donorId, cur);
  }
  const topDonors = Array.from(donorTotals.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  return NextResponse.json({
    stats: {
      totalCollected,
      totalDisbursed,
      donorsCount: allDonors.length,
      doneesCount: allDonees.length,
      employeesCount: allEmps.length,
      activeCampaigns: allCampaigns.filter((c) => c.status === "Active").length,
      openLeads: allLeads.filter((l) => l.stage !== "Converted" && l.stage !== "Lost").length,
      voucherCount: allVouchers.filter((v) => v.status !== "cancelled").length,
    },
    monthlySeries,
    fundBreakdown,
    recentReceipts: activeReceipts.slice(0, 6),
    recentDisbursements: allBatches.slice(0, 6),
    topDonors,
  });
}
