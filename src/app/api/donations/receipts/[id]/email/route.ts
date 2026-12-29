import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { donationReceipts, donors, emailOutbox } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { eq } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("receipts", "print");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);

  const [receipt] = await db
    .select({
      id: donationReceipts.id,
      receiptNo: donationReceipts.receiptNo,
      totalAmount: donationReceipts.totalAmount,
      purpose: donationReceipts.purpose,
      adminShareAmount: donationReceipts.adminShareAmount,
      programAmount: donationReceipts.programAmount,
      donorName: donors.name,
      donorEmail: donors.email,
      portalEmail: donors.portalEmail,
    })
    .from(donationReceipts)
    .leftJoin(donors, eq(donationReceipts.donorId, donors.id))
    .where(eq(donationReceipts.id, numId))
    .limit(1);

  if (!receipt) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  const targetEmail = receipt.donorEmail || receipt.portalEmail || "donor@shauoor.org";

  const [sent] = await db
    .insert(emailOutbox)
    .values({
      toEmail: targetEmail,
      subject: `Official Donation Receipt ${receipt.receiptNo} — Shauoor Welfare Society`,
      body:
        `Dear ${receipt.donorName}, thank you for your generous contribution of PKR ${Number(
          receipt.totalAmount
        ).toLocaleString()}` +
        (receipt.purpose === "NGO Operations"
          ? " towards our NGO operations and running costs."
          : Number(receipt.adminShareAmount || 0) > 0
            ? ` — PKR ${Number(receipt.programAmount).toLocaleString()} for beneficiary support and PKR ${Number(
                receipt.adminShareAmount
              ).toLocaleString()} towards our running costs.`
            : ".") +
        ` Attached is your official receipt PDF (${receipt.receiptNo}.pdf).`,
      attachmentName: `${receipt.receiptNo}.pdf`,
      module: "receipts",
      recordId: String(receipt.id),
      status: "Sent",
    })
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "receipts",
    action: "email",
    recordId: String(receipt.id),
    summary: `Emailed receipt ${receipt.receiptNo} to ${targetEmail}`,
  });

  return NextResponse.json({ outbox: sent });
}
