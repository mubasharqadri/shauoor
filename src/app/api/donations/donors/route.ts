import { donors } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { hashPassword, validateNewPassword } from "@/lib/crypto";
import { db } from "@/db";
import { attachGeoNames } from "@/lib/person-geo";
import { eq } from "drizzle-orm";

const h = createCrudHandlers({
  table: donors,
  module: "donors",
  label: "Donor",
  searchFields: [
    "name",
    "membershipNo",
    "cnic",
    "mobile",
    "email",
    "donorType",
    "nationality",
  ],
  enrichRows: (rows) => attachGeoNames(rows),
  enrichRow: async (row) => (await attachGeoNames([row]))[0],
  sanitizeRow: (r) => {
    const copy = { ...r };
    delete copy.passwordHash;
    return copy;
  },
  beforeCreate: async (b) => {
    const copy: Record<string, unknown> = { ...b };
    delete copy.passwordHash;
    if (copy.membershipNo) {
      const existing = await db
        .select({ id: donors.id })
        .from(donors)
        .where(eq(donors.membershipNo, String(copy.membershipNo)));
      if (existing.length > 0) {
        throw new Error(`Membership No "${copy.membershipNo}" is already in use.`);
      }
    }
    if (copy.portalPassword) {
      copy.passwordHash = hashPassword(validateNewPassword(copy.portalPassword));
      delete copy.portalPassword;
    }
    if (copy.portalEmail) {
      copy.portalEmail = String(copy.portalEmail).trim().toLowerCase();
    }
    for (const fk of ["countryId", "provinceId", "districtId", "cityId", "areaId"]) {
      copy[fk] = copy[fk] ? Number(copy[fk]) : null;
    }
    return copy;
  },
});

export const GET = h.GET;
export const POST = h.POST;
