import { drizzle } from "drizzle-orm/node-postgres";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { AsyncLocalStorage } from "node:async_hooks";
import { Client, Pool } from "pg";
import * as schema from "./schema";

/**
 * Thrown when a database operation is attempted without `DATABASE_URL`.
 *
 * It is raised lazily (on first query) rather than at import time, so:
 *  - `next build` can import every route module without a live database, and
 *  - a misconfigured deployment answers API calls with a readable JSON error
 *    instead of an empty 500 body (which browsers report as
 *    "Unexpected end of JSON input").
 */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Database is not configured. Set DATABASE_URL in .env (see .env.example) and restart the server."
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

/** True when `DATABASE_URL` is present in the current runtime. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

const isServerless = Boolean(
  process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);

/**
 * Cloud PostgreSQL providers (Neon, Supabase, RDS, Railway) require TLS.
 * Local development (127.0.0.1 / localhost) does not.
 */
export function secureDatabaseUrl(raw:string):string {
  const url=new URL(raw);
  const local=["localhost","127.0.0.1","[::1]","db","postgres"].includes(url.hostname);
  if(!local){
    if(url.searchParams.get("sslmode")==="disable")throw new Error("TLS is required for a remote PostgreSQL database.");
    url.searchParams.delete("uselibpqcompat");
    url.searchParams.set("sslmode","verify-full");
  }
  return url.toString();
}
function requireDatabaseUrl():string {
  const url=process.env.DATABASE_URL?.trim();
  if(!url)throw new DatabaseNotConfiguredError();
  return secureDatabaseUrl(url);
}

/**
 * Creates a dedicated (non-pooled) client. Used for session-scoped work such as
 * advisory locks and executing the bootstrap SQL dump (which changes search_path),
 * so pooled connections used by Drizzle are never affected.
 */
export function createDirectClient(): Client {
  return new Client({
    connectionString: requireDatabaseUrl(),
    connectionTimeoutMillis: 15_000,
  });
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: NodePgDatabase<typeof schema>;
};

function createPool(): Pool {
  const databaseUrl = requireDatabaseUrl();
  const existing = globalForDb.__arenaNextJsPostgresqlPool;
  if (existing) return existing;

  const created = new Pool({
    connectionString: databaseUrl,
    // Keep serverless function instances light to avoid exhausting connections
    max: process.env.DB_POOL_MAX ? Math.max(1,Math.min(10,Number(process.env.DB_POOL_MAX)||3)) : isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 15_000,
  });

  // Reuse one pool per warm runtime instance (dev HMR + serverless warm starts)
  globalForDb.__arenaNextJsPostgresqlPool = created;
  return created;
}

function createDb(): NodePgDatabase<typeof schema> {
  const existing = globalForDb.__arenaNextJsPostgresqlDb;
  if (existing) return existing;

  const created = drizzle(createPool(), { schema });
  globalForDb.__arenaNextJsPostgresqlDb = created;
  return created;
}

/**
 * Both handles below are lazy proxies: importing this module never connects and
 * never throws. The real pool/database is created on first use, so a missing
 * `DATABASE_URL` surfaces inside the calling route's error handling.
 */
function lazyProxy<T extends object>(resolve: () => T): T {
  let instance: T | null = null;
  const get = (): T => (instance ??= resolve());

  return new Proxy({} as T, {
    get(_target, property, receiver) {
      const value = Reflect.get(get(), property, receiver);
      return typeof value === "function" ? value.bind(get()) : value;
    },
    has(_target, property) {
      return Reflect.has(get(), property);
    },
    ownKeys() {
      return Reflect.ownKeys(get());
    },
    getOwnPropertyDescriptor(_target, property) {
      const descriptor = Reflect.getOwnPropertyDescriptor(get(), property);
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
    set(_target, property, value) {
      return Reflect.set(get(), property, value);
    },
  });
}

export const pool: Pool = lazyProxy<Pool>(createPool);

export type DbExecutor = NodePgDatabase<typeof schema> | Parameters<Parameters<NodePgDatabase<typeof schema>["transaction"]>[0]>[0];
const activeTransaction=new AsyncLocalStorage<DbExecutor>();
export function isFinancialTransactionBound(){return !!activeTransaction.getStore();}
export function withDbTransaction<T>(tx:DbExecutor,callback:()=>T):T {return activeTransaction.run(tx,callback);}
export const db:NodePgDatabase<typeof schema>=new Proxy({} as NodePgDatabase<typeof schema>,{
  get(_target,property){
    const executor=activeTransaction.getStore()??createDb();
    const value=Reflect.get(executor,property,executor);
    return typeof value==="function"?value.bind(executor):value;
  }
});
