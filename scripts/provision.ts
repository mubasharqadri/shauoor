import "dotenv/config";
import { createDirectClient } from "../src/db";
import { hashPassword, validateNewPassword } from "../src/lib/crypto";
import { jwtSecret } from "../src/lib/jwt";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

async function main() {
  jwtSecret();
  const mode=process.argv[2];
  if(!["--demo","--live","--reset-admin"].includes(mode))throw new Error("Choose --demo, --live or --reset-admin.");
  const email=process.env.SHAUOOR_ADMIN_EMAIL?.trim().toLowerCase()||"admin@shauoor.org";
  const password=validateNewPassword(process.env.SHAUOOR_ADMIN_PASSWORD);
  const target=process.env.SHAUOOR_CONFIRM_DATABASE?.trim();
  if(!target)throw new Error("Set SHAUOOR_CONFIRM_DATABASE to the exact disposable/new database name (or the existing database for an authorized password reset).");
  const client=createDirectClient();
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("select pg_advisory_xact_lock(482917301)");
    const {rows:[info]}=await client.query("select current_database() name");
    if(info.name!==target)throw new Error("Database name does not match SHAUOOR_CONFIRM_DATABASE.");
    if(mode==="--reset-admin") {
      const {rows}=await client.query("select u.id from public.users u join public.roles r on r.id=u.role_id where lower(u.email)=$1 and u.active and r.permissions @> '[\"*\"]'::jsonb",[email]);
      if(rows.length!==1)throw new Error("Exactly one active super-administrator must match the specified email.");
      await client.query("update public.users set password_hash=$1 where id=$2",[hashPassword(password),rows[0].id]);
    } else {
      // Never run the historical demo dump against any nonempty schema.
      const {rows:[existing]}=await client.query("select count(*)::int n from information_schema.tables where table_schema='public'");
      if(existing.n!==0)throw new Error("Provisioning requires a completely empty public schema. No existing records were changed.");
      if(mode==="--demo") {
        const demo=await readFile("database/shauoor_ngo_complete.sql","utf8");
        await client.query(demo);
        // The immutable historical demo dump predates this additive patch.
        const patch=await readFile("database/patches/2027-01-01-auth-hardening.sql","utf8");
        await client.query(patch.replace(/^BEGIN;\s*$/m,"").replace(/^COMMIT;\s*$/m,""));
        const driftPatch=await readFile("database/patches/2027-01-01-legacy-schema-drift.sql","utf8");
        await client.query(driftPatch.replace(/^BEGIN;\s*$/m,"").replace(/^COMMIT;\s*$/m,""));
        await client.query("SET LOCAL search_path TO public");
        await client.query("insert into accounts(code,name,type) values('4030','NGO Operations Income','Income') on conflict(code) do nothing");
        const admin=await client.query("select u.id from users u join roles r on r.id=u.role_id where r.permissions @> '[\"*\"]'::jsonb order by u.id limit 1");
        if(admin.rows.length!==1)throw new Error("Seeded admin role missing.");
        const unavailable=hashPassword(randomBytes(48).toString("hex"));
        await client.query("update users set password_hash=$1,active=false",[unavailable]);
        await client.query("update users set email=$1,password_hash=$2,active=true where id=$3",[email,hashPassword(password),admin.rows[0].id]);
        await client.query("update donors set password_hash='',portal_active=false");
        await client.query("update volunteers set password_hash=$1,active=false",[unavailable]);
      } else {
        const baseline=await readFile("database/baseline/0000_initial.sql","utf8");
        await client.query(baseline);
        const name=process.env.SHAUOOR_COMPANY_NAME?.trim();
        if(!name)throw new Error("Set SHAUOOR_COMPANY_NAME for live provisioning.");
        await client.query("insert into companies(name) values($1)",[name]);
        const role=await client.query("insert into roles(name,description,permissions,is_system) values('Super Admin','Full ERP administration','[\"*\"]'::jsonb,true) returning id");
        await client.query("insert into users(full_name,email,password_hash,role_id,active) values($1,$2,$3,$4,true)",["Administrator",email,hashPassword(password),role.rows[0].id]);
        await client.query(`insert into accounts(code,name,type) values
          ('1000','Cash in Hand','Asset'),('1010','Bank','Asset'),('1200','Employee Advances','Asset'),('1210','Employee Loans','Asset'),
          ('2300','Income Tax Payable','Liability'),('4000','General Donations','Income'),('4010','Zakat Donations','Income'),
          ('4030','NGO Operations Income','Income'),('5000','Welfare Relief Expense','Expense'),('5100','Salary Expense','Expense')`);
      }
    }
    await client.query("COMMIT");
    console.log(mode==="--reset-admin"?"Administrator credential updated successfully.":"New database provisioned successfully.");
  }catch(err){await client.query("ROLLBACK").catch(()=>{});throw err;}finally{await client.end();}
}
main().catch(err=>{console.error(err instanceof Error&&!/failed query|password authentication|postgresql:\/\//i.test(err.message)?err.message:"Provisioning failed; check the database and its configuration.");process.exitCode=1;});
