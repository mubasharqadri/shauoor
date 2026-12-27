import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/access";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const [company] = await db.select().from(companies).limit(1);
  return NextResponse.json({ user, company: company || null });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load your session.");
