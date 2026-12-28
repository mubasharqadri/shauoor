import { donees } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";
import { db } from "@/db";
import { attachGeoNames } from "@/lib/person-geo";
import { and, eq, ne } from "drizzle-orm";

const h = createCrudItemHandlers({
  table: donees,
  module: "donees",
  label: "Donee",
  enrichRow: async (row) => (await attachGeoNames([row]))[0],
  beforeUpdate: async (id, b) => {
    const copy: Record<string, unknown> = { ...b, updatedAt: new Date() };
    if (copy.membershipNo) {
      const existing = await db
        .select({ id: donees.id })
        .from(donees)
        .where(
          and(
            eq(donees.membershipNo, String(copy.membershipNo)),
            ne(donees.id, id)
          )
        );
      if (existing.length > 0) {
        throw new Error(
          `Membership No "${copy.membershipNo}" is already assigned to another donee.`
        );
      }
    }
    for (const fk of ["countryId", "provinceId", "districtId", "cityId", "areaId"]) {
      if (fk in copy) copy[fk] = copy[fk] ? Number(copy[fk]) : null;
    }
    for (const numF of ["familyMembers", "menMembers", "womenMembers", "boyMembers", "girlMembers"]) {
      if (numF in copy) copy[numF] = Number(copy[numF] || 0);
    }
    return copy;
  },
});

export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
