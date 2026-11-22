import { leads } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: leads,
  module: "leads",
  label: "Lead",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.campaignId !== undefined ? { campaignId: b.campaignId ? Number(b.campaignId) : null } : {}),
    ...(b.assignedTo !== undefined ? { assignedTo: b.assignedTo ? Number(b.assignedTo) : null } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
