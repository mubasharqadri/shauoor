import { db } from "@/db";
import { donationReceiptLines, donationReceipts, donees } from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import { resolveDonorsByReference } from "@/lib/receipts";

/**
 * Reference resolution for welfare disbursements.
 *
 * Bank portals usually hand back a plain list of beneficiary membership
 * numbers. A disbursement line must point at the **donor** *and* at the
 * **donation receipt** that funds the payment, so this module turns a bare
 * membership list (or a CSV that already carries receipt numbers) into fully
 * referenced lines — before the batch is created or while it is being edited.
 */

export interface DisbursementLineInput {
  membershipNo?: unknown;
  donorId?: unknown;
  donorName?: unknown;
  cnic?: unknown;
  receiptNo?: unknown;
  receiptId?: unknown;
  doneeId?: unknown;
  doneeName?: unknown;
  paidAmount?: unknown;
  programName?: unknown;
  remarks?: unknown;
  instrumentNo?: unknown;
  instrumentDate?: unknown;
}

export interface ResolvedDisbursementLine {
  membershipNo: string;
  donorId: number;
  donorName: string;
  receiptId: number | null;
  receiptNo: string;
  receiptDate: string;
  doneeId: number | null;
  doneeName: string;
  doneeCategory: string;
  paidAmount: number;
  programName: string;
  remarks: string;
  instrumentNo: string;
  instrumentDate: string;
  /** Set when the row could not be linked to a donor. */
  error?: string;
}

export interface ResolveResult {
  lines: ResolvedDisbursementLine[];
  /** References that matched no donor (e.g. wrong membership numbers). */
  unresolved: Array<{ reference: string; reason: string }>;
}

/**
 * Resolves membership numbers / donor ids / CNICs into donor + receipt
 * references. When no receipt number is given the donor's latest active receipt
 * is used, which is what a monthly welfare payment normally settles.
 */
export async function resolveDisbursementLines(
  rows: DisbursementLineInput[]
): Promise<ResolveResult> {
  const resolveDonor = await resolveDonorsByReference(
    rows.map((row) => ({
      donorId: row.donorId,
      membershipNo: row.membershipNo,
      cnic: row.cnic,
    }))
  );

  const lines: ResolvedDisbursementLine[] = [];
  const unresolved: Array<{ reference: string; reason: string }> = [];

  const donorIds = new Set<number>();
  for (const row of rows) {
    const donor = resolveDonor({
      donorId: row.donorId,
      membershipNo: row.membershipNo,
      cnic: row.cnic,
    });
    if (donor) donorIds.add(donor.id);
  }

  // Receipts + their beneficiaries, fetched in two batched queries.
  const receiptRows =
    donorIds.size === 0
      ? []
      : await db
          .select({
            id: donationReceipts.id,
            receiptNo: donationReceipts.receiptNo,
            receiptDate: donationReceipts.receiptDate,
            donorId: donationReceipts.donorId,
            totalAmount: donationReceipts.totalAmount,
            status: donationReceipts.status,
          })
          .from(donationReceipts)
          .where(inArray(donationReceipts.donorId, Array.from(donorIds)))
          .orderBy(desc(donationReceipts.id));

  const receiptsByDonor = new Map<number, typeof receiptRows>();
  const receiptsByNo = new Map<string, (typeof receiptRows)[number]>();
  for (const receipt of receiptRows) {
    const list = receiptsByDonor.get(receipt.donorId) ?? [];
    list.push(receipt);
    receiptsByDonor.set(receipt.donorId, list);
    receiptsByNo.set(receipt.receiptNo.trim().toLowerCase(), receipt);
  }

  const receiptIds = receiptRows.map((receipt) => receipt.id);
  const lineRows =
    receiptIds.length === 0
      ? []
      : await db
          .select({
            receiptId: donationReceiptLines.receiptId,
            doneeId: donationReceiptLines.doneeId,
            category: donationReceiptLines.category,
            doneeName: donees.name,
          })
          .from(donationReceiptLines)
          .leftJoin(donees, eq(donationReceiptLines.doneeId, donees.id))
          .where(inArray(donationReceiptLines.receiptId, receiptIds))
          .orderBy(donationReceiptLines.id);

  const beneficiaryByReceipt = new Map<
    number,
    { doneeId: number | null; doneeName: string; category: string }
  >();
  for (const line of lineRows) {
    if (!beneficiaryByReceipt.has(line.receiptId)) {
      beneficiaryByReceipt.set(line.receiptId, {
        doneeId: line.doneeId,
        doneeName: line.doneeName || "",
        category: line.category || "",
      });
    }
  }

  for (const row of rows) {
    const reference =
      String(row.membershipNo ?? row.donorId ?? row.cnic ?? "").trim() || "(blank)";
    const donor = resolveDonor({
      donorId: row.donorId,
      membershipNo: row.membershipNo,
      cnic: row.cnic,
    });

    if (!donor) {
      unresolved.push({ reference, reason: "No donor with this membership number." });
      continue;
    }

    const explicitReceiptNo = String(row.receiptNo ?? "").trim();
    let receipt =
      (explicitReceiptNo
        ? receiptsByNo.get(explicitReceiptNo.toLowerCase())
        : undefined) ?? undefined;

    if (!receipt) {
      const own = (receiptsByDonor.get(donor.id) ?? []).filter(
        (item) => item.status !== "cancelled"
      );
      receipt = own[0];
      if (explicitReceiptNo && receipt) {
        // Keep the reference the operator typed even when we fall back.
        unresolved.push({
          reference: `${reference} → receipt ${explicitReceiptNo}`,
          reason: `Receipt ${explicitReceiptNo} not found; linked donor without a receipt.`,
        });
      }
    }

    const beneficiary = receipt ? beneficiaryByReceipt.get(receipt.id) : undefined;
    const explicitDoneeId = row.doneeId ? Number(row.doneeId) : null;
    const amount = Number(row.paidAmount ?? receipt?.totalAmount ?? 0);

    lines.push({
      membershipNo: (donor.membershipNo || "").trim() || String(donor.id),
      donorId: donor.id,
      donorName: donor.name,
      receiptId: receipt?.id ?? null,
      receiptNo: receipt?.receiptNo ?? "",
      receiptDate: receipt?.receiptDate ?? "",
      doneeId: explicitDoneeId ?? beneficiary?.doneeId ?? null,
      doneeName: String(row.doneeName ?? "") || beneficiary?.doneeName || "",
      doneeCategory: beneficiary?.category || "",
      paidAmount: Number.isFinite(amount) ? amount : 0,
      programName: String(row.programName ?? ""),
      remarks: String(row.remarks ?? ""),
      instrumentNo: String(row.instrumentNo ?? ""),
      instrumentDate: String(row.instrumentDate ?? ""),
    });
  }

  return { lines, unresolved };
}

/** Chooses the receipt a line points at (used when attaching after upload). */
export async function attachLineReferences(
  lines: ResolvedDisbursementLine[]
): Promise<ResolvedDisbursementLine[]> {
  const missing = lines.filter((line) => !line.receiptId && line.donorId);
  if (missing.length === 0) return lines;

  const donorIds = Array.from(new Set(missing.map((line) => line.donorId)));
  const receipts = await db
    .select({
      id: donationReceipts.id,
      receiptNo: donationReceipts.receiptNo,
      receiptDate: donationReceipts.receiptDate,
      donorId: donationReceipts.donorId,
      totalAmount: donationReceipts.totalAmount,
      status: donationReceipts.status,
    })
    .from(donationReceipts)
    .where(
      and(inArray(donationReceipts.donorId, donorIds), eq(donationReceipts.status, "active"))
    )
    .orderBy(desc(donationReceipts.id));

  const latest = new Map<number, (typeof receipts)[number]>();
  for (const receipt of receipts) {
    if (!latest.has(receipt.donorId)) latest.set(receipt.donorId, receipt);
  }

  return lines.map((line) => {
    if (line.receiptId) return line;
    const receipt = latest.get(line.donorId);
    if (!receipt) return line;
    return {
      ...line,
      receiptId: receipt.id,
      receiptNo: receipt.receiptNo,
      receiptDate: receipt.receiptDate,
    };
  });
}
