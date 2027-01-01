import { cookies } from "next/headers";
import { verifyPortalToken } from "@/lib/jwt";
import { revokeSession, authCookie } from "@/lib/auth-store";
import { NextResponse } from "next/server";
import { VOLUNTEER_COOKIE_NAME } from "@/lib/portalAuth";
import { apiRoute } from "@/lib/route-handler";

async function POSTHandler() {
  const token=(await cookies()).get(VOLUNTEER_COOKIE_NAME)?.value;
  const claims=token?await verifyPortalToken(token):null;
  if(claims)await revokeSession(claims.sessionId);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(VOLUNTEER_COOKIE_NAME, "", authCookie(0));
  return res;
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const POST = apiRoute(POSTHandler, "Sign out failed.");
