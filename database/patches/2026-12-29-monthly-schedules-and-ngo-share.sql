-- Month-wise release schedules (editable per month) and the NGO operations share.
-- Safe to run more than once on an existing database.

ALTER TABLE donation_receipts
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'Program',
  ADD COLUMN IF NOT EXISTS admin_share_percent numeric(5, 2) NOT NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS admin_share_amount numeric(14, 2) NOT NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS program_amount numeric(14, 2) NOT NULL DEFAULT '0';

-- Existing receipts were 100% programme money.
UPDATE donation_receipts
SET program_amount = total_amount,
    admin_share_amount = '0',
    admin_share_percent = '0'
WHERE program_amount = '0' AND total_amount > '0';

ALTER TABLE disbursement_lines
  ADD COLUMN IF NOT EXISTS month_key text DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_dlines_month ON disbursement_lines (month_key);

-- NGO running-cost income, so programme donations are not inflated by the
-- share kept for overheads.
INSERT INTO accounts (code, name, type, opening_balance, active, is_control, partner_class, description)
SELECT '4030', 'NGO Operations Income', 'Income', '0', true, false, '', 'Donations & admin share for running the society'
WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE code = '4030');
