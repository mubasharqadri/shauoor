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
import { eq, desc } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();

  const [company] = await db.select().from(companies).limit(1);
  const allCampaigns = await db.select().from(campaigns).orderBy(campaigns.id);
  const recentPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.published, true))
    .orderBy(desc(posts.id))
    .limit(3);
  const publicMissions = await db
    .select()
    .from(missions)
    .where(eq(missions.shareOnWebsite, true))
    .orderBy(desc(missions.id))
    .limit(3);

  const allDonors = await db.select().from(donors);
  const allDonees = await db.select().from(donees);
  const allReceipts = await db.select().from(donationReceipts);
  const allDisb = await db.select().from(disbursementBatches);

  const totalCollected = allReceipts
    .filter((r) => r.status !== "cancelled")
    .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
  const totalDisbursed = allDisb
    .filter((b) => b.status === "paid")
    .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const livesImpacted = allDonees.reduce(
    (s, d) => s + Number(d.familyMembers || 1),
    0
  );

  return NextResponse.json({
    company: company || null,
    stats: {
      totalCollected,
      totalDisbursed,
      donorsCount: allDonors.length,
      doneesCount: allDonees.length,
      livesImpacted,
      activeCampaigns: allCampaigns.filter((c) => c.status === "Active").length,
    },
    campaigns: allCampaigns,
    posts: recentPosts,
    missions: publicMissions,
  });
}
