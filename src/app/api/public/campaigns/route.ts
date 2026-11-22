import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { campaigns, mediaAssets } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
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
      .where(eq(mediaAssets.linkId, camp.id));
    return NextResponse.json({ campaign: camp, media });
  }
  const rows = await db.select().from(campaigns).orderBy(campaigns.id);
  return NextResponse.json({ campaigns: rows });
}
