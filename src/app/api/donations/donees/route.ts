import { donees } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { db } from "@/db";
import { attachGeoNames } from "@/lib/person-geo";
import { eq } from "drizzle-orm";

const h = createCrudHandlers({
  table: donees,
  module: "donees",
  label: "Donee",
  searchFields: [
    "name",
    "membershipNo",
    "cnic",
    "category",
    "problemType",
    "status",
    "phone",
    "mobile",
    "caseCoordinator",
  ],
  enrichRows: (rows) => attachGeoNames(rows),
  enrichRow: async (row) => (await attachGeoNames([row]))[0],
  beforeCreate: async (b) => {
    const copy: Record<string, unknown> = { ...b };
    if (copy.membershipNo) {
      const existing = await db
        .select({ id: donees.id })
        .from(donees)
        .where(eq(donees.membershipNo, String(copy.membershipNo)));
      if (existing.length > 0) {
        throw new Error(`Membership No "${copy.membershipNo}" is already assigned to another donee.`);
      }
    }
    for (const fk of ["countryId", "provinceId", "districtId", "cityId", "areaId"]) {
      copy[fk] = copy[fk] ? Number(copy[fk]) : null;
    }
    for (const numF of ["familyMembers", "menMembers", "womenMembers", "boyMembers", "girlMembers"]) {
      if (numF in copy) copy[numF] = Number(copy[numF] || 0);
    }
    return copy;
  },
});

export const GET = h.GET;
export const POST = h.POST;
