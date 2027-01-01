import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { donees } from "@/db/schema";
import { eq, sql,like } from "drizzle-orm";
import { requireAccess } from "@/lib/access";

export async function GET(req: NextRequest) {
  const auth=await requireAccess("donees","view");if("error" in auth)return auth.error;

  const check = new URL(req.url).searchParams.get("check");
  if (check) {
    const existing = await db
      .select({ id: donees.id })
      .from(donees)
      .where(eq(donees.membershipNo, check));
    return NextResponse.json({ exists: existing.length > 0 });
  }

  const [row]=await db.select({max:sql<string>`coalesce(max(case when ${donees.membershipNo} ~ '^BEN-[0-9]{1,9}$' then substring(${donees.membershipNo} from 5)::int end),0)`}).from(donees).where(like(donees.membershipNo,"BEN-%"));
  const maxNum=Number(row?.max??0);
  const suggested = `BEN-${String(maxNum + 1).padStart(4, "0")}`;
  return NextResponse.json({ suggested });
}
