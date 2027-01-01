import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { donors } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, passwordNeedsRehash, verifyPassword, isLegacyDemoPassword } from "@/lib/crypto";
import { DONOR_COOKIE_NAME } from "@/lib/portalAuth";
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
    const budget=await checkLoginBudget(req,"donor",normalized);
    if(!budget.allowed)return NextResponse.json({error:"Too many sign-in attempts. Try again in 15 minutes."},{status:429,headers:{"Retry-After":"900"}});

    const [donor] = await db
      .select()
      .from(donors)
      .where(eq(donors.portalEmail, normalized))
      .limit(1);

    if (
      !donor ||
      !donor.portalActive ||
      isLegacyDemoPassword(password) || !verifyPassword(password, donor.passwordHash || "")
    ) {
      return NextResponse.json(
        { error: "Invalid portal credentials or portal access inactive." },
        { status: 401 }
      );
    }

    const newHash=passwordNeedsRehash(donor.passwordHash)?hashPassword(password):(donor.passwordHash || "");
    if (passwordNeedsRehash(donor.passwordHash)) {
      await db
        .update(donors)
        .set({ passwordHash: newHash })
        .where(eq(donors.id, donor.id));
    }

    const token = await issuePortalSession({
      portalType: "donor",
      id: donor.id,
      email: donor.portalEmail || donor.email || normalized,
      name: donor.name,
    },newHash);
    await clearLoginBudget(budget.accountKey);

    await logAudit({
      userName: donor.name,
      module: "donor_portal",
      action: "login",
      recordId: String(donor.id),
      summary: `Donor portal login: ${normalized}`,
    });

    const res = NextResponse.json({
      donor: { id: donor.id, name: donor.name, email: donor.portalEmail },
    });
    res.cookies.set(DONOR_COOKIE_NAME, token, authCookie());
    return res;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
