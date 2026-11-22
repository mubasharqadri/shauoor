import { NextResponse } from "next/server";
import { DONOR_COOKIE_NAME } from "@/lib/portalAuth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(DONOR_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
