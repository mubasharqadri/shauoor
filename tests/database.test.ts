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
    assert.deepEqual((await legacy.query("select count(*)::int n, sum(total_debit)::text debit, sum(total_credit)::text credit from public.vouchers")).rows,before);
    assert.equal((await legacy.query<{n:number}>("select count(*)::int n from public.vouchers where total_debit<>total_credit")).rows[0].n,0);
  }finally{await fresh.close();await legacy.close();}
});
