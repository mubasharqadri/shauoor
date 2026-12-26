import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { posts, mediaAssets } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler(req: NextRequest) {
  await ensureSeeded();
  const slug = new URL(req.url).searchParams.get("slug");
  if (slug) {
    const [post] = await db
      .select()
      .from(posts)
      .where(eq(posts.slug, slug))
      .limit(1);
    if (!post) {
      return NextResponse.json({ error: "Story not found" }, { status: 404 });
    }
    return NextResponse.json({ post });
  }
  const [allPosts, gallery] = await Promise.all([
    db
      .select()
      .from(posts)
      .where(eq(posts.published, true))
      .orderBy(desc(posts.id))
      .limit(100),
    db.select().from(mediaAssets).orderBy(desc(mediaAssets.id)).limit(100),
  ]);
  return NextResponse.json({ posts: allPosts, gallery });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load stories.");
