import { users } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";
import { hashPassword, validateNewPassword } from "@/lib/crypto";

const h = createCrudHandlers({
  table: users,
  module: "users",
  label: "User",
  searchFields: ["fullName", "email"],
  sanitizeRow: (r) => {
    const copy = { ...r };
    delete copy.passwordHash;
    return copy;
  },
  beforeCreate: async (b) => {
    const copy: Record<string, unknown> = { ...b };
    delete copy.passwordHash;
    copy.email = String(copy.email || "").trim().toLowerCase();
    copy.passwordHash = hashPassword(validateNewPassword(copy.password));
    delete copy.password;
    copy.roleId = copy.roleId ? Number(copy.roleId) : null;
    copy.active = copy.active !== undefined ? Boolean(copy.active) : true;
    return copy;
  },
});
export const GET = h.GET;
export const POST = h.POST;
