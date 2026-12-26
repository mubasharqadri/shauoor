import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getDonorSession } from "@/lib/portalAuth";
import {
  donors,
  donationReceipts,
  donationDistributions,
  donees,
  costCenters,
  mediaAssets,
  donorImpactLinks,
} from "@/db/schema";
import { and, eq, desc, inArray, ne, sql } from "drizzle-orm";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler() {
  await ensureSeeded();
  const session = await getDonorSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [donor] = await db
    .select()
    .from(donors)
    .where(eq(donors.id, session.id))
    .limit(1);

  if (!donor) {
    return NextResponse.json({ error: "Donor not found" }, { status: 404 });
  }

  // Lifetime totals are aggregated in PostgreSQL; only the latest receipts are
  // transferred, so a donor with thousands of receipts still loads instantly.
  const [receiptTotals, receipts] = await Promise.all([
    db
      .select({
        total: sql<string>`coalesce(sum(${donationReceipts.totalAmount}), 0)`,
        count: sql<string>`count(*)`,
      })
      .from(donationReceipts)
      .where(
        and(
          eq(donationReceipts.donorId, donor.id),
          ne(donationReceipts.status, "cancelled")
        )
      ),
    db
      .select()
      .from(donationReceipts)
      .where(eq(donationReceipts.donorId, donor.id))
      .orderBy(desc(donationReceipts.receiptDate), desc(donationReceipts.id))
      .limit(100),
  ]);

  const activeReceipts = receipts.filter((r) => r.status !== "cancelled");
  const totalGiven = Number(receiptTotals[0]?.total ?? 0);

  const dists = await db
    .select({
      id: donationDistributions.id,
      monthKey: donationDistributions.monthKey,
      monthLabel: donationDistributions.monthLabel,
      amount: donationDistributions.amount,
      disbursedAmount: donationDistributions.disbursedAmount,
      doneeId: donationDistributions.doneeId,
      doneeName: donees.name,
      doneeCategory: donees.category,
      doneePhoto: donees.pictureUrl,
      fundName: costCenters.name,
    })
    .from(donationDistributions)
    .leftJoin(donees, eq(donationDistributions.doneeId, donees.id))
    .leftJoin(costCenters, eq(donationDistributions.costCenterId, costCenters.id))
    .where(eq(donationDistributions.donorId, donor.id))
    .orderBy(desc(donationDistributions.monthKey), desc(donationDistributions.id))
    .limit(500);

  const doneeIds = Array.from(
    new Set(dists.map((d) => d.doneeId).filter((id): id is number => Boolean(id)))
  );

  const supportedDonees =
    doneeIds.length > 0
      ? await db.select().from(donees).where(inArray(donees.id, doneeIds))
      : [];

  const impactLinks = await db
    .select({
      id: donorImpactLinks.id,
      note: donorImpactLinks.note,
      doneeName: donees.name,
      mediaTitle: mediaAssets.title,
      mediaUrl: mediaAssets.url,
      mediaType: mediaAssets.mediaType,
      caption: mediaAssets.caption,
    })
    .from(donorImpactLinks)
    .leftJoin(donees, eq(donorImpactLinks.doneeId, donees.id))
    .leftJoin(mediaAssets, eq(donorImpactLinks.mediaAssetId, mediaAssets.id))
    .where(eq(donorImpactLinks.donorId, donor.id));

  const doneeMedia =
    doneeIds.length > 0
      ? await db
          .select()
          .from(mediaAssets)
          .where(inArray(mediaAssets.linkId, doneeIds))
      : [];

  return NextResponse.json({
    donor: {
      id: donor.id,
      name: donor.name,
      membershipNo: donor.membershipNo,
      donorType: donor.donorType,
      email: donor.portalEmail || donor.email,
      mobile: donor.mobile,
      supportType: donor.supportType,
    },
    stats: {
      totalGiven,
      receiptCount: Number(receiptTotals[0]?.count ?? activeReceipts.length),
      livesTouched: supportedDonees.reduce(
        (s, d) => s + Number(d.familyMembers || 1),
        0
      ),
      doneesCount: supportedDonees.length,
    },
    receipts: activeReceipts,
    distributions: dists,
    supportedDonees,
    impactMedia: [...impactLinks, ...doneeMedia.map((m) => ({
      id: `m-${m.id}`,
      note: m.caption,
      doneeName: m.linkLabel,
      mediaTitle: m.title,
      mediaUrl: m.url,
      mediaType: m.mediaType,
      caption: m.caption,
    }))],
  });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load the donor dashboard.");
