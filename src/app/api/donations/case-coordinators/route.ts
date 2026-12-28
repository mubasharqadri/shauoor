import { caseCoordinators } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { attachGeoNames } from "@/lib/person-geo";

const h = createCrudHandlers({
  table: caseCoordinators,
  module: "case_coordinators",
  label: "Case Coordinator",
  searchFields: ["name", "code", "designation", "phone", "mobile", "email", "cnic", "address"],
  enrichRows: (rows) => attachGeoNames(rows),
  enrichRow: async (row) => (await attachGeoNames([row]))[0],
  beforeCreate: async (b) => {
    const copy: Record<string, unknown> = { ...b };
    copy.cityId = copy.cityId ? Number(copy.cityId) : null;
    if (typeof copy.active === "string") copy.active = copy.active !== "false";
    return copy;
  },
});

export const GET = h.GET;
export const POST = h.POST;
