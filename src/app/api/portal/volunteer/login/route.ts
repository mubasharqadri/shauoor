import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { volunteers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, passwordNeedsRehash, verifyPassword } from "@/lib/crypto";
import { VOLUNTEER_COOKIE_NAME, signPortalToken } from "@/lib/portalAuth";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const { email, password } = await req.json();
    const normalized = String(email || "").trim().toLowerCase();

    const [vol] = await db
      .select()
      .from(volunteers)
      .where(eq(volunteers.email, normalized))
      .limit(1);

    if (!vol || !vol.active || !verifyPassword(password, vol.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid volunteer email or password." },
        { status: 401 }
      );
    }

    if (passwordNeedsRehash(vol.passwordHash)) {
      await db
        .update(volunteers)
        .set({ passwordHash: hashPassword(String(password)) })
        .where(eq(volunteers.id, vol.id));
    }

    const token = await signPortalToken({
      portalType: "volunteer",
      id: vol.id,
      email: vol.email,
      name: vol.fullName,
    });

    await logAudit({
      userName: vol.fullName,
      module: "volunteer_portal",
      action: "login",
      recordId: String(vol.id),
      summary: `Volunteer portal login: ${normalized}`,
    });

    const res = NextResponse.json({
      volunteer: {
        id: vol.id,
        fullName: vol.fullName,
        email: vol.email,
        volunteerType: vol.volunteerType,
      },
    });
    res.cookies.set(VOLUNTEER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
