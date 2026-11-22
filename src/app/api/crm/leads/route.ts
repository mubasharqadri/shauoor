import { leads } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: leads,
  module: "leads",
  label: "Lead",
  searchFields: ["name", "phone", "email", "source", "stage"],
  beforeCreate: async (b) => ({
    ...b,
    campaignId: b.campaignId ? Number(b.campaignId) : null,
    assignedTo: b.assignedTo ? Number(b.assignedTo) : null,
  }),
});
export const GET = h.GET;
export const POST = h.POST;
