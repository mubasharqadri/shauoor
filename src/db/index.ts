import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool } from "pg";
import * as schema from "./schema";

/**
 * `next build` imports every route module to collect configuration, which must
 * not require a live database. Runtime (including `next start`) still fails
 * fast when DATABASE_URL is missing.
 */
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && !isBuildPhase) {
  throw new Error("DATABASE_URL is required");
}

const isServerless = Boolean(
  process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);

/**
 * Cloud PostgreSQL providers (Neon, Supabase, RDS, Railway) require TLS.
 * Local development (127.0.0.1 / localhost) does not.
 */
function resolveSsl(url: string): false | { rejectUnauthorized: boolean } {
  if (/sslmode=disable/i.test(url)) return false;
  if (/localhost|127\.0\.0\.1|@db:|@postgres:/i.test(url)) return false;
  if (/sslmode=(require|verify-ca|verify-full|prefer)/i.test(url) || isServerless) {
    return { rejectUnauthorized: false };
  }
  return false;
}

/**
 * Creates a dedicated (non-pooled) client. Used for session-scoped work such as
 * advisory locks and executing the bootstrap SQL dump (which changes search_path),
 * so pooled connections used by Drizzle are never affected.
 */
export function createDirectClient(): Client {
  return new Client({
    connectionString: databaseUrl as string,
    ssl: resolveSsl(databaseUrl as string),
    connectionTimeoutMillis: 15_000,
  });
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl ?? "",
    ssl: resolveSsl(databaseUrl ?? ""),
    // Keep serverless function instances light to avoid exhausting connections
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 15_000,
  });

// Reuse one pool per warm runtime instance (dev HMR + serverless warm starts)
globalForDb.__arenaNextJsPostgresqlPool = pool;

export const db = drizzle(pool, { schema });
