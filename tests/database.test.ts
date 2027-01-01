import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import * as schema from "../src/db/schema";
import {takeAuthBudget,AUTH_WINDOW_MS} from "../src/lib/auth-store";
import {priorImport,saveImport} from "../src/lib/import-reference";
import type {db as nodeDb} from "../src/db";
test("new blank baseline and legacy dump upgrade are executable; legacy patch is non-destructive and rerunnable",async()=>{
  const fresh=new PGlite(), legacy=new PGlite();
  try{
    await fresh.exec(readFileSync("database/baseline/0000_initial.sql","utf8"));
    const executor=drizzle(fresh,{schema}) as unknown as typeof nodeDb;
    const now=new Date("2027-01-01T00:00:00Z");
    assert.equal(await takeAuthBudget("qa",2,now,executor),true);
    assert.equal(await takeAuthBudget("qa",2,now,executor),true);
    assert.equal(await takeAuthBudget("qa",2,now,executor),false);
    assert.equal(await takeAuthBudget("qa",2,new Date(now.getTime()+AUTH_WINDOW_MS+1),executor),true);
    await saveImport("receipt","A","fingerprint",1,"RCP-1",executor);assert.equal((await priorImport("receipt","A","fingerprint",executor))?.localNo,"RCP-1");
    await assert.rejects(()=>priorImport("receipt","A","changed",executor),/different data/);
    await legacy.exec(readFileSync("database/shauoor_ngo_complete.sql","utf8"));
    const before=(await legacy.query("select count(*)::int n, sum(total_debit)::text debit, sum(total_credit)::text credit from public.vouchers")).rows;
    const patch=readFileSync("database/patches/2027-01-01-auth-hardening.sql","utf8");
    await legacy.exec(patch);await legacy.exec(patch);
    // Simulate the older Neon clone (all fourteen columns were absent).
    await legacy.exec(`
      ALTER TABLE public.disbursement_lines DROP COLUMN IF EXISTS month_key;
      ALTER TABLE public.donation_receipts DROP COLUMN IF EXISTS purpose, DROP COLUMN IF EXISTS admin_share_percent,
        DROP COLUMN IF EXISTS admin_share_amount, DROP COLUMN IF EXISTS program_amount;
      ALTER TABLE public.employees DROP COLUMN IF EXISTS payment_mode, DROP COLUMN IF EXISTS bank_name,
        DROP COLUMN IF EXISTS bank_branch, DROP COLUMN IF EXISTS bank_account_title, DROP COLUMN IF EXISTS bank_account_no;
      ALTER TABLE public.salary_slips DROP COLUMN IF EXISTS payment_mode, DROP COLUMN IF EXISTS bank_name,
        DROP COLUMN IF EXISTS bank_account_no, DROP COLUMN IF EXISTS remarks;
    `);
    const receiptsBefore=(await legacy.query("SELECT count(*)::int n,sum(total_amount)::text total FROM public.donation_receipts")).rows;
    const drift=readFileSync("database/patches/2027-01-01-legacy-schema-drift.sql","utf8");
    await legacy.exec(drift);await legacy.exec(drift);
    assert.deepEqual((await legacy.query("SELECT count(*)::int n,sum(total_amount)::text total FROM public.donation_receipts")).rows,receiptsBefore);
    assert.equal((await legacy.query<{n:number}>("SELECT count(*)::int n FROM public.donation_receipts WHERE purpose='Program' AND program_amount<>total_amount")).rows[0].n,0);
    await legacy.query("SELECT month_key FROM public.disbursement_lines LIMIT 0");
    await legacy.query("SELECT payment_mode,bank_name,bank_branch,bank_account_title,bank_account_no FROM public.employees LIMIT 0");
    await legacy.query("SELECT payment_mode,bank_name,bank_account_no,remarks FROM public.salary_slips LIMIT 0");
    assert.deepEqual((await legacy.query("select count(*)::int n, sum(total_debit)::text debit, sum(total_credit)::text credit from public.vouchers")).rows,before);
    assert.equal((await legacy.query<{n:number}>("select count(*)::int n from public.vouchers where total_debit<>total_credit")).rows[0].n,0);
  }finally{await fresh.close();await legacy.close();}
});
