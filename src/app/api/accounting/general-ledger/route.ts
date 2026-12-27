import { NextRequest, NextResponse } from "next/server";
import { requireAccess } from "@/lib/access";
import { computeGeneralLedger } from "@/lib/general-ledger";
import { toUserMessage } from "@/lib/api-errors";

/**
 * General Ledger for one account.
 *
 * `GET /api/accounting/general-ledger?accountId=1&from=…&to=…&partnerType=&partnerName=&costCenterId=`
 */
export async function GET(req: NextRequest) {
  const auth = await requireAccess("accounting_reports", "view");
  if ("error" in auth) return auth.error;

  const url = new URL(req.url);
  const accountId = Number(url.searchParams.get("accountId") || 0);
  if (!accountId) {
    return NextResponse.json({ error: "Select an account first." }, { status: 400 });
  }

  try {
    const data = await computeGeneralLedger({
      accountId,
      fromDate: url.searchParams.get("from"),
      toDate: url.searchParams.get("to"),
      partnerType: url.searchParams.get("partnerType"),
      partnerName: url.searchParams.get("partnerName"),
      costCenterId: Number(url.searchParams.get("costCenterId")) || null,
    });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to build the general ledger.") },
      { status: 400 }
    );
  }
}
