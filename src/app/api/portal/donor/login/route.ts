import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { donors } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, passwordNeedsRehash, verifyPassword } from "@/lib/crypto";
import { DONOR_COOKIE_NAME, signPortalToken } from "@/lib/portalAuth";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const { email, password } = await req.json();
    const normalized = String(email || "").trim().toLowerCase();

    const [donor] = await db
      .select()
      .from(donors)
      .where(eq(donors.portalEmail, normalized))
      .limit(1);

    if (
      !donor ||
      !donor.portalActive ||
      !verifyPassword(password, donor.passwordHash || "")
    ) {
      return NextResponse.json(
        { error: "Invalid portal credentials or portal access inactive." },
        { status: 401 }
      );
    }

    if (passwordNeedsRehash(donor.passwordHash)) {
      await db
        .update(donors)
        .set({ passwordHash: hashPassword(String(password)) })
        .where(eq(donors.id, donor.id));
    }

    const token = await signPortalToken({
      portalType: "donor",
      id: donor.id,
      email: donor.portalEmail || donor.email || normalized,
      name: donor.name,
    });

    await logAudit({
      userName: donor.name,
      module: "donor_portal",
      action: "login",
      recordId: String(donor.id),
      summary: `Donor portal login: ${normalized}`,
    });

    const res = NextResponse.json({
      donor: { id: donor.id, name: donor.name, email: donor.portalEmail },
    });
    res.cookies.set(DONOR_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
