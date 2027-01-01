import { db } from "@/db";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/access";
import { NextRequest,NextResponse } from "next/server";
import { roles } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: roles,
  module: "roles",
  label: "Role",
  beforeUpdate:async(id,b)=>{const [role]=await db.select().from(roles).where(eq(roles.id,id)).limit(1);if(role?.isSystem)throw new Error("System roles cannot be modified.");const copy={...b};delete copy.isSystem;return copy;},
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export async function DELETE(req:NextRequest,ctx:{params:Promise<{id:string}>}){const current=await getSessionUser();if(!current?.permissions.includes("*"))return NextResponse.json({error:"Super administrator required."},{status:403});const id=Number((await ctx.params).id);const [role]=await db.select().from(roles).where(eq(roles.id,id)).limit(1);if(role?.isSystem)return NextResponse.json({error:"System roles cannot be deleted."},{status:409});return h.DELETE(req,ctx);}
