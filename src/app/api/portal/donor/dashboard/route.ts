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
import { eq, desc, inArray } from "drizzle-orm";

export async function GET() {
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

  const receipts = await db
    .select()
    .from(donationReceipts)
    .where(eq(donationReceipts.donorId, donor.id))
    .orderBy(desc(donationReceipts.receiptDate));

  const activeReceipts = receipts.filter((r) => r.status !== "cancelled");
  const totalGiven = activeReceipts.reduce(
    (s, r) => s + Number(r.totalAmount || 0),
    0
  );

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
    .where(eq(donationDistributions.donorId, donor.id));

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
      receiptCount: activeReceipts.length,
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
