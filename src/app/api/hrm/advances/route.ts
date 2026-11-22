import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employeeAdvances, employees, attendanceLogs } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("advances", "view");
  if ("error" in auth) return auth.error;

  const rows = await db
    .select({
      id: employeeAdvances.id,
      employeeId: employeeAdvances.employeeId,
      employeeName: employees.fullName,
      employeeCode: employees.code,
      employeeSalary: employees.salary,
      employeeStatus: employees.status,
      advanceType: employeeAdvances.advanceType,
      monthKey: employeeAdvances.monthKey,
      amount: employeeAdvances.amount,
      reason: employeeAdvances.reason,
      status: employeeAdvances.status,
      approvedBy: employeeAdvances.approvedBy,
      approvedAt: employeeAdvances.approvedAt,
      voucherId: employeeAdvances.voucherId,
      voucherNo: employeeAdvances.voucherNo,
      createdAt: employeeAdvances.createdAt,
    })
    .from(employeeAdvances)
    .innerJoin(employees, eq(employeeAdvances.employeeId, employees.id))
    .orderBy(desc(employeeAdvances.id));

  return NextResponse.json({ rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("advances", "create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const empId = Number(body.employeeId);
    const amount = Number(body.amount || 0);
    const monthKey = body.monthKey || new Date().toISOString().slice(0, 7);

    const [emp] = await db.select().from(employees).where(eq(employees.id, empId)).limit(1);
    if (!emp) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    const monthlySalary = Number(emp.salary || 0);
    if (amount <= 0) {
      return NextResponse.json({ error: "Advance amount must be positive." }, { status: 400 });
    }
    if (amount > monthlySalary) {
      return NextResponse.json(
        {
          error: `Policy violation: Advance (PKR ${amount.toLocaleString()}) cannot exceed monthly salary (PKR ${monthlySalary.toLocaleString()}).`,
        },
        { status: 400 }
      );
    }

    // After 15th of the month -> max 50% of salary
    const dayOfMonth = new Date().getDate();
    if (dayOfMonth > 15 && amount > monthlySalary * 0.5) {
      return NextResponse.json(
        {
          error: `Policy violation: After the 15th of the month, advance cannot exceed 50% of salary (Max PKR ${(monthlySalary * 0.5).toLocaleString()}).`,
        },
        { status: 400 }
      );
    }

    // During probation -> limited to pro-rata attended days
    if (emp.status === "Probation") {
      const att = await db
        .select()
        .from(attendanceLogs)
        .where(eq(attendanceLogs.employeeId, empId));
      const monthAtt = att.filter(
        (a) => a.date.startsWith(monthKey) && (a.status === "Present" || a.status === "Late")
      ).length;
      const attendedDays = Math.max(1, monthAtt);
      const proRataMax = Math.round((monthlySalary / 30) * attendedDays);
      if (amount > proRataMax) {
        return NextResponse.json(
          {
            error: `Policy violation: Employee is on Probation (${attendedDays} attended day(s) this month). Max pro-rata advance allowed is PKR ${proRataMax.toLocaleString()}.`,
          },
          { status: 400 }
        );
      }
    }

    const [created] = await db
      .insert(employeeAdvances)
      .values({
        employeeId: empId,
        advanceType: body.advanceType || "Advance for the month",
        monthKey,
        amount: amount.toFixed(2),
        reason: body.reason || "",
        status: "Pending",
      })
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "advances",
      action: "create",
      recordId: String(created.id),
      summary: `Created Advance request for ${emp.fullName}: PKR ${amount}`,
    });

    return NextResponse.json({ row: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create advance";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
