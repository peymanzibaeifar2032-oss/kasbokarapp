import { createFileRoute } from "@tanstack/react-router";
import { auth, authConfigured } from "@/lib/auth/server";
import { isStudioOwnerEmail } from "@/lib/studio-owner";
import { allowRate, clientKey } from "@/lib/server/rate-limit";
import { loadStoredSecrets, saveStoredSecrets } from "@/lib/server/stencil-ai-store";
import {
  PROVIDERS,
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
  const result = await convertWithFallback({ image, small, aspect, model }, env);
  const attempts = result.attempts.map((a) => ({ provider: a.provider, ok: a.ok, status: a.status, reason: a.reason, code: a.code, detail: a.detail, ms: a.ms }));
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

async function ownerStatus(request: Request) {
  if (!(await ownerRequest(request))) {
    return json(request, { ok: false, error: "فقط مدیر استودیو می‌تواند این صفحه را ببیند." }, 401);
  }
  const base = process.env;
  const secret = base.BETTER_AUTH_SECRET?.trim() || "";
  const stored = secret ? await loadStoredSecrets(secret) : null;
  const flags = configFlags(base, stored);
  return json(request, {
    ok: true,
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
  if (!allowRate(`stencil-ai-test:${clientKey(request)}`, 8, 60 * 60 * 1000)) {
    return json(request, { ok: false, error: "چند بار پشت‌سرهم آزمایش شد. کمی بعد دوباره بزن." }, 429);
  }
  const env = await liveEnv();
  const result = await testCloudflare(env);
  const message =
    result.ok
      ? "کلادفلر از همین سرور در دسترس است و توکن کار می‌کند."
      : TEST_REASON_FA[result.reason ?? ""] || "آزمایش اتصال انجام نشد.";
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
  const appKey = take(body?.appKey, existing?.appKey ?? "");
  const cfAccountId = take(body?.cfAccountId, existing?.cfAccountId ?? "");
  const cfApiToken = take(body?.cfApiToken, existing?.cfApiToken ?? "");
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
  return json(request, { ok: true, stored: { appKey: true, cloudflareAccount: true, cloudflareToken: true } });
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
          if (op === "owner-status") return await ownerStatus(request);
          return await convert(request);
        } catch {
          return json(request, { ok: false, error: "انجام نشد." }, 400);
        }
      },
    },
  },
});
