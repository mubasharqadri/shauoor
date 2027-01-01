import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { volunteers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, validateNewPassword } from "@/lib/crypto";
import { VOLUNTEER_COOKIE_NAME } from "@/lib/portalAuth";
import { authCookie, checkLoginBudget, issuePortalSession } from "@/lib/auth-store";
import { jwtSecret } from "@/lib/jwt";
import { toUserMessage } from "@/lib/api-errors";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    jwtSecret();
    await ensureSeeded();
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = validateNewPassword(body.password);
    const fullName = String(body.fullName || "").trim();

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { error: "Full name, email, and password are required." },
        { status: 400 }
      );
    }

    if(email.length>254||!email.includes("@")||fullName.length>200)return NextResponse.json({error:"Invalid email or name."},{status:400});
    const budget=await checkLoginBudget(req,"register",email);
    if(!budget.allowed)return NextResponse.json({error:"Too many registration attempts. Try again later."},{status:429});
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

    const token = await issuePortalSession({
      portalType: "volunteer",
      id: created.id,
      email: created.email,
      name: created.fullName,
    },created.passwordHash);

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

    res.cookies.set(VOLUNTEER_COOKIE_NAME, token, authCookie());
    return res;
  } catch (err) {
    const msg = toUserMessage(err,"Registration failed");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
