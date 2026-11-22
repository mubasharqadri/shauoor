import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("audit", "view");
  if ("error" in auth) return auth.error;

  const url = new URL(req.url);
  const mod = (url.searchParams.get("module") || "").trim().toLowerCase();
  const action = (url.searchParams.get("action") || "").trim().toLowerCase();
  const userName = (url.searchParams.get("user") || "").trim().toLowerCase();
  const recordId = (url.searchParams.get("recordId") || "").trim();
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";

  let rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(500);

  if (mod) rows = rows.filter((r) => r.module.toLowerCase() === mod);
  if (action) rows = rows.filter((r) => r.action.toLowerCase() === action);
  if (userName) rows = rows.filter((r) => (r.userName || "").toLowerCase().includes(userName));
  if (recordId) rows = rows.filter((r) => String(r.recordId || "") === recordId);
  if (from) rows = rows.filter((r) => r.createdAt.toISOString().slice(0, 10) >= from);
  if (to) rows = rows.filter((r) => r.createdAt.toISOString().slice(0, 10) <= to);

  return NextResponse.json({ rows });
}
