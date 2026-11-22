import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  donors,
  donees,
  employees,
  accounts,
  costCenters,
  countries,
  cities,
  campaigns,
  leads,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = await requireAccess("database", "import");
  if ("error" in auth) return auth.error;

  try {
    const { target, rows } = await req.json();
    if (!target || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { error: "Target table and non-empty rows array are required." },
        { status: 400 }
      );
    }

    let count = 0;
    for (const r of rows) {
      switch (target) {
        case "donors":
          await db.insert(donors).values({
            name: String(r.name || "Unnamed Donor"),
            donorType: String(r.donorType || "Individual"),
            mobile: String(r.mobile || ""),
            email: String(r.email || ""),
            membershipNo: String(r.membershipNo || `IMP-${Date.now()}-${count}`),
          });
          count++;
          break;
        case "donees":
          await db.insert(donees).values({
            name: String(r.name || "Unnamed Donee"),
            doneeType: String(r.doneeType || "Family"),
            category: String(r.category || "Widow"),
            problemType: String(r.problemType || "Poverty"),
            status: String(r.status || "Active"),
            phone: String(r.phone || ""),
          });
          count++;
          break;
        case "employees":
          await db.insert(employees).values({
            code: String(r.code || `EMP-IMP-${count + 1}`),
            fullName: String(r.fullName || "New Employee"),
            designation: String(r.designation || "Staff"),
            department: String(r.department || "Operations"),
            dateOfJoining: String(r.dateOfJoining || new Date().toISOString().slice(0, 10)),
            salary: String(r.salary || "45000"),
          });
          count++;
          break;
        case "accounts":
          await db.insert(accounts).values({
            code: String(r.code),
            name: String(r.name),
            type: String(r.type || "Expense"),
            openingBalance: String(r.openingBalance || "0"),
          });
          count++;
          break;
        case "costCenters":
          await db.insert(costCenters).values({
            code: String(r.code),
            name: String(r.name),
            description: String(r.description || ""),
          });
          count++;
          break;
        case "countries":
          await db.insert(countries).values({
            name: String(r.name),
            isoCode: String(r.isoCode || ""),
            phoneCode: String(r.phoneCode || ""),
          });
          count++;
          break;
        case "cities":
          await db.insert(cities).values({
            name: String(r.name),
            districtId: Number(r.districtId || 1),
          });
          count++;
          break;
        case "campaigns":
          await db.insert(campaigns).values({
            name: String(r.name),
            slug: String(r.slug || String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")),
            type: String(r.type || "Event"),
            status: String(r.status || "Active"),
            targetAmount: String(r.targetAmount || "100000"),
          });
          count++;
          break;
        case "leads":
          await db.insert(leads).values({
            name: String(r.name),
            phone: String(r.phone || ""),
            email: String(r.email || ""),
            source: String(r.source || "Website"),
            stage: String(r.stage || "New"),
          });
          count++;
          break;
        default:
          return NextResponse.json({ error: `Unsupported target: ${target}` }, { status: 400 });
      }
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "database",
      action: "bulk_upload",
      recordId: target,
      summary: `Bulk uploaded ${count} records into ${target}`,
    });

    return NextResponse.json({ count }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Bulk import failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
