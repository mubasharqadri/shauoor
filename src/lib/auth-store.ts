import { createHmac, randomUUID } from "node:crypto";
import { db } from "@/db";
import { authAttempts, authSessions } from "@/db/schema";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { credentialStamp, jwtSecret, SESSION_SECONDS, signErpToken, signPortalToken, type ErpTokenPayload, type PortalTokenPayload } from "./jwt";

type SessionKind = "erp" | "donor" | "volunteer";
export async function issueErpSession(payload: ErpTokenPayload, hash: string) {
  const sessionId = randomUUID();
  const token = await signErpToken(payload,{sessionId,credentialStamp:credentialStamp(hash)});
  await saveSession(sessionId,"erp",payload.userId);
  return token;
}
export async function issuePortalSession(payload: PortalTokenPayload, hash: string) {
  const sessionId = randomUUID();
  const token = await signPortalToken(payload,{sessionId,credentialStamp:credentialStamp(hash)});
  await saveSession(sessionId,payload.portalType,payload.id);
  return token;
}
async function saveSession(id: string, kind: SessionKind, subjectId: number) {
  const now=new Date();
  await db.delete(authSessions).where(lt(authSessions.expiresAt,now));
  await db.insert(authSessions).values({id,kind,subjectId,expiresAt:new Date(now.getTime()+SESSION_SECONDS*1000)});
}
export async function isSessionActive(id:string,kind:SessionKind,subjectId:number) {
  const [row]=await db.select({id:authSessions.id}).from(authSessions).where(and(eq(authSessions.id,id),eq(authSessions.kind,kind),eq(authSessions.subjectId,subjectId),gt(authSessions.expiresAt,new Date()))).limit(1);
  return !!row;
}
export async function revokeSession(id: string) { await db.delete(authSessions).where(eq(authSessions.id,id)); }

export const AUTH_WINDOW_MS=15*60*1000;
export function authBudgetKey(scope:string, identity:string) {return createHmac("sha256", jwtSecret()).update(scope+":"+identity).digest("base64url");}
/** Persistent counters work across Vercel instances; no clear-text e-mail/IP is stored. */
export async function takeAuthBudget(key:string,limit:number,now=new Date(),executor = db) {
  const expiresAt=new Date(now.getTime()+AUTH_WINDOW_MS);
  const [row]=await executor.insert(authAttempts).values({key,hits:1,expiresAt}).onConflictDoUpdate({
    target:authAttempts.key,
    set:{hits:sql`case when ${authAttempts.expiresAt} <= ${now} then 1 else least(${authAttempts.hits}+1, ${limit+1}) end`,expiresAt:sql`case when ${authAttempts.expiresAt} <= ${now} then ${expiresAt} else ${authAttempts.expiresAt} end`},
  }).returning({hits:authAttempts.hits});
  return row.hits<=limit;
}
export async function checkLoginBudget(req:Request,kind:string,email:string) {
  const accountKey=authBudgetKey("login:"+kind,email);
  // Only Vercel's platform-set source header is trusted. Other hosts use a
  // shared protective bucket unless they configure a dedicated gateway.
  const forwarded=process.env.VERCEL ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : null;
  const sourceKey=authBudgetKey("login-source:"+kind,forwarded||"shared");
  const [account,source]=await Promise.all([takeAuthBudget(accountKey,12),takeAuthBudget(sourceKey,forwarded?120:500)]);
  if(Math.random()<0.02)await db.delete(authAttempts).where(lt(authAttempts.expiresAt,new Date()));
  return {allowed:account&&source,accountKey};
}
export async function clearLoginBudget(key:string) {await db.delete(authAttempts).where(eq(authAttempts.key,key));}
export function loginInput(email:unknown,password:unknown) {
  if(typeof email!=="string"||typeof password!=="string"||password.length<1||password.length>256) return null;
  const normalized=email.trim().toLowerCase();
  if(normalized.length>254||!normalized.includes("@"))return null;
  return {email:normalized,password};
}
export function authCookie(maxAge=SESSION_SECONDS) {
  return {httpOnly:true,sameSite:"lax" as const,secure:process.env.NODE_ENV==="production",path:"/",maxAge};
}
