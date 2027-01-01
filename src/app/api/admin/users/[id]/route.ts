import { getSessionUser } from "@/lib/access";
import { NextRequest,NextResponse } from "next/server";
import { users } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";
import { hashPassword, validateNewPassword } from "@/lib/crypto";

const h = createCrudItemHandlers({
  table: users,
  module: "users",
  label: "User",
  sanitizeRow: (r) => {
    const copy = { ...r };
    delete copy.passwordHash;
    return copy;
  },
  beforeUpdate: async (id, b) => {
    const current=await getSessionUser();
    if(id===current?.userId && (b.active===false || ("roleId" in b&&Number(b.roleId)!==current.roleId)))throw new Error("Do not deactivate or change your own administrator role.");
    const copy: Record<string, unknown> = { ...b };
    delete copy.passwordHash;
    if (copy.password) {
      copy.passwordHash = hashPassword(validateNewPassword(copy.password));
    }
    delete copy.password;
    if (copy.email) copy.email = String(copy.email).trim().toLowerCase();
    if ("roleId" in copy) copy.roleId = copy.roleId ? Number(copy.roleId) : null;
    return copy;
  },
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export async function DELETE(req:NextRequest,ctx:{params:Promise<{id:string}>}){const current=await getSessionUser();if(current?.userId===Number((await ctx.params).id))return NextResponse.json({error:"Cannot delete your own account."},{status:409});return h.DELETE(req,ctx);}
