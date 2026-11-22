import { NextResponse } from "next/server";
import { db } from "@/db";
import { volunteers } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { asc } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("missions", "view");
  if ("error" in auth) return auth.error;

  const rows = await db
    .select({
      id: volunteers.id,
      fullName: volunteers.fullName,
      email: volunteers.email,
      phone: volunteers.phone,
      city: volunteers.city,
      volunteerType: volunteers.volunteerType,
      skills: volunteers.skills,
    })
    .from(volunteers)
    .orderBy(asc(volunteers.fullName));

  return NextResponse.json({ rows });
}
