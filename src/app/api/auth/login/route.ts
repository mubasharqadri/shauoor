import { NextRequest, NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { users, roles } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  hashPassword,
  passwordNeedsRehash,
  isLegacyDemoPassword,
  verifyPassword,
} from "@/lib/crypto";
import { checkLoginBudget, clearLoginBudget, authCookie, issueErpSession, loginInput } from "@/lib/auth-store";
import { jwtSecret } from "@/lib/jwt";
import { ERP_COOKIE_NAME } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { toUserMessage } from "@/lib/api-errors";
import { apiRoute } from "@/lib/route-handler";

async function POSTHandler(req: NextRequest) {
  // Fail loudly (but as JSON) when the environment is incomplete, instead of
  // letting a module-level crash return an empty body to the browser.
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database is not configured. Set DATABASE_URL in .env (see .env.example) and restart the server.",
      },
      { status: 503 }
    );
  }

  try {
    jwtSecret();
    const raw = await req.json().catch(()=>null);
    const input = loginInput(raw?.email,raw?.password);
    if (!input) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    await ensureSeeded();
    const {email,password}=input;
    const budget=await checkLoginBudget(req,"erp",email);
    if(!budget.allowed)return NextResponse.json({error:"Too many sign-in attempts. Try again in 15 minutes."},{status:429,headers:{"Retry-After":"900"}});
    const [userRow] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        passwordHash: users.passwordHash,
        active: users.active,
        roleId: users.roleId,
        roleName: roles.name,
        permissions: roles.permissions,
      })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.email, String(email).trim().toLowerCase()))
      .limit(1);

    if (!userRow || isLegacyDemoPassword(password) || !verifyPassword(password, userRow.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!userRow.active) {
      return NextResponse.json(
        { error: "This user account has been deactivated." },
        { status: 403 }
      );
    }

    const newHash=passwordNeedsRehash(userRow.passwordHash)?hashPassword(password):userRow.passwordHash;
    await db
      .update(users)
      .set({
        lastLogin: new Date(),
        // Silently upgrade legacy unsalted digests to a salted scrypt hash.
        passwordHash:newHash,
      })
      .where(eq(users.id, userRow.id));

    const payload = {
      userId: userRow.id,
      email: userRow.email,
      fullName: userRow.fullName,
      roleId: userRow.roleId,
      roleName: userRow.roleName || "Staff",
      permissions: userRow.permissions || [],
    };

    const token = await issueErpSession(payload,newHash);
    await clearLoginBudget(budget.accountKey);

    await logAudit({
      userId: userRow.id,
      userName: userRow.fullName,
      module: "auth",
      action: "login",
      recordId: String(userRow.id),
      summary: `ERP user logged in (${userRow.email})`,
    });

    const res = NextResponse.json({ user: payload });
    res.cookies.set(ERP_COOKIE_NAME, token, authCookie());
    return res;
  } catch (err) {
    console.error("ERP sign-in failed");
    return NextResponse.json(
      { error: toUserMessage(err, "Sign in failed. Please try again.") },
      { status: 500 }
    );
  }
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const POST = apiRoute(POSTHandler, "Sign in failed.");
