import test from "node:test";
import assert from "node:assert/strict";
import { assertBalanced,splitByMonth } from "../src/lib/posting";
import { moneyCents,validDate,validMonth } from "../src/lib/financial-validation";
import { scheduleForLine,buildReceiptDistributions,normalizeReceiptLines,resolveNgoShare } from "../src/lib/receipts";
import { importFingerprint,normalizeImportRef } from "../src/lib/import-reference";
test("voucher balance is exact to the paisa and rejects NaN, ambiguous and sub-paisa lines",()=>{
  assert.deepEqual(assertBalanced([{accountId:1,debit:.3,credit:0},{accountId:2,debit:0,credit:.1},{accountId:3,debit:0,credit:.2}]),{totalDebit:.3,totalCredit:.3});
  for(const amount of [NaN,Infinity,-1,0.001,1.01])assert.throws(()=>assertBalanced([{accountId:1,debit:1,credit:0},{accountId:2,debit:0,credit:amount}]));
  assert.throws(()=>assertBalanced([{accountId:1,debit:1,credit:1},{accountId:2,debit:0,credit:1}]));
  assert.throws(()=>assertBalanced([{accountId:1,debit:1,credit:0,analytical:[{costCenterId:1,percentage:99.99}]},{accountId:2,debit:0,credit:1}]));
  assert.throws(()=>moneyCents("abc"));assert.throws(()=>validDate("2026-02-30"));assert.throws(()=>validMonth("2026-13"));
});
test("donation schedule distributes exact net cents and disallows negative or out-of-period amounts",()=>{
  const share=resolveNgoShare({totalAmount:100.01,adminSharePercent:10,purpose:"Program"});assert.equal(moneyCents(share.adminShare)+moneyCents(share.program),10001);
  const rows=normalizeReceiptLines([{amount:100.01,fromDate:"2027-01-01",toDate:"2027-03-31",months:[{monthKey:"2027-01",amount:25},{monthKey:"2027-02",amount:55},{monthKey:"2027-03",amount:20.01}]}],"2027-01-01",null);
  const d=buildReceiptDistributions({receiptId:1,donorId:1,costCenterId:null,lines:rows,lineIds:[1],adminSharePercent:share.percent,programAmount:share.program});
  assert.equal(d.reduce((s,x)=>s+moneyCents(x.amount),0),moneyCents(share.program));assert.ok(d.every(x=>Number(x.amount)>=0));
  assert.throws(()=>scheduleForLine({amount:10,fromDate:"2027-01-01",toDate:"2027-01-31",months:[{monthKey:"2027-02",amount:10}]}));
  assert.throws(()=>splitByMonth(100,"2000-01-01","2027-01-01"),/60 months/);
});
test("financial references are stable and changed data generates a different fingerprint",()=>{
  assert.equal(normalizeImportRef(" abc "), "ABC");assert.throws(()=>normalizeImportRef(""));
  assert.equal(importFingerprint({a:1,b:2}),importFingerprint({b:2,a:1}));
  assert.notEqual(importFingerprint({a:1}),importFingerprint({a:2}));
});
