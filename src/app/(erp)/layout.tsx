import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/access";

/**
 * Server-side authentication guard for every ERP route.
 *
 * All protected ERP pages live inside the `(erp)` route group, so this layout
 * runs on the Node.js runtime before any ERP page renders. It replaces the
 * former `src/proxy.ts`, which triggered the Vercel build error
 * `ENOENT .next/server/middleware.js.nft.json` (Next.js 16 proxy trace bug).
 *
 * `getSessionUser()` verifies the signed `shauoor_erp_token` cookie AND re-reads
 * the user's `active` flag + role permissions from PostgreSQL on every request.
 */
export const dynamic = "force-dynamic";

export default async function ErpLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return <>{children}</>;
}
