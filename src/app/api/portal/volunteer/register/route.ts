import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { volunteers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/lib/crypto";
import { VOLUNTEER_COOKIE_NAME, signPortalToken } from "@/lib/portalAuth";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim();

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { error: "Full name, email, and password are required." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(volunteers)
      .where(eq(volunteers.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(volunteers)
      .values({
        fullName,
        email,
        passwordHash: hashPassword(password),
        phone: body.phone || "",
        city: body.city || "",
        volunteerType: body.volunteerType || "Citizen",
        skills: body.skills || "",
        active: true,
      })
      .returning();

    const token = await signPortalToken({
      portalType: "volunteer",
      id: created.id,
      email: created.email,
      name: created.fullName,
    });

    await logAudit({
      userName: created.fullName,
      module: "volunteer_portal",
      action: "register",
      recordId: String(created.id),
      summary: `New volunteer registered: ${created.fullName} (${created.volunteerType})`,
    });

    const res = NextResponse.json({
      volunteer: {
        id: created.id,
        fullName: created.fullName,
        email: created.email,
        volunteerType: created.volunteerType,
      },
    }, { status: 201 });

    res.cookies.set(VOLUNTEER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Registration failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
