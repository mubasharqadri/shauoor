import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { contactMessages } from "@/db/schema";

export async function POST(req: NextRequest) {
  await ensureSeeded();
  try {
    const body = await req.json();
    if (!body.name || !body.email || !body.message) {
      return NextResponse.json(
        { error: "Name, email, and message are required." },
        { status: 400 }
      );
    }
    const [saved] = await db
      .insert(contactMessages)
      .values({
        name: String(body.name).trim(),
        email: String(body.email).trim(),
        phone: String(body.phone || "").trim(),
        subject: String(body.subject || "General Inquiry").trim(),
        message: String(body.message).trim(),
        status: "New",
      })
      .returning();

    return NextResponse.json({ message: saved }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to submit contact inquiry." },
      { status: 500 }
    );
  }
}
