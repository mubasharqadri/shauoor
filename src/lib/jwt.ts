import { SignJWT, jwtVerify } from "jose";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

const ISSUER = "shauoor-erp";
export const SESSION_SECONDS = 12 * 60 * 60;
export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32 || createHash("sha256").update(secret).digest("hex") === "f9e75e5c5c44d1eee1ab0c95ff6f7beb4f9fa2ac55e9edb0264a70b7da3e23fd") {
    throw new Error("JWT_SECRET must be a private random secret of at least 32 characters.");
  }
  return secret;
}
const secretKey = () => new TextEncoder().encode(jwtSecret());
export interface ErpTokenPayload {
  userId: number; email: string; fullName: string; roleId: number | null; roleName: string; permissions: string[];
}
export interface PortalTokenPayload { portalType: "donor" | "volunteer"; id: number; email: string; name: string }
type TokenClaims = { sessionId: string; credentialStamp: string };
export type ErpSessionClaims = ErpTokenPayload & TokenClaims;
export type PortalSessionClaims = PortalTokenPayload & TokenClaims;
export function credentialStamp(hash: string): string {
  return createHmac("sha256", jwtSecret()).update("credential:" + hash, "utf8").digest("base64url");
}
export function credentialMatches(stamp: string, hash: string): boolean {
  const actual = Buffer.from(credentialStamp(hash));
  const supplied = Buffer.from(stamp);
  return actual.length === supplied.length && timingSafeEqual(actual, supplied);
}
export async function signErpToken(payload: ErpTokenPayload, claims: TokenClaims): Promise<string> {
  return new SignJWT({ ...payload, credentialStamp: claims.credentialStamp })
    .setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setAudience("erp").setJti(claims.sessionId).setIssuedAt().setExpirationTime(SESSION_SECONDS + "s").sign(secretKey());
}
export async function verifyErpToken(token: string): Promise<ErpSessionClaims | null> {
  try {
    const { payload: p } = await jwtVerify(token, secretKey(), { algorithms:["HS256"], issuer:ISSUER, audience:"erp", requiredClaims:["iat","exp","jti"] });
    if (!Number.isSafeInteger(p.userId) || Number(p.userId) <= 0 || typeof p.jti !== "string" || typeof p.credentialStamp !== "string") return null;
    return { ...p, sessionId:p.jti, credentialStamp:p.credentialStamp } as unknown as ErpSessionClaims;
  } catch { return null; }
}
export async function signPortalToken(payload: PortalTokenPayload, claims: TokenClaims): Promise<string> {
  return new SignJWT({ ...payload, credentialStamp: claims.credentialStamp })
    .setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setAudience(payload.portalType).setJti(claims.sessionId).setIssuedAt().setExpirationTime(SESSION_SECONDS + "s").sign(secretKey());
}
export async function verifyPortalToken(token: string): Promise<PortalSessionClaims | null> {
  try {
    const { payload: p } = await jwtVerify(token, secretKey(), {algorithms:["HS256"],issuer:ISSUER,audience:["donor","volunteer"],requiredClaims:["iat","exp","jti"]});
    if (!Number.isSafeInteger(p.id) || Number(p.id) <= 0 || (p.portalType !== "donor" && p.portalType !== "volunteer") || p.aud !== p.portalType || typeof p.jti !== "string" || typeof p.credentialStamp !== "string") return null;
    return {...p,sessionId:p.jti,credentialStamp:p.credentialStamp} as unknown as PortalSessionClaims;
  } catch { return null; }
}
