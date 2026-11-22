import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/access";
import { db } from "@/db";
import { companies } from "@/db/schema";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const [company] = await db.select().from(companies).limit(1);
  return NextResponse.json({ user, company: company || null });
}
