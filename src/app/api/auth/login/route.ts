import { NextRequest, NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { users, roles } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  hashPassword,
  passwordNeedsRehash,
  signErpToken,
  verifyPassword,
} from "@/lib/crypto";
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
    await ensureSeeded();
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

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

    if (!userRow || !verifyPassword(password, userRow.passwordHash)) {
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

    await db
      .update(users)
      .set({
        lastLogin: new Date(),
        // Silently upgrade legacy unsalted digests to a salted scrypt hash.
        ...(passwordNeedsRehash(userRow.passwordHash)
          ? { passwordHash: hashPassword(String(password)) }
          : {}),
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

    const token = await signErpToken(payload);

    await logAudit({
      userId: userRow.id,
      userName: userRow.fullName,
      module: "auth",
      action: "login",
      recordId: String(userRow.id),
      summary: `ERP user logged in (${userRow.email})`,
    });

    const res = NextResponse.json({ user: payload });
    res.cookies.set(ERP_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Sign in failed. Please try again.") },
      { status: 500 }
    );
  }
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const POST = apiRoute(POSTHandler, "Sign in failed.");
