import { cookies } from "next/headers";
import { verifyErpToken } from "@/lib/jwt";
import { revokeSession, authCookie } from "@/lib/auth-store";
import { NextResponse } from "next/server";
import { ERP_COOKIE_NAME } from "@/lib/access";
import { apiRoute } from "@/lib/route-handler";

async function POSTHandler() {
  const token=(await cookies()).get(ERP_COOKIE_NAME)?.value;
  const claims=token?await verifyErpToken(token):null;
  if(claims)await revokeSession(claims.sessionId);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ERP_COOKIE_NAME, "", authCookie(0));
  return res;
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const POST = apiRoute(POSTHandler, "Sign out failed.");
