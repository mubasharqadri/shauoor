import { NextRequest, NextResponse } from "next/server";
import { emailOutbox } from "@/db/schema";
import { db } from "@/db";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { toUserMessage } from "@/lib/api-errors";

const CHANNELS = new Set(["email", "whatsapp", "sms"]);

/**
 * Records an outgoing notification (email / WhatsApp / SMS share).
 *
 * WhatsApp and SMS are opened by the browser (`wa.me` / `sms:` deep links) — this
 * endpoint stores what was sent so the outbox stays a complete communication
 * log, and the audit trail shows who shared which document.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const channel = String(body.channel || "").toLowerCase();
    if (!CHANNELS.has(channel)) {
      return NextResponse.json(
        { error: "channel must be one of email, whatsapp, sms." },
        { status: 400 }
      );
    }

    const moduleName = String(body.module || "receipts");
    const auth = await requireAccess(moduleName, "print");
    if ("error" in auth) return auth.error;

    const to = String(body.to || "").trim();
    const message = String(body.message || "").trim();
    if (!to) {
      return NextResponse.json({ error: "A recipient is required." }, { status: 400 });
    }

    const [logged] = await db
      .insert(emailOutbox)
      .values({
        toEmail: to,
        subject:
          channel === "email"
            ? String(body.subject || "").trim() || "Shauoor Welfare Society"
            : `${channel === "whatsapp" ? "WhatsApp" : "SMS"} to ${to}`,
        body: message,
        attachmentName: String(body.attachmentName || ""),
        module: moduleName,
        recordId: String(body.recordId || ""),
        status: channel === "email" ? "Sent" : "Shared",
      })
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: moduleName,
      action: channel === "email" ? "email" : "share",
      recordId: String(body.recordId || ""),
      summary: `${channel.toUpperCase()} sent to ${to}`,
    });

    return NextResponse.json({ ok: true, outbox: logged });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to record the notification.") },
      { status: 500 }
    );
  }
}
