import { createFileRoute } from "@tanstack/react-router";
import { allowRate, clientKey } from "@/lib/server/rate-limit";
import {
  PROVIDERS,
  appKeyOk,
  convertWithFallback,
  corsHeaders,
  enabledProviders,
  parseDataUrl,
  providerEnabled,
} from "@/lib/server/stencil-ai";

// Isolated endpoint for the نقطه‌خط stencil app. Touches no database table and no other route.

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

function gate(request: Request) {
  const env = process.env;
  if (!env.STENCIL_APP_KEY?.trim()) return json(request, { ok: false, configured: false, error: "هوش مصنوعی روی سرور هنوز تنظیم نشده." }, 503);
  if (!appKeyOk(request.headers.get("x-stencil-key"), env)) return json(request, { ok: false, error: "کد اتصال اپ درست نیست." }, 401);
  return null;
}

async function status(request: Request) {
  const blocked = gate(request);
  if (blocked) return blocked;
  const env = process.env;
  return json(request, {
    ok: true,
    configured: enabledProviders(env).length > 0,
    providers: PROVIDERS.map((p) => ({ id: p.id, name: p.name, enabled: providerEnabled(p, env) })),
  });
}

async function convert(request: Request) {
  const blocked = gate(request);
  if (blocked) return blocked;
  const env = process.env;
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

export const Route = createFileRoute("/api/stencil-ai")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      GET: ({ request }) => status(request),
      POST: async ({ request }) => {
        try {
          return await convert(request);
        } catch {
          return json(request, { ok: false, error: "انجام نشد." }, 400);
        }
      },
    },
  },
});
