import { createHash } from "node:crypto";
import { db } from "@/db";
import { financialImportRefs } from "@/db/schema";
import { and,eq } from "drizzle-orm";
export function normalizeImportRef(value:unknown):string {
  const ref=String(value??"").trim().toUpperCase();
  if(!ref||ref.length>120)throw new Error("A stable externalRef (1–120 characters) is required.");
  return ref;
}
function canonical(value:unknown):unknown {
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));
  return value;
}
export function importFingerprint(value:unknown):string {return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");}
/** Caller must hold the financial route's write fence. Recording the reference and posting share its outer transaction. */
export async function priorImport(kind:string,ref:string,fingerprint:string,executor=db){
  const [prior]=await executor.select().from(financialImportRefs).where(and(eq(financialImportRefs.kind,kind),eq(financialImportRefs.externalRef,ref))).limit(1);
  if(prior&&prior.fingerprint!==fingerprint)throw new Error("External reference already imported with different data; review the original record.");
  return prior??null;
}
export async function saveImport(kind:string,ref:string,fingerprint:string,localId:number,localNo:string,executor=db){
  await executor.insert(financialImportRefs).values({kind,externalRef:ref,fingerprint,localId,localNo});
}
