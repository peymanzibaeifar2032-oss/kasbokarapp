import { createFileRoute } from "@tanstack/react-router";
import { auth, authConfigured } from "@/lib/auth/server";
import { isStudioOwnerEmail } from "@/lib/studio-owner";
import { allowRate, clientKey } from "@/lib/server/rate-limit";
import { loadStoredSecrets, saveStoredSecrets } from "@/lib/server/stencil-ai-store";
import {
  PROVIDERS,
  appKeyOk,
  convertWithFallback,
  corsHeaders,
  enabledProviders,
  mergeStencilEnv,
  parseDataUrl,
  providerEnabled,
  sealSecret,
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
  return json(request, {
    ok: true,
    configured: enabledProviders(gated).length > 0,
    providers: PROVIDERS.map((p) => ({ id: p.id, name: p.name, enabled: providerEnabled(p, gated) })),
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
  const body = (await request.json().catch(() => null)) as { image?: unknown; imageSmall?: unknown; aspect?: unknown } | null;
  const image = parseDataUrl(body?.image, 1_600_000);
  if (!image) return json(request, { ok: false, error: "عکس معتبر نیست." }, 400);
  const small = parseDataUrl(body?.imageSmall, 400_000);
  const aspect = typeof body?.aspect === "number" ? body.aspect : 1;
  const result = await convertWithFallback({ image, small, aspect }, env);
  const attempts = result.attempts.map((a) => ({ provider: a.provider, ok: a.ok, reason: a.reason, ms: a.ms }));
  if (!result.ok) {
    return json(request, { ok: false, error: "همه سرویس‌های هوش مصنوعی الان محدود یا در دسترس نیستند.", attempts }, 502);
  }
  return json(request, { ok: true, image: result.image, provider: result.providerName, attempts });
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
  const appKey = typeof body?.appKey === "string" ? body.appKey.trim() : "";
  const cfAccountId = typeof body?.cfAccountId === "string" ? body.cfAccountId.trim() : "";
  const cfApiToken = typeof body?.cfApiToken === "string" ? body.cfApiToken.trim() : "";
  if (appKey.length < 12) return json(request, { ok: false, error: "رمز اپ باید حداقل ۱۲ حرف باشد." }, 400);
  if (!/^[a-fA-F0-9]{32}$/.test(cfAccountId)) return json(request, { ok: false, error: "شناسه حساب کلادفلر درست نیست." }, 400);
  if (cfApiToken.length < 20) return json(request, { ok: false, error: "توکن کلادفلر کامل نیست." }, 400);
  const opt = (v: unknown) => (typeof v === "string" && v.trim() ? sealSecret(v, secret) : "");
  await saveStoredSecrets({
    app_key_enc: sealSecret(appKey, secret),
    cf_account_id_enc: sealSecret(cfAccountId, secret),
    cf_api_token_enc: sealSecret(cfApiToken, secret),
    pollinations_key_enc: opt(body?.pollinationsKey),
    gemini_key_enc: opt(body?.geminiKey),
    openai_key_enc: opt(body?.openaiKey),
    xai_key_enc: opt(body?.xaiKey),
  });
  return json(request, { ok: true, stored: { appKey: true, cloudflare: true } });
}

export const Route = createFileRoute("/api/stencil-ai")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      GET: ({ request }) => status(request),
      POST: async ({ request }) => {
        try {
          const op = new URL(request.url).searchParams.get("op");
          if (op === "configure") return await configure(request);
          return await convert(request);
        } catch {
          return json(request, { ok: false, error: "انجام نشد." }, 400);
        }
      },
    },
  },
});
