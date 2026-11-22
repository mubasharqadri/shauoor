import { roles } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: roles,
  module: "roles",
  label: "Role",
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
