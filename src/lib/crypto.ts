import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export {
  type ErpTokenPayload,
  type PortalTokenPayload,
  signErpToken,
  verifyErpToken,
  signPortalToken,
  verifyPortalToken,
} from "./jwt";

/**
 * Password hashing.
 *
 * Current format: `scrypt$<salt-b64>$<key-b64>` — a random 16-byte salt per
 * password with scrypt (N=16384, r=8, p=1, 64-byte key). Salting means two users
 * with the same password never share a digest and pre-computed rainbow tables
 * are useless.
 *
 * Legacy unsalted SHA-256 hex digests (older installs and the demo SQL dump)
 * are still accepted by `verifyPassword`, and `passwordNeedsRehash` lets the
 * login routes transparently upgrade them on the next successful sign-in.
 */

const SCRYPT_PREFIX = "scrypt";
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

/** Normalises Unicode so visually identical passwords hash identically. */
function normalise(password: string): string {
  return password.normalize("NFKC");
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES);
  const derived = scryptSync(normalise(password), salt, KEY_LENGTH);
  return `${SCRYPT_PREFIX}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export function verifyPassword(password: string, hash: string): boolean {
  if (typeof password !== "string" || !password || password.length > 256 || typeof hash !== "string" || !hash) return false;

  const stored = hash.trim();

  if (stored.startsWith(`${SCRYPT_PREFIX}$`)) {
    const parts = stored.split("$");
    const [, saltB64, keyB64] = parts;
    if (parts.length !== 3 || !saltB64 || !keyB64) return false;
    try {
      const expected = Buffer.from(keyB64, "base64");
      const salt = Buffer.from(saltB64, "base64");
      if (expected.length !== KEY_LENGTH || salt.length !== SALT_BYTES) return false;
      const actual = scryptSync(normalise(password), salt, KEY_LENGTH);
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }

  // Legacy branch: unsalted SHA-256 hex digest.
  if (!/^[a-f0-9]{64}$/i.test(stored)) return false;
  const actual = Buffer.from(sha256Hex(password), "utf8");
  const expected = Buffer.from(stored.toLowerCase(), "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/** True when a stored hash should be replaced with a freshly salted one. */
export function passwordNeedsRehash(hash: string | null | undefined): boolean {
  return !hash || !hash.trim().startsWith(`${SCRYPT_PREFIX}$`);
}

// One-way denylist digests: never publish former demo passwords.
const OLD_DEMO_PASSWORD_HASHES=new Set(["240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9", "2159157cf71913278f89c4a16bd7462481e41463ea0f8444523cd1c6887d1e4e", "070a3b5e8d4bd5c46acccb91c9c54614c0cd649e78c4c4719e3a64270bae5ddf", "da66e96b63b0fa81900f3eeeb289e2814425612d1a77cdb94c188699555800b1", "0df8b21212b360c2862c2cce12a4f3d883f13acdc4b59f43cf5b2fcfd2c30954", "b6a1283385dd04a8a5724dfd3fc1779ef1c08d752c65db1bdd634a3034a3ca00", "10176e7b7b24d317acfcf8d2064cfd2f24e154f7b5a96603077d5ef813d6a6b6"]);
export function isLegacyDemoPassword(value:string){return OLD_DEMO_PASSWORD_HASHES.has(sha256Hex(value.toLowerCase()));}
export function validateNewPassword(value:unknown):string {
  if(typeof value!=="string"||value.length<12||value.length>128||isLegacyDemoPassword(value))throw new Error("Choose a unique password of 12–128 characters.");
  return value;
}
