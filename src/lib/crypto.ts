import { createHash, timingSafeEqual } from "node:crypto";

export {
  type ErpTokenPayload,
  type PortalTokenPayload,
  signErpToken,
  verifyErpToken,
  signPortalToken,
  verifyPortalToken,
} from "./jwt";

export function hashPassword(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  if (!password || !hash) return false;
  const actual = Buffer.from(hashPassword(password), "utf8");
  const expected = Buffer.from(hash, "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
