import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyErpToken, type ErpTokenPayload } from "./crypto";
import { credentialMatches } from "./jwt";
import { isSessionActive } from "./auth-store";
import { hasPermission } from "./permissions";

export const ERP_COOKIE_NAME = "shauoor_erp_token";

export async function getSessionUser(): Promise<ErpTokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ERP_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifyErpToken(token);
    if (!payload) return null;

    // Refresh permissions from DB so role updates take immediate effect
    const [u] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        active: users.active,
        passwordHash: users.passwordHash,
        roleId: users.roleId,
        roleName: roles.name,
        permissions: roles.permissions,
      })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!u || !u.active || !credentialMatches(payload.credentialStamp,u.passwordHash) || !(await isSessionActive(payload.sessionId,"erp",u.id))) return null;

    return {
      userId: u.id,
      email: u.email,
      fullName: u.fullName,
      roleId: u.roleId,
      roleName: u.roleName || "Staff",
      permissions: u.permissions || [],
    };
  } catch {
    return null;
  }
}

export async function requireAccess(
  module: string,
  action: string
): Promise<{ user: ErpTokenPayload } | { error: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  if ((["users","roles"].includes(module) && action !== "view" && !user.permissions.includes("*")) || !hasPermission(user.permissions, module, action)) {
    return {
      error: NextResponse.json(
        { error: `Permission denied: requires ${module}.${action}` },
        { status: 403 }
      ),
    };
  }
  return { user };
}
