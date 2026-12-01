/**
 * Framework-agnostic HTTP handler for RADAR Research (used by src/routes/api/radar-research.ts; can also be
 * mounted on a separate service outside Iran if the providers refuse the Iranian VPS). No DB access here: Google-login
 * tokens are checked through the injected deps.access (the route wires it to the radar_research_access table).
 */
import { ZodError } from "zod";
import { configFromEnv, type Env, type Fetch, type SearchHit } from "./providers.ts";
import { QUERY_BUDGET, ResearchError, requestSchema, runResearch, followupSchema, runFollowup } from "./engine.ts";
import { UsageGuard, capsFromEnv } from "./guard.ts";
import { bearer, verifyResearchToken, type ResearchTokenPayload } from "./token.ts";
import { officialSearch } from "./official.ts";
import { MemoryJobStore, newJob, type JobStore } from "./jobs.ts";
import { Router } from "./router.ts";
import { accessIdFromDev } from "./access-id.ts";

const MAX_BODY = 16 * 1024;
let sharedGuard: UsageGuard | null = null;

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

/** Access lookup for Google-login tokens (dev = "g.<id>"): returns the row's status/limit, or null if unknown. */
export type AccessLookup = (id: string) => Promise<{ status: string; dailyLimit: number | null } | null>;
export type HandlerDeps = { env?: Env; fetchImpl?: Fetch; guard?: UsageGuard; now?: () => number; access?: AccessLookup; onUsed?: (id: string) => void; jobs?: JobStore; official?: boolean };
const sharedJobs = new MemoryJobStore();
export const sharedRouter = new Router();

type Who = { ok: true; key: string; cap: number | null | undefined } | { ok: false; status: string };
/** Pairing tokens: per-token key, default cap. Google tokens: per-person key, DB-checked approval + optional own cap. */
async function who(payload: ResearchTokenPayload, deps: HandlerDeps): Promise<Who> {
  const id = accessIdFromDev(payload.dev);
  if (!id) return { ok: true, key: payload.jti, cap: undefined };
  const row = deps.access ? await deps.access(id).catch(() => null) : null;
  if (!row) return { ok: false, status: "unknown" };
  if (row.status !== "approved") return { ok: false, status: row.status };
  return { ok: true, key: payload.dev, cap: row.dailyLimit };
}
const notApproved = (status: string) =>
  json({ v: 1, error: "unauthorized", reason: status === "blocked" ? "blocked" : "not_approved", accessStatus: status,
    message: status === "blocked" ? "دسترسی تحقیق شما بسته شده است." : "دسترسی تحقیق شما هنوز تأیید نشده؛ منتظر تأیید مدیر بمان." }, 401);

export async function handleResearchStatus(request: Request, deps: HandlerDeps = {}) {
  const env = deps.env ?? process.env;
  const { config, missing } = configFromEnv(env, deps.fetchImpl);
  if (!config) return json({ v: 1, configured: false, error: "not_configured", missingCount: missing.length });
  const token = bearer(request);
  const auth = token ? verifyResearchToken(token, config.secret, env, deps.now?.()) : null;
  const guard = deps.guard ?? (sharedGuard ??= new UsageGuard(capsFromEnv(env)));
  const w = auth?.ok ? await who(auth.payload, deps) : null;
  const google = Boolean(auth?.ok && accessIdFromDev(auth.payload.dev));
  return json({
    v: 1,
    configured: true,
    analysis: Boolean(config.llm),
    search: config.search.name,
    paired: w?.ok === true,
    sync: Boolean(w?.ok && google),
    ...(w && !w.ok ? { accessStatus: w.status } : {}),
    ...(w?.ok ? { remainingToday: guard.remainingToday(deps.now?.(), w.key, w.cap) } : {}),
  });
}

export async function handleResearchRun(request: Request, deps: HandlerDeps = {}) {
  const env = deps.env ?? process.env;
  const { config } = configFromEnv(env, deps.fetchImpl);
  if (!config) return json({ v: 1, error: "not_configured", message: "تحقیق روی سرور هنوز راه‌اندازی نشده است." }, 503);
  const auth = verifyResearchToken(bearer(request), config.secret, env, deps.now?.());
  if (!auth.ok) return json({ v: 1, error: "unauthorized", reason: auth.reason, message: "کد اتصال نامعتبر یا منقضی است." }, 401);
  const w = await who(auth.payload, deps);
  if (!w.ok) return notApproved(w.status);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ v: 1, error: "bad_request", message: "درخواست خیلی بزرگ است." }, 413);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return json({ v: 1, error: "bad_request", message: "JSON نامعتبر است." }, 400); }
  if (parsed && typeof parsed === "object" && (parsed as { type?: string }).type === "followup") {
    let req: ReturnType<typeof followupSchema.parse>;
    try { req = followupSchema.parse(parsed); } catch (err) {
      return json({ v: 1, error: "bad_request", message: err instanceof ZodError ? "اطلاعات درخواست نامعتبر است." : "JSON نامعتبر است." }, 400);
    }
    if (!config.llm) return json({ v: 1, error: "not_configured", message: "تحلیل هوشمند روی سرور تنظیم نشده است." }, 503);
    const guard = deps.guard ?? (sharedGuard ??= new UsageGuard(capsFromEnv(env)));
    const refusal = guard.beginFollowup(w.key, deps.now?.());
    if (refusal) return json({ v: 1, error: "daily_cap", scope: "followup", retryAfterSec: refusal.retryAfterSec, message: "سقف پرسش‌های امروز پر شده است." }, 429, { "Retry-After": String(refusal.retryAfterSec) });
    try {
      const result = await runFollowup(req, config.llm, AbortSignal.any([request.signal, AbortSignal.timeout(45000)]));
      return json({ ...result, remainingToday: guard.remainingToday(deps.now?.(), w.key, w.cap) });
    } catch (err) {
      if (err instanceof ResearchError && err.code === "rate") return json({ v: 1, error: "upstream_rate", message: "سهمیه موقتاً تمام شده؛ کمی بعد دوباره بپرس." }, 429, { "Retry-After": "60" });
      return json({ v: 1, error: "upstream", message: "الان نشد جواب بدهم؛ کمی بعد دوباره بپرس." }, 502);
    }
  }

  let body: ReturnType<typeof requestSchema.parse>;
  try {
    body = requestSchema.parse(parsed);
  } catch (err) {
    return json({ v: 1, error: "bad_request", message: err instanceof ZodError ? "اطلاعات درخواست نامعتبر است." : "JSON نامعتبر است." }, 400);
  }

  const guard = deps.guard ?? (sharedGuard ??= new UsageGuard(capsFromEnv(env)));
  const refusal = guard.begin(w.key, QUERY_BUDGET[body.type], deps.now?.(), w.cap);
  if (refusal) {
    const msg = refusal.code === "daily_cap" ? "سقف تحقیق امروز پر شده است." : refusal.code === "device_cap" ? "سهم تحقیق امروزِ این گوشی تمام شده؛ فردا دوباره امتحان کن." : refusal.code === "busy" ? "یک تحقیق دیگر در حال انجام است." : "درخواست‌ها زیاد است؛ کمی صبر کن.";
    return json({ v: 1, error: refusal.code === "device_cap" ? "daily_cap" : refusal.code, scope: refusal.code === "device_cap" ? "device" : undefined, retryAfterSec: refusal.retryAfterSec, message: msg }, 429, { "Retry-After": String(refusal.retryAfterSec) });
  }
  let used = 0;
  try {
    const result = await runResearch(body, {
      search: { name: config.search.name, search: async (q, o) => { used++; return config.search.search(q, o); } },
      llm: config.llm,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(110000)]),
      cacheGet: (q) => { const hit = guard.cacheGet<SearchHit[]>(q); if (hit) sharedRouter.stats.cacheHits++; return hit; },
      cacheSet: (q, h) => guard.cacheSet(q, h),
      officialSearch: deps.official === false ? undefined : officialSearch,
      fetchImpl: deps.fetchImpl,
    });
    if (result.status === "paused") {
      const job = newJob(w.key, "search", body, result, result.resumeAt ?? Date.now() + 600_000);
      await (deps.jobs ?? sharedJobs).put(job);
    }
    return json({ ...result, remainingToday: guard.remainingToday(deps.now?.(), w.key, w.cap) });
  } catch (err) {
    if (err instanceof ResearchError) {
      if (err.code === "no_results") return json({ v: 1, error: "no_results", message: "نتیجه‌ای پیدا نشد." }, 200);
      if (err.code === "rate") return json({ v: 1, error: "upstream_rate", retryAfterSec: 60, message: "سرویس جست‌وجو محدودیت گذاشته؛ بعداً تلاش کن." }, 429, { "Retry-After": "60" });
      if (err.code === "timeout") return json({ v: 1, error: "timeout", message: "سرویس جست‌وجو دیر جواب داد." }, 504);
    }
    console.error("[radar-research]", err instanceof Error ? err.message : "error");
    return json({ v: 1, error: "upstream", message: "سرویس جست‌وجو در دسترس نیست." }, 502);
  } finally {
    guard.end(w.key, used);
    const aid = accessIdFromDev(auth.payload.dev);
    if (aid) deps.onUsed?.(aid);
  }
}

/** Test hook. */
export function resetSharedGuard() {
  sharedGuard = null;
}
