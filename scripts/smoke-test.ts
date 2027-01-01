/** Isolated actual Next.js HTTP smoke test. Never reads the user's DATABASE_URL. */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { hashPassword } from "../src/lib/crypto";
const db=new PGlite();
let server:PGLiteSocketServer|undefined,app:ReturnType<typeof spawn>|undefined;
const port=3198, base="http://127.0.0.1:"+port;
const pw=randomBytes(18).toString("hex");
const secret=randomBytes(48).toString("hex");
let cookie="";
function out(s:string){console.log("PASS "+s);}
async function request(path:string,method="GET",body?:unknown,auth=cookie,headers:Record<string,string>={}){
  const response=await fetch(base+path,{method,headers:{...(auth?{Cookie:auth}:{}),...(body!==undefined?{"Content-Type":"application/json"}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  let result:Record<string,any>;
  try{result=await response.json();}catch{throw new Error(path+" returned non-JSON "+response.status);}
  return {response,result};
}
async function expect(path:string,status:number,method="GET",body?:unknown,auth=cookie,headers:Record<string,string>={}){
  const r=await request(path,method,body,auth,headers);
  assert.equal(r.response.status,status,path+" "+JSON.stringify(r.result).slice(0,300));return r.result;
}
async function main(){
  await db.exec(readFileSync("database/baseline/0000_initial.sql","utf8"));
  await db.exec(`insert into companies(name) values('Isolated QA Foundation');
  insert into roles(name,permissions,is_system) values('Super Admin','["*"]',true),('Viewer','["dashboard.view"]',false);
  insert into donors(name,membership_no,donor_type) values('QA Donor','QA-D1','Individual'),('Other donor','QA-D2','Individual');
  insert into donees(name,category) values('QA Beneficiary','Orphan'),('Other beneficiary','General');
  insert into accounts(code,name,type) values ('1000','Cash','Asset'),('1010','Bank','Asset'),('4000','Donation','Income'),('4010','Zakat','Income'),('4030','Operations','Income'),('5000','Welfare','Expense'),('5100','Salary','Expense'),('2300','Payroll deductions','Liability'),('1200','Advance','Asset'),('1210','Loan','Asset');
  insert into employees(code,full_name,designation,department,date_of_joining,salary,status,payment_mode) values('QA-01','QA Employee','Staff','QA','2026-01-01',50000,'Active','bank');
  insert into tax_slabs(fiscal_year,min_income,max_income,fixed_tax,rate_percent,active) values('2026-27',0,999999999,0,0,true);`);
  for (const [email,role] of [["qa-admin@example.invalid",1],["qa-view@example.invalid",2]] as const)await db.query("insert into users(full_name,email,password_hash,role_id) values($1,$2,$3,$4)",["QA "+role,email,hashPassword(pw),role]);
  await db.query("update donors set portal_email=$1,password_hash=$2,portal_active=true where id=1",["qa-donor@example.invalid",hashPassword(pw)]);
  server=new PGLiteSocketServer({db,host:"127.0.0.1",port:0,maxConnections:1});
  await server.start();
  const conn=server.getServerConn();
  const dbUrl=conn.startsWith("postgres")?conn:"postgresql://postgres:postgres@"+conn+"/postgres?sslmode=disable";
  app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...process.env,DATABASE_URL:dbUrl,JWT_SECRET:secret,DB_POOL_MAX:"1",VERCEL:"",NETLIFY:"",NODE_ENV:"production"},stdio:["ignore","pipe","pipe"]});
  app.stdout?.on("data",d=>process.stdout.write(d));app.stderr?.on("data",d=>process.stderr.write(d));
  let ready=false;
  for(let i=0;i<70;i++){try{const r=await fetch(base+"/api/health");if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,300));}
  assert.ok(ready,"Isolated HTTP application did not start");
  await expect("/api/accounting/vouchers",401,"GET",undefined,"");
  await expect("/api/auth/login",403,"POST",{email:"qa-admin@example.invalid",password:pw},"",{Origin:"https://evil.example","Sec-Fetch-Site":"cross-site"});
  const login=await request("/api/auth/login","POST",{email:"qa-admin@example.invalid",password:pw},"");
  assert.equal(login.response.status,200,JSON.stringify(login.result));const setCookie=login.response.headers.get("set-cookie")||"";
  assert.ok(setCookie.includes("HttpOnly")&&setCookie.includes("Secure"));cookie=setCookie.split(";")[0];
  await expect("/api/auth/me",200);
  const viewer=await request("/api/auth/login","POST",{email:"qa-view@example.invalid",password:pw},"");
  const lowCookie=(viewer.response.headers.get("set-cookie")||"").split(";")[0];
  await expect("/api/accounting/vouchers",403,"GET",undefined,lowCookie);out("login, secure cookie, unauthorized/forbidden and CSRF");
  const voucher=await expect("/api/accounting/vouchers",201,"POST",{voucherType:"JV",voucherDate:"2026-12-30",narration:"QA balanced",lines:[{accountId:1,debit:10.01,credit:0},{accountId:3,debit:0,credit:10.01}]});
  assert.match(voucher.row.voucherNo,/JV-2026-/);
  await expect("/api/accounting/vouchers",400,"POST",{voucherType:"JV",voucherDate:"2026-12-30",lines:[{accountId:1,debit:1,credit:0},{accountId:3,debit:0,credit:0.99}]});
  const importRows=[{externalRef:"QA-V1",voucherNo:voucher.row.voucherNo,voucherType:"JV",voucherDate:"2026-12-30",narration:"QA import",accountCode:"1000",debit:4,credit:0},{externalRef:"QA-V1",voucherNo:voucher.row.voucherNo,voucherType:"JV",voucherDate:"2026-12-30",narration:"QA import",accountCode:"4000",debit:0,credit:4}];
  const first=await expect("/api/accounting/vouchers",201,"POST",{importRows});assert.notEqual(first.rows[0].voucherNo,voucher.row.voucherNo);
  const retry=await expect("/api/accounting/vouchers",201,"POST",{importRows});assert.equal(retry.rows.length,0);out("exact balance, date numbering, conflict renumber and idempotent voucher retry");
  const receiptPayload={donorId:1,receiptDate:"2027-01-01",donationDate:"2027-01-01",voucherType:"BRV",purpose:"Program",adminSharePercent:10,lines:[{doneeId:1,amount:1000,fromDate:"2027-01-01",toDate:"2027-01-31"}]};
  const receipt=await expect("/api/donations/receipts",201,"POST",receiptPayload);
  assert.ok(receipt.row.voucherId);
  const receiptId=receipt.row.id;
  await expect("/api/accounting/vouchers/"+receipt.row.voucherId,409,"PATCH",{action:"cancel"});
  const before=(await db.query<{n:number}>("select count(*)::int n from donation_receipts")).rows[0].n;
  // Fail closed on unavailable bank account; ensure no partial receipt remains.
  await db.exec("update accounts set active=false where code='1010'");
  await expect("/api/donations/receipts",400,"POST",receiptPayload);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from donation_receipts")).rows[0].n,before);
  await db.exec("update accounts set active=true where code='1010'");
  const receiptImport=[{externalRef:"QA-R2",receiptNo:"QA-RCP-2",donorId:1,receiptDate:"2027-01-01",donationDate:"2027-01-01",voucherType:"BRV",purpose:"Program",doneeId:1,amount:100,fromDate:"2027-01-01",toDate:"2027-01-31"}];
  const ri=await expect("/api/donations/receipts",201,"POST",{importRows:receiptImport});assert.equal(ri.voucherCount,1);
  const rr=await expect("/api/donations/receipts",201,"POST",{importRows:receiptImport});assert.equal(rr.count,0);out("receipt + voucher atomic; rollback missing ledger; CSV retry");
  const payment=await expect("/api/donations/disbursements",201,"POST",{batchDate:"2027-01-02",voucherType:"BPV",title:"QA payment",lines:[{receiptId,receiptNo:receipt.row.receiptNo,donorId:1,doneeId:1,monthKey:"2027-01",paidAmount:100}]});
  await expect("/api/donations/disbursements/"+payment.row.id,200,"PATCH",{action:"approve"});
  const paid=await expect("/api/donations/disbursements/"+payment.row.id,200,"PATCH",{action:"pay"});assert.ok(paid.row.voucherId);assert.equal(paid.row.status,"paid");
  await expect("/api/donations/disbursements/"+payment.row.id,400,"PATCH",{action:"pay"});
  await expect("/api/donations/receipts/"+receiptId,409,"PATCH",{action:"cancel"});out("disbursement approval/payment, no double pay, linked receipt protected");
  const loan=await expect("/api/hrm/loans",201,"POST",{employeeId:1,amount:6000,installments:6,startDate:"2027-01-01"});assert.ok(loan.row.voucherId);
  const payroll=await expect("/api/hrm/salaries/generate",201,"POST",{monthKey:"2027-01",lines:[{employeeId:1,basicSalary:50000,allowances:0,otherDeductions:100,taxAmount:500,loanDeduction:1000,advanceDeduction:0,paymentMode:"bank"}]});
  assert.equal(payroll.run.totalNet,"48400.00");assert.ok(payroll.voucher.id);
  await expect("/api/hrm/salaries/generate",400,"POST",{monthKey:"2027-01",lines:[{employeeId:1,basicSalary:50000}]});
  assert.equal((await db.query<{remaining_amount:string}>("select remaining_amount from employee_loans where id=$1",[loan.row.id])).rows[0].remaining_amount,"5000.00");out("payroll exact net, loan recovery, duplicate month rejected");
  for(const path of ["/api/dashboard","/api/donations/donors","/api/donations/donees","/api/donations/donors/next-membership","/api/donations/donees/next-membership","/api/donations/receipts","/api/donations/disbursements","/api/accounting/accounts","/api/accounting/vouchers","/api/accounting/reports","/api/accounting/general-ledger?accountId=1","/api/hrm/employees","/api/hrm/salaries","/api/hrm/loans","/api/hrm/advances","/api/hrm/reports","/api/crm/campaigns","/api/crm/leads","/api/field/missions","/api/setup/companies","/api/database/backup","/api/public/home","/api/public/transparency","/api/public/about","/api/public/stories","/api/public/campaigns","/api/public/missions"]){
    await expect(path,200);
  }
  out("27 dashboard, master, financial report, HR, CRM, field and public read endpoints");
  const donorLogin=await request("/api/portal/donor/login","POST",{email:"qa-donor@example.invalid",password:pw},"");
  assert.equal(donorLogin.response.status,200);
  const dCookie=(donorLogin.response.headers.get("set-cookie")||"").split(";")[0];
  const donorDash=await expect("/api/portal/donor/dashboard",200,"GET",undefined,dCookie);
  assert.ok(!JSON.stringify(donorDash.supportedDonees).includes("cnic"));
  await db.exec("update donors set portal_active=false where id=1");
  await expect("/api/portal/donor/dashboard",401,"GET",undefined,dCookie);
  const vol=await request("/api/portal/volunteer/register","POST",{email:"qa-volunteer@example.invalid",password:pw,fullName:"QA Volunteer"},"");
  assert.equal(vol.response.status,201,JSON.stringify(vol.result));
  const vCookie=(vol.response.headers.get("set-cookie")||"").split(";")[0];
  await expect("/api/portal/volunteer/dashboard",200,"GET",undefined,vCookie);
  await expect("/api/portal/volunteer/dashboard",403,"POST",{missionId:999},vCookie);
  await db.exec("update volunteers set active=false");
  await expect("/api/portal/volunteer/dashboard",401,"GET",undefined,vCookie);
  out("donor/volunteer portal sessions, privacy and deactivation enforcement");
  const integrity=(await db.query<{n:number}>(`select count(*)::int n from vouchers v where v.status='posted' and (v.total_debit<>v.total_credit or v.total_debit<>(select coalesce(sum(debit),0) from voucher_lines l where l.voucher_id=v.id) or v.total_credit<>(select coalesce(sum(credit),0) from voucher_lines l where l.voucher_id=v.id))`)).rows[0].n;
  assert.equal(integrity,0);
  await expect("/api/database/backup?download=sql",400);
  await expect("/api/database/backup?download=json",403,"GET",undefined,lowCookie);
  const exported=await expect("/api/database/backup?download=json",200);assert.ok(!JSON.stringify(exported).includes("password_hash"));
  await expect("/api/auth/logout",200,"POST",{});
  await expect("/api/auth/me",401);
  out("all posted voucher headers/lines reconcile, redacted export, logout revocation");
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  if(app){app.kill("SIGTERM");await new Promise(r=>setTimeout(r,500));}
  if(server)await server.stop();
  await db.close();
});
