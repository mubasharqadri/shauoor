import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { and, desc, eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const mod = url.searchParams.get("module") || "";
  const recordId = url.searchParams.get("recordId") || "";

  if (!mod || !recordId) {
    return NextResponse.json({ rows: [] });
  }

  const auth = await requireAccess(mod, "view");
  if ("error" in auth) return auth.error;

  const rows = await db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.module, mod), eq(auditLogs.recordId, recordId)))
    .orderBy(desc(auditLogs.createdAt))
    .limit(50);

  return NextResponse.json({ rows });
}
