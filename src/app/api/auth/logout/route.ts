import { NextResponse } from "next/server";
import { ERP_COOKIE_NAME } from "@/lib/access";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ERP_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
