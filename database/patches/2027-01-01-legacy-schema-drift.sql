-- Additive legacy schema drift repair, verified on the isolated Neon Preview.
-- Do not run against a database until its identity and restorable backup are verified.
-- Historical disbursement rows without receipt_line_id cannot be linked by inference.
BEGIN;
ALTER TABLE public.disbursement_lines ADD COLUMN IF NOT EXISTS month_key text DEFAULT '';
DO $migration$
DECLARE needs_program_backfill boolean;
BEGIN
  SELECT NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema='public' AND table_name='donation_receipts' AND column_name='program_amount'
  ) INTO needs_program_backfill;
  ALTER TABLE public.donation_receipts
    ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'Program',
    ADD COLUMN IF NOT EXISTS admin_share_percent numeric(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS admin_share_amount numeric(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS program_amount numeric(14,2) NOT NULL DEFAULT 0;
  -- Legacy receipts had no operations split. Preserve their original totals.
  IF needs_program_backfill THEN
    UPDATE public.donation_receipts
    SET program_amount=total_amount-admin_share_amount
    WHERE purpose='Program' AND total_amount>=admin_share_amount;
  END IF;
END $migration$;
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS payment_mode text NOT NULL DEFAULT 'cash',
  ADD COLUMN IF NOT EXISTS bank_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS bank_branch text DEFAULT '',
  ADD COLUMN IF NOT EXISTS bank_account_title text DEFAULT '',
  ADD COLUMN IF NOT EXISTS bank_account_no text DEFAULT '';
ALTER TABLE public.salary_slips
  ADD COLUMN IF NOT EXISTS payment_mode text NOT NULL DEFAULT 'cash',
  ADD COLUMN IF NOT EXISTS bank_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS bank_account_no text DEFAULT '',
  ADD COLUMN IF NOT EXISTS remarks text DEFAULT '';
COMMIT;
