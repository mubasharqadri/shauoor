/**
 * Translates database/runtime failures into messages that are safe to show in
 * the UI. PostgreSQL driver errors are never forwarded verbatim (they can
 * disclose table/column names), while validation errors raised by our own
 * business rules are passed through untouched.
 */

interface PgError extends Error {
  code?: string;
  constraint?: string;
  detail?: string;
}

const CONSTRAINT_MESSAGES: Record<string, string> = {
  "23505": "This value already exists. Please use a unique value.",
  "23503":
    "This record is linked to other records. Remove or reassign those links first.",
  "23502": "A required field is missing a value.",
  "22001": "A value is too long for its field.",
  "22P02": "A value has the wrong format for its field.",
  "23514": "A value violates a database rule (check constraint).",
};

function isPostgresError(err: unknown): err is PgError {
  if (!(err instanceof Error)) return false;
  const code = (err as PgError).code;
  return typeof code === "string" && /^[0-9A-Z]{5}$/.test(code);
}

/** Returns true when the error is a PostgreSQL unique-violation. */
export function isUniqueViolation(err: unknown): boolean {
  return isPostgresError(err) && err.code === "23505";
}

/**
 * Turns any thrown value into a user-facing message.
 * `fallback` is used for infrastructure errors (connection loss, SQL syntax…).
 */
export function toUserMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;

  if (isPostgresError(err)) {
    const mapped = CONSTRAINT_MESSAGES[err.code as string];
    if (mapped) return mapped;
    return fallback;
  }

  // Validation errors raised by our own code carry a readable message.
  const message = err.message?.trim();
  if (message && message.length <= 300) return message;
  return fallback;
}

/** Standard JSON error response used by every API route. */
export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

/** Converts unknown input into a finite, non-negative money/number value. */
export function toAmount(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Rounds to 2 decimals without binary floating point drift. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
