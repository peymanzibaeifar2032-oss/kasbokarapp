/**
 * RADAR chat proxy (POST /api/radar-research?op=chat|image|stt|tts). Same research token + approval check as research
 * (Google-login tokens are re-checked in radar_research_access). Forwards the body unchanged to the RADAR Cloudflare
 * relay (which holds every AI key server-side) and streams the reply back (SSE for chat). Nothing is logged or stored;
 * no site/customer data is read or sent. Per-person and global daily caps live in memory (reset on restart / UTC day).
 */
import { accessIdFromDev } from "./access-id.ts";
import { bearer, tokenSecret, verifyResearchToken } from "./token.ts";
import { stencilAiInput, stencilFromBody } from "./stencil.ts";

export const CHAT_OPS = ["chat", "image", "stt", "tts", "stencil"] as const;
export type ChatOp = (typeof CHAT_OPS)[number];
export const isChatOp = (v: string | null): v is ChatOp => !!v && (CHAT_OPS as readonly string[]).includes(v);
type Env = Record<string, string | undefined>;
export type ChatAccess = (id: string) => Promise<{ status: string; dailyLimit: number | null } | null>;
export type ChatDeps = { env?: Env; fetchImpl?: typeof fetch; access?: ChatAccess; now?: () => number };

const PER_DAY: Record<ChatOp, number> = { chat: 300, image: 25, stt: 300, tts: 150, stencil: 60 };
const GLOBAL_PER_DAY: Record<ChatOp, number> = { chat: 4000, image: 300, stt: 3000, tts: 1500, stencil: 600 };
const PER_MINUTE = 20;
const MAX_BODY = 8_500_000;

let day = "";
const counts = new Map<string, number>();
const recent = new Map<string, number[]>();
export function resetChatCaps() { day = ""; counts.clear(); recent.clear(); }

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
}

/** Returns a refusal message, or null when the call is allowed (and counts it). */
function take(key: string, op: ChatOp, now: number): string | null {
  const d = new Date(now).toISOString().slice(0, 10);
  if (d !== day) { day = d; counts.clear(); }
  const mins = (recent.get(key) ?? []).filter((t) => now - t < 60_000);
  if (mins.length >= PER_MINUTE) return "پیام‌ها خیلی پشت سر هم بود؛ یک دقیقه صبر کن.";
  const k = key + "|" + op, g = "*|" + op;
  if ((counts.get(g) ?? 0) >= GLOBAL_PER_DAY[op]) return "سقف امروز سرور پر شده؛ فردا دوباره امتحان کن.";
  if ((counts.get(k) ?? 0) >= PER_DAY[op]) return "سهم امروز تو برای این بخش تمام شده؛ فردا دوباره امتحان کن.";
  mins.push(now); recent.set(key, mins);
  counts.set(k, (counts.get(k) ?? 0) + 1); counts.set(g, (counts.get(g) ?? 0) + 1);
  return null;
}

export async function handleChatProxy(request: Request, op: ChatOp, deps: ChatDeps = {}): Promise<Response> {
  const env = deps.env ?? (process.env as Env);
  const now = deps.now?.() ?? Date.now();
  const secret = tokenSecret(env);
  const base = env.RADAR_SEARCH_BASE_URL?.trim() ?? "";
  const relaySecret = env.RADAR_SEARCH_RELAY_SECRET?.trim() ?? "";
  if (!secret || !/^https:\/\//.test(base) || relaySecret.length < 16) return json({ v: 1, error: "not_configured", message: "چت روی سرور هنوز راه‌اندازی نشده است." }, 503);
  const auth = verifyResearchToken(bearer(request), secret, env, now);
  if (!auth.ok) return json({ v: 1, error: "unauthorized", reason: auth.reason, message: "ورود نامعتبر یا منقضی است؛ دوباره با گوگل وارد شو." }, 401);
  let key = auth.payload.jti;
  const id = accessIdFromDev(auth.payload.dev);
  if (id) {
    const row = deps.access ? await deps.access(id).catch(() => null) : null;
    if (!row || row.status !== "approved") return json({ v: 1, error: "unauthorized", reason: row?.status === "blocked" ? "blocked" : "not_approved", message: "دسترسی تو هنوز تأیید نشده است." }, 401);
    key = auth.payload.dev;
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ v: 1, error: "bad_request", message: "فایل یا عکس خیلی بزرگ است." }, 413);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return json({ v: 1, error: "bad_request", message: "درخواست نامعتبر است." }, 400); }
  const refusal = take(key, op, now);
  if (refusal) return json({ v: 1, error: "daily_cap", message: refusal }, 429, { "Retry-After": "60" });
  if (op === "stencil") {
    // 1) AI pen-and-ink stipple stencil via the relay (Cloudflare flux-2 edit; key stays in the worker).
    // 2) Fallback: deterministic local pipeline. Nothing stored or logged.
    const ai = (parsed as { style?: unknown } | null)?.style === "local" ? null : stencilAiInput(parsed);
    if (ai) {
      try {
        const up = await (deps.fetchImpl ?? fetch)(new URL(base).origin + "/image", {
          method: "POST",
          headers: { "content-type": "application/json", authorization: "Bearer " + relaySecret },
          body: JSON.stringify({ mode: "stencil", w: ai.w, h: ai.h, side: 2048, images: [ai.image] }),
          signal: AbortSignal.timeout(55_000),
        });
        if (up.ok) {
          const r = (await up.json()) as { image?: unknown };
          if (typeof r.image === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(r.image)) return json({ image: r.image, provider: "ai-stencil" });
        }
      } catch { /* fall back to the local stencil */ }
    }
    const out = stencilFromBody(parsed);
    return "error" in out ? json({ v: 1, error: "bad_request", message: out.error }, 400) : json(out);
  }
  let up: Response;
  try {
    up = await (deps.fetchImpl ?? fetch)(new URL(base).origin + "/" + op, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + relaySecret },
      body: raw,
      signal: AbortSignal.timeout(op === "chat" ? 170_000 : 120_000),
    });
  } catch {
    return json({ v: 1, error: "server", message: "سرور هوش مصنوعی در دسترس نیست؛ دوباره امتحان کن." }, 502);
  }
  if (up.status === 401 || up.status === 403) return json({ v: 1, error: "not_configured", message: "اتصال سرور به هوش مصنوعی برقرار نیست." }, 503);
  const headers: Record<string, string> = { "Content-Type": up.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" };
  return new Response(up.body, { status: up.status, headers });
}

/** Public, harmless streaming self-test (no auth, no upstream, no data): 6 SSE events 400 ms apart. Used to verify the proxy chain does not buffer. */
export function handleStreamPing(): Response {
  const enc = new TextEncoder(); let i = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(c) {
      if (i >= 6) { c.close(); return; }
      await new Promise((r) => setTimeout(r, 400));
      c.enqueue(enc.encode("data: " + JSON.stringify({ n: i++, t: Date.now() }) + "\n\n"));
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
}
