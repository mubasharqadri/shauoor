import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import {
  companies,
  campaigns,
  posts,
  missions,
  donors,
  donees,
  donationReceipts,
  disbursementBatches,
} from "@/db/schema";
import { desc, eq, ne, sql } from "drizzle-orm";
import { apiRoute } from "@/lib/route-handler";

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
async function GETHandler() {
  await ensureSeeded();

  const [
    companyRows,
    recentCampaigns,
    recentPosts,
    publicMissions,
    donorCount,
    doneeCount,
    collectedRow,
    disbursedRow,
    livesRow,
    activeCampaignRow,
  ] = await Promise.all([
    db.select().from(companies).orderBy(companies.id).limit(1),
    db
      .select()
      .from(campaigns)
      .orderBy(desc(campaigns.featured), desc(campaigns.id))
      .limit(24),
    db
      .select()
      .from(posts)
      .where(eq(posts.published, true))
      .orderBy(desc(posts.id))
      .limit(3),
    db
      .select()
      .from(missions)
      .where(eq(missions.shareOnWebsite, true))
      .orderBy(desc(missions.id))
      .limit(3),
    db.select({ value: sql<string>`count(*)` }).from(donors),
    db.select({ value: sql<string>`count(*)` }).from(donees),
    db
      .select({ value: sql<string>`coalesce(sum(${donationReceipts.totalAmount}), 0)` })
      .from(donationReceipts)
      .where(ne(donationReceipts.status, "cancelled")),
    db
      .select({ value: sql<string>`coalesce(sum(${disbursementBatches.totalAmount}), 0)` })
      .from(disbursementBatches)
      .where(eq(disbursementBatches.status, "paid")),
    db.select({ value: sql<string>`coalesce(sum(${donees.familyMembers}), 0)` }).from(donees),
    db
      .select({ value: sql<string>`count(*)` })
      .from(campaigns)
      .where(eq(campaigns.status, "Active")),
  ]);

  const company = companyRows[0] ?? null;
  const allCampaigns = recentCampaigns;

  return NextResponse.json({
    company: company || null,
    stats: {
      totalCollected: num(collectedRow[0]?.value),
      totalDisbursed: num(disbursedRow[0]?.value),
      donorsCount: num(donorCount[0]?.value),
      doneesCount: num(doneeCount[0]?.value),
      livesImpacted: num(livesRow[0]?.value),
      activeCampaigns: num(activeCampaignRow[0]?.value),
    },
    campaigns: allCampaigns,
    posts: recentPosts,
    missions: publicMissions,
  });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load the home page.");
