import { NextResponse } from "next/server";
import { DatabaseNotConfiguredError } from "@/db";
import { toUserMessage } from "./api-errors";

/**
 * Wraps a route handler so it can never return an empty body.
 *
 * An unhandled throw inside a route handler makes Next.js answer with a bare
 * 500 and no payload — which browsers report as "Unexpected end of JSON input".
 * This wrapper turns every failure into `{ error }` JSON with a sensible status,
 * and maps a missing `DATABASE_URL` to an actionable 503 message.
 *
 * Usage:
 *   async function GET(req: NextRequest) { … }
 *   export const GET = apiRoute(GET, "Failed to load campaigns.");
 */
export function apiRoute<A extends unknown[]>(
  handler: (...args: A) => Promise<Response> | Response,
  fallback: string
): (...args: A) => Promise<Response> {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof DatabaseNotConfiguredError) {
        return NextResponse.json({ error: err.message }, { status: 503 });
      }
      console.error(`API error [${fallback}]:`, err);
      return NextResponse.json({ error: toUserMessage(err, fallback) }, { status: 500 });
    }
  };
}
