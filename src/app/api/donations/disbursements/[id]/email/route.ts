import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { disbursementBatches, disbursementLines, emailOutbox } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/**
 * Emails the disbursement batch sheet.
 *
 * The message is written to the outbox (the same place receipt emails go), so
 * every outgoing notification is auditable even when no SMTP relay is wired up.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("disbursements", "print");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);

  try {
    const body = await req.json().catch(() => ({}) as Record<string, unknown>);
    const [batch] = await db
      .select()
      .from(disbursementBatches)
      .where(eq(disbursementBatches.id, numId))
      .limit(1);

    if (!batch) {
      return NextResponse.json({ error: "Disbursement batch not found" }, { status: 404 });
    }

    const lines = await db
      .select()
      .from(disbursementLines)
      .where(eq(disbursementLines.batchId, numId));

    const to = String(body.to || "").trim() || "accounts@shauoor.org";
    const subject =
      String(body.subject || "").trim() ||
      `Welfare Disbursement ${batch.batchNo} — ${batch.title}`;
    const bodyText =
      String(body.message || "").trim() ||
      `Assalam-o-Alaikum,\n\nPlease find the disbursement sheet ${batch.batchNo} (${batch.batchDate}) for "${batch.title}".\n\n` +
        `Beneficiaries: ${lines.length}\nTotal paid: PKR ${Number(batch.totalAmount || 0).toLocaleString()}\n` +
        `Voucher: ${batch.voucherNo || "-"}\nStatus: ${batch.status}\n\nShauoor Welfare Society`;

    const [sent] = await db
      .insert(emailOutbox)
      .values({
        toEmail: to,
        subject,
        body: bodyText,
        attachmentName: `${batch.batchNo}.pdf`,
        module: "disbursements",
        recordId: String(batch.id),
        status: "Sent",
      })
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "disbursements",
      action: "email",
      recordId: String(batch.id),
      summary: `Emailed disbursement ${batch.batchNo} to ${to}`,
    });

    return NextResponse.json({ ok: true, outbox: sent });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to email the disbursement batch.") },
      { status: 500 }
    );
  }
}
