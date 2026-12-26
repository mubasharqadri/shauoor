import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { volunteers } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { asc, sql } from "drizzle-orm";
import { combine, containsSearch } from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

/** Volunteer picker endpoint: server-side search, bounded result size. */
export async function GET(req: NextRequest) {
  const auth = await requireAccess("missions", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
    const requested = Number(url.searchParams.get("limit"));
    const limit = Math.min(
      Math.max(Number.isFinite(requested) && requested > 0 ? requested : 100, 1),
      500
    );

    const where = combine([
      containsSearch(q, [
        volunteers.fullName,
        volunteers.city,
        volunteers.skills,
        volunteers.volunteerType,
        volunteers.phone,
        volunteers.email,
      ]),
    ]);

    const [rows, totals] = await Promise.all([
      db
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
        .where(where)
        .orderBy(asc(volunteers.fullName))
        .limit(limit),
      db.select({ value: sql<string>`count(*)` }).from(volunteers).where(where),
    ]);

    return NextResponse.json({
      rows,
      total: Number(totals[0]?.value ?? 0),
      truncated: Number(totals[0]?.value ?? 0) > rows.length,
    });
  } catch (err) {
    console.error("GET volunteers error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch volunteers.") },
      { status: 500 }
    );
  }
}
