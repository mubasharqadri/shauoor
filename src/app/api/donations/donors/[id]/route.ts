import { donors } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";
import { hashPassword, validateNewPassword } from "@/lib/crypto";
import { db } from "@/db";
import { attachGeoNames } from "@/lib/person-geo";
import { and, eq, ne } from "drizzle-orm";

const h = createCrudItemHandlers({
  table: donors,
  module: "donors",
  label: "Donor",
  enrichRow: async (row) => (await attachGeoNames([row]))[0],
  sanitizeRow: (r) => {
    const copy = { ...r };
    delete copy.passwordHash;
    return copy;
  },
  beforeUpdate: async (id, b) => {
    const copy: Record<string, unknown> = { ...b, updatedAt: new Date() };
    delete copy.passwordHash;
    if (copy.membershipNo) {
      const existing = await db
        .select({ id: donors.id })
        .from(donors)
        .where(
          and(
            eq(donors.membershipNo, String(copy.membershipNo)),
            ne(donors.id, id)
          )
        );
      if (existing.length > 0) {
        throw new Error(`Membership No "${copy.membershipNo}" is already in use.`);
      }
    }
    if (copy.portalPassword) {
      copy.passwordHash = hashPassword(validateNewPassword(copy.portalPassword));
    }
    delete copy.portalPassword;
    if (copy.portalEmail) {
      copy.portalEmail = String(copy.portalEmail).trim().toLowerCase();
    }
    for (const fk of ["countryId", "provinceId", "districtId", "cityId", "areaId"]) {
      if (fk in copy) {
        copy[fk] = copy[fk] ? Number(copy[fk]) : null;
      }
    }
    return copy;
  },
});

export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
