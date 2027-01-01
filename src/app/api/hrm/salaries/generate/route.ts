import { moneyCents,validMonth,today } from "@/lib/financial-validation";
import {toUserMessage} from "@/lib/api-errors";
import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  employees,
  taxSlabs,
  employeeLoans,
  employeeAdvances,
  salaryRuns,
  salarySlips,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import { logAudit } from "@/lib/audit";
import { asc, eq, and, inArray } from "drizzle-orm";

function fiscalYear(month:string){const year=Number(month.slice(0,4)),m=Number(month.slice(5,7)),start=m>=7?year:year-1;return start+"-"+String(start+1).slice(-2);}
function calcMonthlyTax(
  monthlyGross: number,
  slabs: Array<{ minIncome: string; maxIncome: string; fixedTax: string; ratePercent: string }>
): number {
  const annualGross = monthlyGross * 12;
  for (const s of slabs) {
    const min = Number(s.minIncome);
    const max = Number(s.maxIncome);
    if (annualGross >= min && annualGross <= max) {
      const baseStart = min > 0 ? min - 1 : 0;
      const annualTax =
        Number(s.fixedTax) +
        (Number(s.ratePercent) / 100) * Math.max(0, annualGross - baseStart);
      return Math.round(annualTax / 12);
    }
  }
  return 0;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("salaries", "view");
  if ("error" in auth) return auth.error;

  const monthKey =
    new URL(req.url).searchParams.get("monthKey") ||
    today().slice(0,7);

  const [allEmps, slabs, activeLoans, approvedAdvs] = await Promise.all([
    db.select().from(employees).orderBy(asc(employees.code)),
    db.select().from(taxSlabs).where(and(eq(taxSlabs.fiscalYear,fiscalYear(validMonth(monthKey))),eq(taxSlabs.active,true))).orderBy(asc(taxSlabs.minIncome)),
    db.select().from(employeeLoans).where(eq(employeeLoans.status, "Active")),
    db.select().from(employeeAdvances).where(eq(employeeAdvances.status, "Approved")),
  ]);

  const activeEmps = allEmps.filter(
    (e) => e.status !== "Resigned" && e.status !== "Terminated"
  );

  const loansByEmployee=new Map<number,typeof activeLoans>();for(const l of activeLoans){const list=loansByEmployee.get(l.employeeId)??[];list.push(l);loansByEmployee.set(l.employeeId,list);}
  const advancesByEmployee=new Map<number,typeof approvedAdvs>();for(const a of approvedAdvs){if(a.monthKey!==monthKey)continue;const list=advancesByEmployee.get(a.employeeId)??[];list.push(a);advancesByEmployee.set(a.employeeId,list);}
  const preview = activeEmps.map((emp) => {
    const basic = Number(emp.salary || 0);
    const allowances = Number(emp.commissionHonor || 0);
    const gross = basic + allowances;
    const tax = calcMonthlyTax(gross, slabs);
    const loanDed = (loansByEmployee.get(emp.id)??[])
      .reduce(
        (s, l) =>
          s + Math.min(Number(l.monthlyDeduction), Number(l.remainingAmount)),
        0
      );
    const advDed = (advancesByEmployee.get(emp.id)??[])
      .reduce((s, a) => s + Number(a.amount), 0);
    const net = Math.max(0, gross - tax - loanDed - advDed);

    return {
      employeeId: emp.id,
      code: emp.code,
      fullName: emp.fullName,
      department: emp.department,
      designation: emp.designation,
      paymentMode: emp.paymentMode === "bank" ? "bank" : "cash",
      bankName: emp.bankName ?? "",
      bankAccountNo: emp.bankAccountNo ?? "",
      basicSalary: basic,
      allowances,
      otherDeductions: 0,
      otherDeductionDesc: "",
      taxAmount: tax,
      loanDeduction: loanDed,
      advanceDeduction: advDed,
      grossSalary: gross,
      netSalary: net,
    };
  });

  return NextResponse.json({ monthKey, preview, slabs });
}

async function POSTHandler(req: NextRequest) {
  const auth = await requireAccess("salaries", "create");
  if ("error" in auth) return auth.error;

  try {
    const { monthKey, lines } = await req.json();
    if (!monthKey || !Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json(
        { error: "Month and employee payroll lines are required." },
        { status: 400 }
      );
    }

    validMonth(monthKey);
    if(lines.length>3000)throw new Error("Maximum 3,000 payroll lines per run.");
    const [prior]=await db.select({id:salaryRuns.id}).from(salaryRuns).where(eq(salaryRuns.monthKey,monthKey)).limit(1);
    if(prior)throw new Error("Payroll already exists for this month. Do not post it twice.");
    const employeeIds=lines.map((line:Record<string,unknown>)=>Number(line.employeeId));
    if(new Set(employeeIds).size!==employeeIds.length||employeeIds.some(id=>!Number.isSafeInteger(id)||id<=0))throw new Error("Each payroll employee must be valid and unique.");
    const [slabs, allEmps] = await Promise.all([
      db.select().from(taxSlabs).where(and(eq(taxSlabs.fiscalYear,fiscalYear(validMonth(monthKey))),eq(taxSlabs.active,true))).orderBy(asc(taxSlabs.minIncome)),
      db
        .select({
          id: employees.id,
          paymentMode: employees.paymentMode,
          status:employees.status,
          bankName: employees.bankName,
          bankAccountNo: employees.bankAccountNo,
        })
        .from(employees).where(inArray(employees.id,employeeIds)),
    ]);

    if(!slabs.length)throw new Error("Configure active tax slabs for fiscal year "+fiscalYear(monthKey)+" before posting payroll.");
    const employeeMap=new Map(allEmps.map(e=>[e.id,e]));
    let totalGross = 0;
    let totalTax = 0;
    let totalDeductions = 0;
    let totalNet = 0;

    const computedLines = lines.map((l: Record<string, unknown>) => {
      const basic = moneyCents(l.basicSalary,"basicSalary")/100;
      const allowances = moneyCents(l.allowances,"allowances")/100;
      const otherDed = moneyCents(l.otherDeductions,"otherDeductions")/100;
      const loanDed = moneyCents(l.loanDeduction,"loanDeduction")/100;
      const advDed = moneyCents(l.advanceDeduction,"advanceDeduction")/100;
      const gross = basic + allowances;
      const tax =
        l.taxAmount !== undefined
          ? moneyCents(l.taxAmount,"Tax amount")/100
          : calcMonthlyTax(gross, slabs);
      const netCents=moneyCents(gross,"Gross salary",true)-moneyCents(tax)-moneyCents(otherDed)-moneyCents(loanDed)-moneyCents(advDed);
      if(netCents<0)throw new Error("Payroll deductions exceed gross salary.");
      const net=netCents/100;

      totalGross += gross;
      totalTax += tax;
      totalDeductions += otherDed + loanDed + advDed;
      totalNet += net;

      const empRecord=employeeMap.get(Number(l.employeeId));
      if(!empRecord||["Resigned","Terminated"].includes(empRecord.status??""))throw new Error("Employee not eligible for payroll.");
      const mode = String(l.paymentMode ?? empRecord?.paymentMode ?? "cash") === "bank" ? "bank" : "cash";
      return {
        employeeId: Number(l.employeeId),
        paymentMode: mode,
        bankName: String(l.bankName ?? empRecord?.bankName ?? ""),
        bankAccountNo: String(l.bankAccountNo ?? empRecord?.bankAccountNo ?? ""),
        basic,
        allowances,
        otherDed,
        otherDedDesc: String(l.otherDeductionDesc || ""),
        tax,
        loanDed,
        advDed,
        gross,
        net,
      };
    });

    // Settle employee-level balances and post exactly the gross, taxes,
    // deductions and actual cash/bank payment. All operations share the write fence.
    const [loanRows,advanceRows]=await Promise.all([
      db.select().from(employeeLoans).where(and(inArray(employeeLoans.employeeId,employeeIds),eq(employeeLoans.status,"Active"))).orderBy(asc(employeeLoans.startDate),asc(employeeLoans.id)),
      db.select().from(employeeAdvances).where(and(inArray(employeeAdvances.employeeId,employeeIds),eq(employeeAdvances.status,"Approved"),eq(employeeAdvances.monthKey,monthKey))),
    ]);
    for(const c of computedLines){
      let remaining=moneyCents(c.loanDed);
      for(const loan of loanRows.filter(l=>l.employeeId===c.employeeId)){
        if(!remaining)break;
        const balance=moneyCents(loan.remainingAmount);
        const take=Math.min(balance,remaining);remaining-=take;
        if(!take)continue;
        await db.update(employeeLoans).set({paidAmount:((moneyCents(loan.paidAmount)+take)/100).toFixed(2),remainingAmount:((balance-take)/100).toFixed(2),status:balance===take?"Settled":"Active"}).where(eq(employeeLoans.id,loan.id));
      }
      if(remaining)throw new Error("Loan deduction exceeds the employee's outstanding loans.");
      const approved=advanceRows.filter(a=>a.employeeId===c.employeeId);
      const advance=moneyCents(c.advDed);
      if(advance>0){
        if(advance!==approved.reduce((sum,a)=>sum+moneyCents(a.amount),0))throw new Error("Advance deduction must match all approved advances for this employee/month.");
        await db.update(employeeAdvances).set({status:"Settled"}).where(inArray(employeeAdvances.id,approved.map(a=>a.id)));
      }
    }
    const totalLoan=computedLines.reduce((s,l)=>s+moneyCents(l.loanDed),0),
      totalAdvance=computedLines.reduce((s,l)=>s+moneyCents(l.advDed),0),
      totalOther=computedLines.reduce((s,l)=>s+moneyCents(l.otherDed),0),
      cash=computedLines.filter(l=>l.paymentMode==="cash").reduce((s,l)=>s+moneyCents(l.net),0),
      bank=computedLines.filter(l=>l.paymentMode==="bank").reduce((s,l)=>s+moneyCents(l.net),0);
    const specs=[{code:"5100",debit:moneyCents(totalGross),credit:0,label:"Gross salaries"},
      {code:"2300",debit:0,credit:moneyCents(totalTax)+totalOther,label:"Payroll tax and other deductions payable"},
      {code:"1200",debit:0,credit:totalAdvance,label:"Staff advance recoveries"},
      {code:"1210",debit:0,credit:totalLoan,label:"Staff loan recoveries"},
      {code:"1000",debit:0,credit:cash,label:"Cash net salary"},
      {code:"1010",debit:0,credit:bank,label:"Bank net salary"}];
    const voucherLines=[];
    for(const spec of specs.filter(s=>s.debit||s.credit)){
      const account=await findAccountByCode(spec.code);
      if(!account)throw new Error("Missing payroll account "+spec.code+". Payroll was not posted.");
      voucherLines.push({accountId:account.id,debit:spec.debit/100,credit:spec.credit/100,narration:spec.label+" "+monthKey});
    }
    const voucher=await createVoucher({voucherType:bank>0?"BPV":"CPV",voucherDate:today(),narration:"Monthly payroll "+monthKey,sourceModule:"salaries",createdBy:auth.user.fullName,lines:voucherLines});

    const [run] = await db
      .insert(salaryRuns)
      .values({
        monthKey,
        monthLabel: monthKey,
        totalGross: totalGross.toFixed(2),
        totalTax: totalTax.toFixed(2),
        totalDeductions: totalDeductions.toFixed(2),
        totalNet: totalNet.toFixed(2),
        employeeCount: computedLines.length,
        status: "Posted",
        voucherId: voucher?.id ?? null,
        createdBy: auth.user.fullName,
      })
      .returning();

    await db.insert(salarySlips).values(computedLines.map(c=>({
        runId: run.id,
        employeeId: c.employeeId,
        basicSalary: c.basic.toFixed(2),
        allowances: c.allowances.toFixed(2),
        otherDeductions: c.otherDed.toFixed(2),
        otherDeductionDesc: c.otherDedDesc,
        taxAmount: c.tax.toFixed(2),
        loanDeduction: c.loanDed.toFixed(2),
        advanceDeduction: c.advDed.toFixed(2),
        grossSalary: c.gross.toFixed(2),
        netSalary: c.net.toFixed(2),
        paymentMode: c.paymentMode,
        bankName: c.bankName,
        bankAccountNo: c.bankAccountNo,
        status: "Paid",
      })));

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "salaries",
      action: "create",
      recordId: String(run.id),
      summary: `Generated Payroll ${monthKey} for ${computedLines.length} employees (Net PKR ${totalNet.toLocaleString()})`,
    });

    return NextResponse.json({ run, voucher }, { status: 201 });
  } catch (err) {
    const msg = toUserMessage(err,"Payroll generation failed");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export const POST=financialRoute(POSTHandler);
