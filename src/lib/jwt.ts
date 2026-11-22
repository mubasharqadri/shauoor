import { SignJWT, jwtVerify } from "jose";

const JWT_SECRET_RAW =
  process.env.JWT_SECRET || "shauoor-welfare-society-erp-secret-2026-pk";
const SECRET_KEY = new TextEncoder().encode(JWT_SECRET_RAW);

export interface ErpTokenPayload {
  userId: number;
  email: string;
  fullName: string;
  roleId: number | null;
  roleName: string;
  permissions: string[];
}

export async function signErpToken(payload: ErpTokenPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET_KEY);
}

export async function verifyErpToken(token: string): Promise<ErpTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload as unknown as ErpTokenPayload;
  } catch {
    return null;
  }
}

export interface PortalTokenPayload {
  portalType: "donor" | "volunteer";
  id: number;
  email: string;
  name: string;
}

export async function signPortalToken(payload: PortalTokenPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET_KEY);
}

export async function verifyPortalToken(
  token: string
): Promise<PortalTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload as unknown as PortalTokenPayload;
  } catch {
    return null;
  }
}
