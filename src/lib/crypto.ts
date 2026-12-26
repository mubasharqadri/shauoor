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
  if (!password || !hash) return false;

  const stored = hash.trim();

  if (stored.startsWith(`${SCRYPT_PREFIX}$`)) {
    const [, saltB64, keyB64] = stored.split("$");
    if (!saltB64 || !keyB64) return false;
    try {
      const expected = Buffer.from(keyB64, "base64");
      const actual = scryptSync(normalise(password), Buffer.from(saltB64, "base64"), expected.length);
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }

  // Legacy branch: unsalted SHA-256 hex digest.
  const actual = Buffer.from(sha256Hex(password), "utf8");
  const expected = Buffer.from(stored.toLowerCase(), "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/** True when a stored hash should be replaced with a freshly salted one. */
export function passwordNeedsRehash(hash: string | null | undefined): boolean {
  return !hash || !hash.trim().startsWith(`${SCRYPT_PREFIX}$`);
}
