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

/**
 * Codes that mean "the database schema is older than the code" — a column,
 * table or function the query needs does not exist yet. On its own this shows
 * up as a useless "failed to fetch" message, so it gets its own guidance.
 */
const SCHEMA_DRIFT_CODES = new Set([
  "42703", // undefined_column
  "42P01", // undefined_table
  "42883", // undefined_function
  "42704", // undefined_object
  "3F000", // invalid_schema_name
]);

const CONSTRAINT_MESSAGES: Record<string, string> = {
  "23505": "This value already exists. Please use a unique value.",
  "23503":
    "This record is linked to other records. Remove or reassign those links first.",
  "23502": "A required field is missing a value.",
  "22001": "A value is too long for its field.",
  "22P02": "A value has the wrong format for its field.",
  "23514": "A value violates a database rule (check constraint).",
};

/** Messages that describe driver/SQL internals and must never reach the UI. */
const INTERNAL_MESSAGE_PATTERNS: RegExp[] = [
  /^failed query/i,
  /^invalid input syntax/i,
  /\bselect\s+[\w"`.,\s*]+from\b/i,
  /\binsert into\b/i,
  /\bupdate\s+[\w".]+\s+set\b/i,
  /\bdelete from\b/i,
  /\bparams:/i,
  /\b(getaddrinfo|econnrefused|enotfound|etimedout|ehostunreach)\b/i,
  /connection terminated/i,
  /timeout expired/i,
  /password authentication failed/i,
  /\bdrizzle\b/i,
  /\bat\s+\S+\.(?:ts|js):\d+/,
];

/** True when the message describes SQL/driver internals rather than a user error. */
function looksInternal(message: string): boolean {
  return INTERNAL_MESSAGE_PATTERNS.some((pattern) => pattern.test(message));
}

const CONNECTION_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EHOSTUNREACH",
  "ETIMEDOUT",
  "ECONNRESET",
  "EPIPE",
  "57P03", // cannot_connect_now
  "08000",
  "08003",
  "08006",
  "08001",
  "08004",
  "28P01", // invalid_password
  "3D000", // invalid_catalog_name (database does not exist)
]);

/** True when the failure is "the database is unreachable/unauthorised". */
export function isConnectionError(err: unknown): boolean {
  const candidates: unknown[] = [err];
  if (err instanceof Error && (err as { cause?: unknown }).cause) {
    candidates.push((err as { cause?: unknown }).cause);
  }

  return candidates.some((candidate) => {
    if (!candidate || typeof candidate !== "object") return false;
    const code = (candidate as { code?: unknown }).code;
    if (typeof code === "string" && CONNECTION_ERROR_CODES.has(code)) return true;
    const message = candidate instanceof Error ? candidate.message : "";
    return /ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|ETIMEDOUT|ECONNRESET|getaddrinfo|connection terminated|timeout expired|password authentication failed|database ".*" does not exist/i.test(
      message
    );
  });
}

function isPostgresError(err: unknown): err is PgError {
  if (!(err instanceof Error)) return false;
  const code = (err as PgError).code;
  return typeof code === "string" && /^[0-9A-Z]{5}$/.test(code);
}

/**
 * Walks the error `cause` chain and returns the first PostgreSQL driver error.
 * Drizzle wraps driver failures in `DrizzleQueryError`, so the SQLSTATE code
 * lives one (or more) levels down — without this walk every database problem
 * degrades to the caller's generic fallback message.
 */
function findPostgresError(err: unknown): PgError | null {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (isPostgresError(current)) return current;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

/** Returns true when the error is a PostgreSQL unique-violation. */
export function isUniqueViolation(err: unknown): boolean {
  return findPostgresError(err)?.code === "23505";
}

/** "column \"mobile\" of relation \"donees\"…" → "donees.mobile" (for the hint). */
function missingObjectName(message: string): string {
  const column = /column "([^"]+)" of relation "([^"]+)"/i.exec(message);
  if (column) return `${column[2]}.${column[1]}`;
  const relation = /relation "([^"]+)" does not exist/i.exec(message);
  if (relation) return relation[1];
  const object = /(?:function|type) "([^"]+)"/i.exec(message);
  if (object) return object[1];
  return "";
}

/** Actionable message for a database that is behind the deployed code. */
function schemaDriftMessage(err: PgError): string {
  const missing = missingObjectName(err.message ?? "");
  const detail = missing ? ` Missing: ${missing}.` : "";
  return (
    "The database schema is out of date, so this screen cannot load." +
    detail +
    " Run \"npx drizzle-kit push\" against the live database (or apply the files in database/patches/), then reload."
  );
}

/**
 * Turns any thrown value into a user-facing message.
 * `fallback` is used for infrastructure errors (connection loss, SQL syntax…).
 */
export function toUserMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;

  // Missing configuration: the message is written for the operator, keep it.
  if (err.name === "DatabaseNotConfiguredError") return err.message;

  // Unreachable database: never echo host/user details, but say what to check.
  if (isConnectionError(err)) {
    return "Cannot reach the database right now. Check that PostgreSQL is running and DATABASE_URL is correct, then try again.";
  }

  const pgError = findPostgresError(err);
  if (pgError) {
    const code = String(pgError.code);
    if (SCHEMA_DRIFT_CODES.has(code)) return schemaDriftMessage(pgError);
    const mapped = CONSTRAINT_MESSAGES[code];
    if (mapped) return mapped;
    if (code === "42501") {
      return "The database user is not allowed to read or change this record. Check its permissions (GRANT) on the database.";
    }
    return fallback;
  }

  // Validation errors raised by our own code carry a readable message; driver
  // and SQL messages are replaced by the caller's fallback.
  const message = err.message?.trim();
  if (message && message.length <= 300 && !looksInternal(message)) return message;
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
