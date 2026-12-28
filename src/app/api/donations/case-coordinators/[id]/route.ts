import { caseCoordinators } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: caseCoordinators,
  module: "case_coordinators",
  label: "Case Coordinator",
  beforeUpdate: async (_id, b) => {
    const copy: Record<string, unknown> = { ...b, updatedAt: new Date() };
    if ("cityId" in copy) copy.cityId = copy.cityId ? Number(copy.cityId) : null;
    return copy;
  },
});

export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
