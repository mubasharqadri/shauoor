import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { nadraRecords } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/access";
import { hasPermission } from "@/lib/permissions";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if(!["donors","donees","employees"].some(m=>hasPermission(user.permissions,m,"create")||hasPermission(user.permissions,m,"edit")))return NextResponse.json({error:"Permission denied"},{status:403});
  const { cnic } = await req.json();
  const clean = String(cnic || "").trim();
  if (!clean) {
    return NextResponse.json({ error: "CNIC is required" }, { status: 400 });
  }

  const [record] = await db
    .select()
    .from(nadraRecords)
    .where(eq(nadraRecords.cnic, clean))
    .limit(1);

  if (record) {
    return NextResponse.json({
      verified: false,
      formatValid: true,
      source: "Local simulated record — not live NADRA verification",
      record,
    });
  }

  // Fallback realistic validation if format matches 5-7-1
  const validFormat = /^\d{5}-\d{7}-\d{1}$/.test(clean);
  if (!validFormat) {
    return NextResponse.json(
      { verified: false, error: "Invalid CNIC format. Expected XXXXX-XXXXXXX-X" },
      { status: 400 }
    );
  }

  return NextResponse.json({
    verified: false,
    formatValid: true,
    source: "CNIC format only — no live NADRA verification",
    record: null,
  });
}
