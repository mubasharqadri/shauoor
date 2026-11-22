import { cookies } from "next/headers";
import { signPortalToken, verifyPortalToken, type PortalTokenPayload } from "./crypto";

export const DONOR_COOKIE_NAME = "shauoor_donor_token";
export const VOLUNTEER_COOKIE_NAME = "shauoor_volunteer_token";

export async function getDonorSession(): Promise<PortalTokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(DONOR_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifyPortalToken(token);
    if (!payload || payload.portalType !== "donor") return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getVolunteerSession(): Promise<PortalTokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(VOLUNTEER_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifyPortalToken(token);
    if (!payload || payload.portalType !== "volunteer") return null;
    return payload;
  } catch {
    return null;
  }
}

export { signPortalToken };
