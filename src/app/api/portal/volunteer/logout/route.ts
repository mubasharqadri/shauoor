import { NextResponse } from "next/server";
import { VOLUNTEER_COOKIE_NAME } from "@/lib/portalAuth";
import { apiRoute } from "@/lib/route-handler";

async function POSTHandler() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(VOLUNTEER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const POST = apiRoute(POSTHandler, "Sign out failed.");
