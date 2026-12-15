import { createFileRoute } from "@tanstack/react-router";
import { auth, authConfigured } from "@/lib/auth/server";
import { isStudioOwnerEmail } from "@/lib/studio-owner";
import { allowRate, clientKey } from "@/lib/server/rate-limit";
import { addCfExtra, listCfExtras, loadSlotPrefs, loadStoredSecrets, moveCfExtra, removeCfExtra, saveCfExtraTest, saveSlotPrefs, saveStoredSecrets } from "@/lib/server/stencil-ai-store";
import {
  PROVIDERS,
  clearExhausted,
  exhaustedUntil,
  listSlots,
  testPollinations,
  type SlotPref,
  targetKey,
  appKeyOk,
  convertWithFallback,
  failureMessageFa,
  nextQuotaResetIso,
  corsHeaders,
  enabledProviders,
  mergeStencilEnv,
  parseDataUrl,
  providerEnabled,
  sealSecret,
  configFlags,
  testCloudflare,
  type StencilEnv,
} from "@/lib/server/stencil-ai";

// Isolated endpoint for the نقطه‌خط stencil app. Existing routes and booking tables are untouched.

function json(request: Request, data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request.headers.get("origin")),
    },
  });
}

async function liveEnv(): Promise<StencilEnv> {
  const base = process.env;
  const secret = base.BETTER_AUTH_SECRET?.trim() || "";
  if (!secret) return base;
  const stored = await loadStoredSecrets(secret);
  return mergeStencilEnv(base, stored);
}

async function gate(request: Request) {
  const env = await liveEnv();
  if (!env.STENCIL_APP_KEY?.trim()) return json(request, { ok: false, configured: false, error: "هوش مصنوعی روی سرور هنوز تنظیم نشده." }, 503);
  if (!appKeyOk(request.headers.get("x-stencil-key"), env)) return json(request, { ok: false, error: "کد اتصال اپ درست نیست." }, 401);
  return env;
}

async function ownerRequest(request: Request) {
  if (!authConfigured) return false;
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  return isStudioOwnerEmail(session?.user?.email);
}

async function status(request: Request) {
  const gated = await gate(request);
  if (gated instanceof Response) return gated;
  const enabled = enabledProviders(gated);
  const reason = enabled.length === 0
    ? "هیچ سرویس هوش مصنوعی روی سرور فعال نیست. کلید سرویس را در تنظیمات سرور بگذار."
    : null;
  return json(request, {
    ok: true,
    configured: enabled.length > 0,
    reason,
    dailyLimit: 150,
    hourlyLimit: 20,
    // Models the app may send in "model": Cloudflare aliases plus every enabled, usable slot id.
    cloudflareModels: ["dev", "klein9", "klein"],
    models: listSlots(gated, await extraCreds(), await loadSlotPrefs())
      .filter((s) => s.enabled && s.ready && s.wired)
      .map((s) => ({ id: s.id, name: s.name, provider: s.provider })),
    providers: PROVIDERS.map((p) => ({
      id: p.id,
      name: p.name,
      enabled: providerEnabled(p, gated),
    })),
  });
}

async function convert(request: Request) {
  const gated = await gate(request);
  if (gated instanceof Response) return gated;
  const env = gated;
  if (!allowRate(`stencil-ai:${clientKey(request)}`, 20, 60 * 60 * 1000)) {
    return json(request, { ok: false, error: "سهم این ساعت تمام شد. نسخه آفلاین را داری." }, 429);
  }
  if (!allowRate("stencil-ai:global-day", 150, 24 * 60 * 60 * 1000)) {
    return json(request, { ok: false, error: "سهم امروز تمام شد. نسخه آفلاین را داری." }, 429);
  }
  if (enabledProviders(env).length === 0) {
    return json(request, { ok: false, configured: false, error: "هیچ سرویس هوش مصنوعی روی سرور فعال نیست." }, 503);
  }
  const body = (await request.json().catch(() => null)) as { image?: unknown; imageSmall?: unknown; aspect?: unknown; model?: unknown } | null;
  const image = parseDataUrl(body?.image, 1_600_000);
  if (!image) return json(request, { ok: false, error: "عکس معتبر نیست." }, 400);
  const small = parseDataUrl(body?.imageSmall, 400_000);
  const aspect = typeof body?.aspect === "number" ? body.aspect : 1;
  const model = typeof body?.model === "string" ? body.model : undefined;
  const secret = process.env.BETTER_AUTH_SECRET?.trim() || "";
  const extras = secret ? (await listCfExtras(secret)).map((x) => ({ accountId: x.accountId, token: x.token })) : [];
  const prefs = await loadSlotPrefs();
  const result = await convertWithFallback({ image, small, aspect, model }, env, fetch, 75_000, extras, Date.now, prefs);
  const attempts = result.attempts.map((a) => ({ provider: a.provider, slot: a.slot, entry: a.entry, ok: a.ok, status: a.status, reason: a.reason, code: a.code, detail: a.detail, ms: a.ms }));
  if (!result.ok) {
    // Real reason for the owner/app, no secrets: status, provider code and a sanitized message are safe to expose.
    console.warn("[stencil-ai] all providers failed", JSON.stringify(attempts));
    const limited = result.attempts.some((a) => a.reason === "limit");
    return json(
      request,
      { ok: false, error: failureMessageFa(result.attempts), reason: result.attempts.find((a) => a.reason)?.reason, ...(limited ? { resetAt: nextQuotaResetIso() } : {}), attempts },
      502,
    );
  }
  return json(request, { ok: true, image: result.image, provider: result.providerName, attempts });
}


const TEST_REASON_FA: Record<string, string> = {
  "not-configured": "هنوز توکن و شناسه حساب ذخیره نشده.",
  auth: "توکن کلادفلر قبول نشد. یک توکن تازه با دسترسی Workers AI بساز.",
  account: "شناسه حساب کلادفلر پیدا نشد.",
  "account-or-permission": "توکن درست است، ولی به این حساب یا Workers AI دسترسی ندارد.",
  network: "از سرور به کلادفلر وصل نشد. ممکن است از این آی‌پی در دسترس نباشد.",
};

/** Last test result of the main account (kept in memory only; extra accounts keep theirs in the DB). */
let primaryTest: { ok: boolean; message: string; at: string } | null = null;

async function extraCreds() {
  const secret = process.env.BETTER_AUTH_SECRET?.trim() || "";
  return secret ? (await listCfExtras(secret)).map((x) => ({ id: x.id, label: x.label, accountId: x.accountId, token: x.token })) : [];
}

/** Last test results of slots that are not stored in the DB (main account, Pollinations). In memory only. */
const slotTests = new Map<string, { ok: boolean; message: string; at: string }>();

function maskAccount(id: string) {
  return id.length >= 8 ? `${id.slice(0, 4)}…${id.slice(-4)}` : "…";
}

async function ownerStatus(request: Request) {
  if (!(await ownerRequest(request))) {
    return json(request, { ok: false, error: "فقط مدیر استودیو می‌تواند این صفحه را ببیند." }, 401);
  }
  const base = process.env;
  const secret = base.BETTER_AUTH_SECRET?.trim() || "";
  const stored = secret ? await loadStoredSecrets(secret) : null;
  const flags = configFlags(base, stored);
  const merged = mergeStencilEnv(base, stored);
  const iso = (ms: number) => (ms ? new Date(ms).toISOString() : null);
  const primaryAccount = merged.STENCIL_CF_ACCOUNT_ID?.trim() ?? "";
  const extras = secret ? await listCfExtras(secret) : [];
  const slots = listSlots(merged, extras.map((x) => ({ id: x.id, label: x.label, accountId: x.accountId, token: x.token })), await loadSlotPrefs()).map((s) => {
    const ex = s.extraId != null ? extras.find((x) => x.id === s.extraId) : undefined;
    const test = ex ? (ex.lastTestAt ? { ok: Boolean(ex.lastTestOk), message: ex.lastTestMsg, at: ex.lastTestAt } : null) : (slotTests.get(s.id) ?? (s.id === "cf:main" ? primaryTest : null));
    return {
      id: s.id,
      name: s.name,
      provider: s.provider,
      model: s.provider === "pollinations" ? s.model : undefined,
      cost: s.cost,
      wired: s.wired,
      ready: s.ready,
      enabled: s.enabled,
      account: s.account ? maskAccount(s.account) : undefined,
      extraId: s.extraId,
      canTest: s.wired && s.ready && (s.provider === "cloudflare" || s.provider === "pollinations"),
      exhaustedUntil: iso(exhaustedUntil(s.key)),
      test,
    };
  });
  return json(request, {
    ok: true,
    slots,
    keys: { pollinations: Boolean(merged.STENCIL_POLLINATIONS_KEY?.trim()), agnes: Boolean(merged.STENCIL_AGNES_API_KEY?.trim()) },
    primary: primaryAccount
      ? {
          account: maskAccount(primaryAccount),
          exhaustedUntil: iso(exhaustedUntil(targetKey("cloudflare", primaryAccount))),
          test: primaryTest,
        }
      : null,
    extras: extras.map((x) => ({
      id: x.id,
      label: x.label,
      account: maskAccount(x.accountId),
      tokenSet: true,
      exhaustedUntil: iso(exhaustedUntil(targetKey("cloudflare", x.accountId))),
      test: x.lastTestAt ? { ok: Boolean(x.lastTestOk), message: x.lastTestMsg, at: x.lastTestAt } : null,
    })),
    stored: flags.stored,
    fromEnv: flags.fromEnv,
    ready: Boolean(
      (flags.stored.appKey || flags.fromEnv.appKey) &&
        (flags.stored.cloudflareAccount || flags.fromEnv.cloudflareAccount) &&
        (flags.stored.cloudflareToken || flags.fromEnv.cloudflareToken),
    ),
  });
}

async function testConnection(request: Request) {
  if (!(await ownerRequest(request))) {
    return json(request, { ok: false, error: "فقط مدیر استودیو می‌تواند اتصال را آزمایش کند." }, 401);
  }
  if (!allowRate(`stencil-ai-test:${clientKey(request)}`, 30, 60 * 60 * 1000)) {
    return json(request, { ok: false, error: "چند بار پشت‌سرهم آزمایش شد. کمی بعد دوباره بزن." }, 429);
  }
  const body = (await request.json().catch(() => null)) as { id?: unknown; slot?: unknown } | null;
  const slotId = typeof body?.slot === "string" ? body.slot : "";
  let extraId = typeof body?.id === "number" ? body.id : null;
  if (/^cf:x\d+$/.test(slotId)) extraId = Number(slotId.slice(4));
  let env = await liveEnv();
  if (slotId.startsWith("pol:")) {
    const r = await testPollinations(env);
    const message = r.ok ? "کلید Pollinations کار می‌کند." : r.reason === "not-configured" ? "هنوز کلید Pollinations ثبت نشده." : r.reason === "auth" ? "کلید Pollinations قبول نشد." : r.reason === "network" ? "از سرور به Pollinations وصل نشد." : "آزمایش اتصال انجام نشد.";
    // all Pollinations models share one key, so one result is shown on every Pollinations row
    const at = new Date().toISOString();
    for (const m of ["klein", "kontext", "flex", "mai27flash", "mai26flash", "mai27", "mai26"]) slotTests.set(`pol:${m}`, { ok: r.ok, message, at });
    return json(request, { ok: r.ok, reachable: r.reachable, tokenOk: r.tokenOk, accountOk: r.accountOk, ms: r.ms, message });
  }
  if (extraId != null) {
    const secret = process.env.BETTER_AUTH_SECRET?.trim() || "";
    const found = secret ? (await listCfExtras(secret)).find((x) => x.id === extraId) : undefined;
    if (!found) return json(request, { ok: false, error: "این حساب پیدا نشد." }, 404);
    env = { ...env, STENCIL_CF_ACCOUNT_ID: found.accountId, STENCIL_CF_API_TOKEN: found.token };
  }
  const result = await testCloudflare(env);
  const message =
    result.ok
      ? "کلادفلر از همین سرور در دسترس است و توکن کار می‌کند."
      : TEST_REASON_FA[result.reason ?? ""] || "آزمایش اتصال انجام نشد.";
  if (extraId != null) await saveCfExtraTest(extraId, result.ok, message).catch(() => undefined);
  else {
    primaryTest = { ok: result.ok, message, at: new Date().toISOString() };
    slotTests.set("cf:main", primaryTest);
  }
  return json(request, {
    ok: result.ok,
    reachable: result.reachable,
    tokenOk: result.tokenOk,
    accountOk: result.accountOk,
    ms: result.ms,
    message,
  });
}

async function configure(request: Request) {
  if (!(await ownerRequest(request))) {
    return json(request, { ok: false, error: "فقط مدیر استودیو می‌تواند این تنظیمات را ذخیره کند." }, 401);
  }
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (!secret) return json(request, { ok: false, error: "ذخیره روی سرور الان ممکن نیست." }, 503);
  const body = (await request.json().catch(() => null)) as {
    appKey?: unknown;
    cfAccountId?: unknown;
    cfApiToken?: unknown;
    pollinationsKey?: unknown;
    geminiKey?: unknown;
    openaiKey?: unknown;
    xaiKey?: unknown;
  } | null;
  const existing = await loadStoredSecrets(secret);
  const take = (v: unknown, prev: string) => (typeof v === "string" && v.trim() ? v.trim() : prev);
  const appKey = take(body?.appKey, existing?.appKey || process.env.STENCIL_APP_KEY?.trim() || "");
  const cfAccountId = take(body?.cfAccountId, existing?.cfAccountId || process.env.STENCIL_CF_ACCOUNT_ID?.trim() || "");
  const cfApiToken = take(body?.cfApiToken, existing?.cfApiToken || process.env.STENCIL_CF_API_TOKEN?.trim() || "");
  if (appKey.length < 12) return json(request, { ok: false, error: "رمز اپ باید حداقل ۱۲ حرف باشد." }, 400);
  if (!/^[a-fA-F0-9]{32}$/.test(cfAccountId)) return json(request, { ok: false, error: "شناسه حساب کلادفلر درست نیست." }, 400);
  if (cfApiToken.length < 20) return json(request, { ok: false, error: "توکن کلادفلر کامل نیست." }, 400);
  const opt = (v: unknown, prev: string) =>
    typeof v === "string" && v.trim() ? sealSecret(v, secret) : prev ? sealSecret(prev, secret) : "";
  await saveStoredSecrets({
    app_key_enc: sealSecret(appKey, secret),
    cf_account_id_enc: sealSecret(cfAccountId, secret),
    cf_api_token_enc: sealSecret(cfApiToken, secret),
    pollinations_key_enc: opt(body?.pollinationsKey, existing?.pollinationsKey ?? ""),
    gemini_key_enc: opt(body?.geminiKey, existing?.geminiKey ?? ""),
    openai_key_enc: opt(body?.openaiKey, existing?.openaiKey ?? ""),
    xai_key_enc: opt(body?.xaiKey, existing?.xaiKey ?? ""),
  });
  clearExhausted();
  primaryTest = null;
  return json(request, { ok: true, stored: { appKey: true, cloudflareAccount: true, cloudflareToken: true } });
}

const MAX_EXTRA_CF = 8;

/** Owner-only: save the order and on/off switches of every slot (accounts and models). */
async function saveSlots(request: Request) {
  if (!(await ownerRequest(request))) {
    return json(request, { ok: false, error: "فقط مدیر استودیو می‌تواند این تنظیمات را تغییر بدهد." }, 401);
  }
  const body = (await request.json().catch(() => null)) as { slots?: unknown } | null;
  const secret = process.env.BETTER_AUTH_SECRET?.trim() || "";
  const env = await liveEnv();
  const known = new Set(listSlots(env, await extraCreds(), null).map((s) => s.id));
  const prefs: SlotPref[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(body?.slots) ? (body!.slots as unknown[]) : []) {
    const it = item as { id?: unknown; enabled?: unknown };
    if (typeof it?.id !== "string" || !known.has(it.id) || seen.has(it.id)) continue;
    seen.add(it.id);
    prefs.push({ id: it.id, enabled: it.enabled !== false });
  }
  if (!prefs.length || !secret) return json(request, { ok: false, error: "فهرست معتبر نیست." }, 400);
  await saveSlotPrefs(prefs);
  clearExhausted();
  return json(request, { ok: true });
}

/** Owner-only: add / remove / reorder the extra Cloudflare accounts used when the main one hits its limit. */
async function manageExtras(request: Request, op: string) {
  if (!(await ownerRequest(request))) {
    return json(request, { ok: false, error: "فقط مدیر استودیو می‌تواند این تنظیمات را تغییر بدهد." }, 401);
  }
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (!secret) return json(request, { ok: false, error: "ذخیره روی سرور الان ممکن نیست." }, 503);
  const body = (await request.json().catch(() => null)) as { id?: unknown; dir?: unknown; cfAccountId?: unknown; cfApiToken?: unknown; label?: unknown } | null;
  if (op === "cf-add") {
    const accountId = typeof body?.cfAccountId === "string" ? body.cfAccountId.trim() : "";
    const token = typeof body?.cfApiToken === "string" ? body.cfApiToken.trim() : "";
    const label = typeof body?.label === "string" ? body.label.trim() : "";
    if (!/^[a-fA-F0-9]{32}$/.test(accountId)) return json(request, { ok: false, error: "شناسه حساب کلادفلر درست نیست." }, 400);
    if (token.length < 20) return json(request, { ok: false, error: "توکن کلادفلر کامل نیست." }, 400);
    const existing = await listCfExtras(secret);
    const main = (await liveEnv()).STENCIL_CF_ACCOUNT_ID?.trim().toLowerCase();
    if (existing.length >= MAX_EXTRA_CF) return json(request, { ok: false, error: "حداکثر ۸ حساب پشتیبان ممکن است." }, 400);
    if (main === accountId.toLowerCase() || existing.some((x) => x.accountId.toLowerCase() === accountId.toLowerCase())) {
      return json(request, { ok: false, error: "این حساب قبلاً ثبت شده است." }, 400);
    }
    const id = await addCfExtra(secret, accountId, token, label);
    clearExhausted();
    return json(request, { ok: true, id });
  }
  const id = typeof body?.id === "number" ? body.id : NaN;
  if (!Number.isInteger(id)) return json(request, { ok: false, error: "حساب نامعتبر است." }, 400);
  if (op === "cf-remove") {
    await removeCfExtra(id);
    clearExhausted();
    return json(request, { ok: true });
  }
  await moveCfExtra(id, body?.dir === "up" ? "up" : "down");
  return json(request, { ok: true });
}

export const Route = createFileRoute("/api/stencil-ai")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      GET: async ({ request }) => {
        const op = new URL(request.url).searchParams.get("op");
        if (op === "owner-status") return ownerStatus(request);
        return status(request);
      },
      POST: async ({ request }) => {
        try {
          const op = new URL(request.url).searchParams.get("op");
          if (op === "configure") return await configure(request);
          if (op === "test") return await testConnection(request);
          if (op === "slots-save") return await saveSlots(request);
          if (op === "cf-add" || op === "cf-remove" || op === "cf-move") return await manageExtras(request, op);
          if (op === "owner-status") return await ownerStatus(request);
          return await convert(request);
        } catch {
          return json(request, { ok: false, error: "انجام نشد." }, 400);
        }
      },
    },
  },
});
