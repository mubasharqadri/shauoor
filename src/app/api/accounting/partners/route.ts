import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  accounts,
  vouchers,
  voucherLines,
  donors,
  donees,
  vendors,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("partners", "view");
  if ("error" in auth) return auth.error;

  const [allAccs, allLines, allDonors, allDonees, allVendors] = await Promise.all([
    db.select().from(accounts),
    db
      .select({
        voucherId: vouchers.id,
        voucherNo: vouchers.voucherNo,
        voucherDate: vouchers.voucherDate,
        voucherType: vouchers.voucherType,
        status: vouchers.status,
        accountId: voucherLines.accountId,
        debit: voucherLines.debit,
        credit: voucherLines.credit,
        narration: voucherLines.narration,
        partnerType: voucherLines.partnerType,
        partnerId: voucherLines.partnerId,
        partnerName: voucherLines.partnerName,
      })
      .from(voucherLines)
      .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id)),
    db.select().from(donors),
    db.select().from(donees),
    db.select().from(vendors),
  ]);

  const activeLines = allLines.filter((l) => l.status !== "cancelled");

  function buildPartnerClass(
    pClass: "donor" | "donee" | "vendor",
    partners: Array<{ id: number; name: string; sub: string; opening?: number }>
  ) {
    const controlAcc = allAccs.find((a) => a.partnerClass === pClass);
    const controlAccId = controlAcc?.id;
    const isDebitControl = controlAcc?.type === "Asset";

    let controlBalance = Number(controlAcc?.openingBalance || 0);
    if (controlAccId) {
      for (const l of activeLines) {
        if (l.accountId === controlAccId) {
          controlBalance += isDebitControl
            ? Number(l.debit) - Number(l.credit)
            : Number(l.credit) - Number(l.debit);
        }
      }
    }

    const partnerLedgers = partners.map((p) => {
      const txns = activeLines.filter(
        (l) => l.partnerType === pClass && l.partnerId === p.id
      );
      const totalDebit = txns.reduce((s, t) => s + Number(t.debit), 0);
      const totalCredit = txns.reduce((s, t) => s + Number(t.credit), 0);
      const controlTxns = txns.filter((t) => t.accountId === controlAccId);
      const subBalance =
        (p.opening || 0) +
        controlTxns.reduce(
          (s, t) =>
            s +
            (isDebitControl
              ? Number(t.debit) - Number(t.credit)
              : Number(t.credit) - Number(t.debit)),
          0
        );
      return {
        id: p.id,
        name: p.name,
        subtitle: p.sub,
        totalDebit,
        totalCredit,
        balance: subBalance,
        transactions: txns,
      };
    });

    const subledgerTotal = partnerLedgers.reduce((s, p) => s + p.balance, 0);
    const difference = controlBalance - subledgerTotal;

    return {
      controlAccount: controlAcc
        ? `${controlAcc.code} — ${controlAcc.name}`
        : "Not Configured",
      controlBalance,
      subledgerTotal,
      difference,
      reconciled: Math.abs(difference) < 0.05,
      partners: partnerLedgers,
    };
  }

  return NextResponse.json({
    donors: buildPartnerClass(
      "donor",
      allDonors.map((d) => ({ id: d.id, name: d.name, sub: d.membershipNo || d.donorType }))
    ),
    donees: buildPartnerClass(
      "donee",
      allDonees.map((d) => ({ id: d.id, name: d.name, sub: `${d.category} · ${d.membershipNo || ""}` }))
    ),
    vendors: buildPartnerClass(
      "vendor",
      allVendors.map((v) => ({
        id: v.id,
        name: v.name,
        sub: v.vendorType,
        opening: Number(v.openingBalance || 0),
      }))
    ),
  });
}
