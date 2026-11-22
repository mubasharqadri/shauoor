import { users } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";
import { hashPassword } from "@/lib/crypto";

const h = createCrudItemHandlers({
  table: users,
  module: "users",
  label: "User",
  sanitizeRow: (r) => {
    const copy = { ...r };
    delete copy.passwordHash;
    return copy;
  },
  beforeUpdate: async (_id, b) => {
    const copy: Record<string, unknown> = { ...b };
    if (copy.password) {
      copy.passwordHash = hashPassword(String(copy.password));
    }
    delete copy.password;
    if (copy.email) copy.email = String(copy.email).trim().toLowerCase();
    if ("roleId" in copy) copy.roleId = copy.roleId ? Number(copy.roleId) : null;
    return copy;
  },
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
