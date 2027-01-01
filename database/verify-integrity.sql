-- Read-only checks; any nonzero failure count must be investigated before release.
SELECT 'posted_voucher_unbalanced_or_mismatched_lines' AS check_name, count(*) AS failures
FROM vouchers v
WHERE v.status='posted' AND (
 v.total_debit<>v.total_credit
 OR v.total_debit<>(SELECT coalesce(sum(l.debit),0) FROM voucher_lines l WHERE l.voucher_id=v.id)
 OR v.total_credit<>(SELECT coalesce(sum(l.credit),0) FROM voucher_lines l WHERE l.voucher_id=v.id)
 OR (SELECT count(*) FROM voucher_lines l WHERE l.voucher_id=v.id)<2);
SELECT 'active_receipt_without_matching_posted_voucher' AS check_name,count(*) AS failures
FROM donation_receipts r LEFT JOIN vouchers v ON v.id=r.voucher_id
WHERE r.status='active' AND (v.id IS NULL OR v.status<>'posted' OR v.total_debit<>r.total_amount);
SELECT 'paid_batch_without_matching_posted_voucher' AS check_name,count(*) AS failures
FROM disbursement_batches b LEFT JOIN vouchers v ON v.id=b.voucher_id
WHERE b.status='paid' AND (v.id IS NULL OR v.status<>'posted' OR v.total_debit<>b.total_amount);
SELECT 'paid_batch_line_total_mismatch' AS check_name,count(*) AS failures FROM disbursement_batches b
WHERE b.status='paid' AND b.total_amount<>(SELECT coalesce(sum(l.paid_amount),0) FROM disbursement_lines l WHERE l.batch_id=b.id);
SELECT 'active_receipt_distribution_mismatch' AS check_name,count(*) AS failures FROM donation_receipts r
WHERE r.status='active' AND r.program_amount<>(SELECT coalesce(sum(d.amount),0) FROM donation_distributions d WHERE d.receipt_id=r.id);
SELECT 'posted_payroll_without_matching_voucher' AS check_name,count(*) AS failures
FROM salary_runs r LEFT JOIN vouchers v ON v.id=r.voucher_id
WHERE lower(r.status)='posted' AND (v.id IS NULL OR v.status<>'posted' OR v.total_debit<>r.total_gross);
