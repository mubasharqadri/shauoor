import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { campaigns, mediaAssets } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler(req: NextRequest) {
  await ensureSeeded();
  const slug = new URL(req.url).searchParams.get("slug");
  if (slug) {
    const [camp] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.slug, slug))
      .limit(1);
    if (!camp) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }
    const media = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.linkId, camp.id))
      .limit(50);
    return NextResponse.json({ campaign: camp, media });
  }
  // Bounded public listing: newest first, never the whole table.
  const rows = await db
    .select()
    .from(campaigns)
    .orderBy(desc(campaigns.featured), desc(campaigns.id))
    .limit(100);
  return NextResponse.json({ campaigns: rows });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load campaigns.");
