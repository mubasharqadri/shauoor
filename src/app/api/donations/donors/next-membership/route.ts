import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { donors } from "@/db/schema";
import { eq, sql,like } from "drizzle-orm";
import { requireAccess } from "@/lib/access";

export async function GET(req: NextRequest) {
  const auth=await requireAccess("donors","view");if("error" in auth)return auth.error;

  const check = new URL(req.url).searchParams.get("check");
  if (check) {
    const existing = await db
      .select({ id: donors.id })
      .from(donors)
      .where(eq(donors.membershipNo, check));
    return NextResponse.json({ exists: existing.length > 0 });
  }

  const [row]=await db.select({max:sql<string>`coalesce(max(case when ${donors.membershipNo} ~ '^DNR-[0-9]{1,9}$' then substring(${donors.membershipNo} from 5)::int end),0)`}).from(donors).where(like(donors.membershipNo,"DNR-%"));
  const maxNum=Number(row?.max??0);
  const suggested = `DNR-${String(maxNum + 1).padStart(4, "0")}`;
  return NextResponse.json({ suggested });
}
