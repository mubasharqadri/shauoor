/**
 * Safe JSON reading for browser-side `fetch` calls.
 *
 * `res.json()` throws "Unexpected end of JSON input" (or "Unexpected token <")
 * for empty bodies, HTML error pages and proxy failures, which hides the real
 * problem from the user. This helper always resolves to a predictable shape so
 * callers can show a meaningful message instead of a parser error.
 */

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  /** Ready-to-display message when `ok` is false. */
  error: string | null;
}

function describeStatus(status: number): string {
  if (status === 0) return "Could not reach the server. Check your connection and try again.";
  if (status === 401) return "Invalid credentials.";
  if (status === 403) return "You are not allowed to perform this action.";
  if (status === 404) return "The requested resource was not found.";
  if (status === 413) return "The uploaded file is too large.";
  if (status >= 500)
    return `The server failed to process this request (HTTP ${status}). Please try again, or contact support if it keeps happening.`;
  return `The request failed (HTTP ${status}).`;
}

/** Reads a `fetch` Response without ever throwing on malformed or empty bodies. */
export async function readApiResult<T = unknown>(
  res: Response,
  fallbackMessage = "The request failed."
): Promise<ApiResult<T>> {
  const text = await res.text().catch(() => "");

  let parsed: unknown = null;
  if (text.trim().length > 0) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  const payload = (parsed ?? {}) as { error?: unknown; message?: unknown };
  const serverMessage =
    typeof payload.error === "string"
      ? payload.error
      : typeof payload.message === "string"
        ? payload.message
        : "";

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data: null,
      error: serverMessage || (text.trim() ? fallbackMessage : describeStatus(res.status)),
    };
  }

  if (parsed === null && text.trim().length > 0) {
    // 2xx with a non-JSON body (e.g. an HTML page from a proxy): never return it as data.
    return { ok: false, status: res.status, data: null, error: fallbackMessage };
  }

  return { ok: true, status: res.status, data: (parsed as T) ?? null, error: null };
}

/** Convenience wrapper: performs the request and returns the parsed result. */
export async function fetchApi<T = unknown>(
  input: RequestInfo | URL,
  init?: RequestInit,
  fallbackMessage = "The request failed."
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
  return readApiResult<T>(res, fallbackMessage);
}

/**
 * Drop-in replacement for `res.json()` that never throws.
 *
 * Returns `{}` when the body is empty or not JSON, so `const json = await
 * readJson(res); if (!res.ok) throw new Error(json.error || "…")` always shows a
 * readable message instead of "Unexpected end of JSON input".
 */
export async function readJson<T = any>(res: Response): Promise<T> {
  const text = await res.text().catch(() => "");
  if (!text.trim()) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return {} as T;
  }
}
