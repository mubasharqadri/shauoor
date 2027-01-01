import { NextRequest, NextResponse } from "next/server";
import { mutationOriginAllowed } from "@/lib/request-security";
export function proxy(request:NextRequest) {
  if(!mutationOriginAllowed(request)) return NextResponse.json({error:"Cross-origin write requests are not allowed."},{status:403,headers:{"Cache-Control":"private, no-store"}});
  const response=NextResponse.next();
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("X-Content-Type-Options","nosniff");
  return response;
}
export const config={matcher:"/api/:path*"};
