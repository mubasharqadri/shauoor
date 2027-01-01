import { db, withDbTransaction } from "@/db";
import { getSessionUser } from "@/lib/access";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { toUserMessage } from "./api-errors";
class RollbackResponse extends Error {constructor(readonly response:Response){super("route rejected");}}
/**
 * Shared financial write fence. Receipt, payout, payroll and voucher mutations
 * run in one database transaction, including linked records and audit rows.
 * Nested posting transactions are savepoints. A returned 4xx/5xx rolls back.
 * Serializing financial mutations prevents double-pay/repost/deduction races.
 */
export function financialRoute<A extends unknown[]>(handler:(...args:A)=>Promise<Response>) {
  return async (...args:A):Promise<Response>=>{
    try{
      if(!(await getSessionUser()))return NextResponse.json({error:"Authentication required."},{status:401});
      return await db.transaction(async tx=>{
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('shauoor-financial-write-v1'))`);
        const response=await withDbTransaction(tx,()=>handler(...args));
        if(!response.ok)throw new RollbackResponse(response);
        return response;
      });
    }catch(err){
      if(err instanceof RollbackResponse)return err.response;
      return NextResponse.json({error:toUserMessage(err,"The financial operation was rolled back. Please retry.")},{status:400});
    }
  };
}
