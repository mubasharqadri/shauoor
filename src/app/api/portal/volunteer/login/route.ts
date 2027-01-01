import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { volunteers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, passwordNeedsRehash, verifyPassword, isLegacyDemoPassword } from "@/lib/crypto";
import { VOLUNTEER_COOKIE_NAME } from "@/lib/portalAuth";
import { checkLoginBudget,clearLoginBudget,authCookie,issuePortalSession,loginInput } from "@/lib/auth-store";
import { jwtSecret } from "@/lib/jwt";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    jwtSecret();
    const raw=await req.json().catch(()=>null);
    const input=loginInput(raw?.email,raw?.password);
    if(!input)return NextResponse.json({error:"Email and password are required."},{status:400});
    const {email:normalized,password}=input;
    await ensureSeeded();
    const budget=await checkLoginBudget(req,"volunteer",normalized);
    if(!budget.allowed)return NextResponse.json({error:"Too many sign-in attempts. Try again in 15 minutes."},{status:429,headers:{"Retry-After":"900"}});

    const [vol] = await db
      .select()
      .from(volunteers)
      .where(eq(volunteers.email, normalized))
      .limit(1);

    if (!vol || !vol.active || isLegacyDemoPassword(password) || !verifyPassword(password, vol.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid volunteer email or password." },
        { status: 401 }
      );
    }

    const newHash=passwordNeedsRehash(vol.passwordHash)?hashPassword(password):(vol.passwordHash);
    if (passwordNeedsRehash(vol.passwordHash)) {
      await db
        .update(volunteers)
        .set({ passwordHash: newHash })
        .where(eq(volunteers.id, vol.id));
    }

    const token = await issuePortalSession({
      portalType: "volunteer",
      id: vol.id,
      email: vol.email,
      name: vol.fullName,
    },newHash);
    await clearLoginBudget(budget.accountKey);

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
    res.cookies.set(VOLUNTEER_COOKIE_NAME, token, authCookie());
    return res;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
