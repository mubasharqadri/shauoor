import { accounts } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: accounts,
  module: "accounts",
  label: "Account",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.openingBalance !== undefined ? { openingBalance: String(b.openingBalance) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
