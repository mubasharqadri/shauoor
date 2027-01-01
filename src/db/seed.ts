import { pool, DatabaseNotConfiguredError, isDatabaseConfigured } from "./index";

/**
 * HTTP requests never create schema, import demo data, or mutate credentials.
 * Provision new databases explicitly via `npm run db:provision`.
 */
let readiness:Promise<void>|null=null;
export async function ensureSeeded():Promise<void> {
  if(!isDatabaseConfigured())throw new DatabaseNotConfiguredError();
  if(!readiness)readiness=(async()=>{
    const {rows}=await pool.query<{companies:string|null;users:string|null}>("select to_regclass('public.companies')::text companies,to_regclass('public.users')::text users");
    if(!rows[0]?.companies||!rows[0]?.users)throw new Error("Database is not provisioned. Ask the administrator to run db:provision against an empty database.");
  })().catch(err=>{readiness=null;throw err;});
  await readiness;
}
