import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { posts, mediaAssets } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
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
  const allPosts = await db
    .select()
    .from(posts)
    .where(eq(posts.published, true))
    .orderBy(desc(posts.id));
  const gallery = await db.select().from(mediaAssets).orderBy(desc(mediaAssets.id));
  return NextResponse.json({ posts: allPosts, gallery });
}
