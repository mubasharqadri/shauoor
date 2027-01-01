import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // LIMIT 0 validates all required tables/columns without scanning customer data.
    await db.execute(sql`
      select s.id, a.key, f.external_ref, r.purpose, r.admin_share_percent,
             r.admin_share_amount, r.program_amount, d.month_key,
             e.payment_mode, e.bank_name, e.bank_branch, e.bank_account_title, e.bank_account_no,
             p.payment_mode, p.bank_name, p.bank_account_no, p.remarks
      from public.auth_sessions s
      cross join public.auth_attempts a
      cross join public.financial_import_refs f
      cross join public.donation_receipts r
      cross join public.disbursement_lines d
      cross join public.employees e
      cross join public.salary_slips p
      limit 0
    `);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
