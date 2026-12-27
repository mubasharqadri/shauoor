import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { sitePages, companies } from "@/db/schema";
import { eq } from "drizzle-orm";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler() {
  await ensureSeeded();
  const [about] = await db
    .select()
    .from(sitePages)
    .where(eq(sitePages.slug, "about"))
    .limit(1);
  const [company] = await db.select().from(companies).limit(1);
  return NextResponse.json({ page: about || null, company: company || null });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load the about page.");
