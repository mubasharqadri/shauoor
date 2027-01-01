import { cookies } from "next/headers";
import { db } from "@/db";
import { donors,volunteers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPortalToken, credentialMatches, type PortalTokenPayload } from "./jwt";
import { isSessionActive } from "./auth-store";
export const DONOR_COOKIE_NAME="shauoor_donor_token";
export const VOLUNTEER_COOKIE_NAME="shauoor_volunteer_token";
export async function getDonorSession():Promise<PortalTokenPayload|null> {
  try{
    const token=(await cookies()).get(DONOR_COOKIE_NAME)?.value;
    const p=token?await verifyPortalToken(token):null;
    if(!p||p.portalType!=="donor")return null;
    const [row]=await db.select({id:donors.id,active:donors.portalActive,hash:donors.passwordHash,email:donors.portalEmail,name:donors.name}).from(donors).where(eq(donors.id,p.id)).limit(1);
    if(!row?.active||!row.hash||!credentialMatches(p.credentialStamp,row.hash)||!(await isSessionActive(p.sessionId,"donor",p.id)))return null;
    return {portalType:"donor",id:row.id,email:row.email||"",name:row.name};
  }catch{return null;}
}
export async function getVolunteerSession():Promise<PortalTokenPayload|null> {
  try{
    const token=(await cookies()).get(VOLUNTEER_COOKIE_NAME)?.value;
    const p=token?await verifyPortalToken(token):null;
    if(!p||p.portalType!=="volunteer")return null;
    const [row]=await db.select({id:volunteers.id,active:volunteers.active,hash:volunteers.passwordHash,email:volunteers.email,name:volunteers.fullName}).from(volunteers).where(eq(volunteers.id,p.id)).limit(1);
    if(!row?.active||!credentialMatches(p.credentialStamp,row.hash)||!(await isSessionActive(p.sessionId,"volunteer",p.id)))return null;
    return {portalType:"volunteer",id:row.id,email:row.email,name:row.name};
  }catch{return null;}
}
