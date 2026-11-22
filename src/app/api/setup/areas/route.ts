import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { areas } from "@/db/schema";
import { getSessionUser, requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { desc, eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const cityId = new URL(req.url).searchParams.get("cityId");
  const rows = cityId
    ? await db.select().from(areas).where(eq(areas.cityId, Number(cityId)))
    : await db.select().from(areas).orderBy(desc(areas.id));
  return NextResponse.json({ rows });
}

// Allow inline area creation by users who have donors/donees/setup create rights
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.name || !body.cityId) {
    return NextResponse.json({ error: "Area name and City are required." }, { status: 400 });
  }
  const [created] = await db
    .insert(areas)
    .values({ name: String(body.name).trim(), cityId: Number(body.cityId) })
    .returning();

  await logAudit({
    userId: user.userId,
    userName: user.fullName,
    module: "setup",
    action: "create",
    recordId: String(created.id),
    summary: `Created Area: ${created.name}`,
    changes: diffRows(null, created as unknown as Record<string, unknown>),
  });
  return NextResponse.json({ row: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAccess("setup", "delete");
  if ("error" in auth) return auth.error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (id) {
    await db.delete(areas).where(eq(areas.id, id));
  }
  return NextResponse.json({ ok: true });
}
