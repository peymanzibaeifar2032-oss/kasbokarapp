/**
 * Production security headers. Frame-blocking only in STANDALONE so the Grok
 * live-preview iframe keeps working.
 */
interface HeaderEvent {
  req: { method?: string; headers: Headers };
}

function isStandalone(): boolean {
  const v = process.env.STANDALONE?.trim();
  return v === "true" || v === "1";
}

function requestPath(event: unknown): string {
  if (!event || typeof event !== "object") return "";
  const rec = event as { url?: unknown; path?: unknown; req?: { url?: unknown } };
  if (rec.url instanceof URL) return rec.url.pathname;
  if (typeof rec.url === "string") {
    try { return new URL(rec.url, "http://localhost").pathname; } catch { return rec.url.split("?")[0] ?? ""; }
  }
  if (typeof rec.path === "string") return rec.path.split("?")[0] ?? "";
  if (typeof rec.req?.url === "string") {
    try { return new URL(rec.req.url, "http://localhost").pathname; } catch { return rec.req.url.split("?")[0] ?? ""; }
  }
  return "";
}

function isLinguaPath(path: string): boolean {
  return path === "/lingua" || path.startsWith("/lingua/");
}

export default async function securityHeadersMiddleware(
  event: HeaderEvent,
  next: () => unknown | Promise<unknown>,
): Promise<unknown> {
  const result = await next();
  if (!(result instanceof Response)) return result;
  const headers = new Headers(result.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-DNS-Prefetch-Control", "off");
  const lingua = isLinguaPath(requestPath(event));
  headers.set(
    "Permissions-Policy",
    lingua ? "camera=(), microphone=(self), payment=()" : "camera=(), microphone=(), payment=()",
  );
  if (isStandalone()) {
    headers.set("X-Frame-Options", "SAMEORIGIN");
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return new Response(result.body, {
    status: result.status,
    statusText: result.statusText,
    headers,
  });
}
