/**
 * Stencil AI proxy for the نقطه‌خط Android app (com.peymanzibaeifar.stencil).
 *
 * - Every provider is OFF until its own server env var is set. Nothing here reuses the site's
 *   existing XAI_API_KEY, so turning this on can never spend the site's current credits by accident.
 * - Providers are tried in order; on a limit / error / timeout we move to the next one.
 * - The app always has an on-device fallback, so a failure here never blocks the user.
 * - Keys never leave the server and are never logged or echoed back.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const STENCIL_NEGATIVE_PROMPT = [
  "color, colour, full-color photograph, grayscale wash, gray gradients, grey tones, soft airbrush shading, blur, out of focus, painterly color,",
  "stray ink blobs in light areas, smudges, muddy grays,",
  "extra limbs, extra fingers, deformed hands, mutated anatomy,",
  "changed hairstyle, short hair instead of a long braid, haircut, bob cut,",
  "invented objects, extra weapons, added accessories that are not in the photo,",
  "text, letters, typography, signature, watermark, logo, frame, border, caption",
].join(" ");

/** Built-in English prompt. The app user never types a prompt; this is not a secret. */
export const STENCIL_PROMPT_FAITHFUL = [
  "Redraw this photo as a refined, high-clarity pen-and-pencil line art illustration, like a premium tattoo stencil and fine engraving.",
  "Stay strictly faithful to the photo: this is an exact line-for-line redraw, not a reinterpretation.",
  "Keep the exact same subject, face, likeness, expression, pose, head angle, proportions, composition and framing, with every element in the same position, size and shape as in the photo.",
  "Do not add, remove, move, resize or restyle anything: keep the same number and placement of flowers, petals, ribbons, strands and objects, the same hairline and hair length, and the same details on every object.",
  "Use thin, clean, uniform contour lines of equal weight around every form.",
  "Do all shading only with fine parallel hatching and light cross-hatching strokes that follow the form and curvature of the subject; never use smudges, soft gradients or gray wash.",
  "Draw hair as many flowing fine individual strands that follow its direction.",
  "Draw detailed eyes with small white highlights and individual eyelashes; draw the nose, lips and wrinkles with fine lines.",
  "Areas that are truly pure black or very dark in the photo (the deepest shadows, the inside of the mouth, dark or black hair, black clothing and black objects) stay solid black fills with clean edges, exactly where they are dark in the photo; never turn dark hair or dark areas white or light. Only the midtones and softer shadows use fine hatching.",
  "Keep the drawing mostly white and open, crisp and clean, with no noise.",
  "Redraw the photo's own background, the whole of it, as light, sparse line art in the same places: simple clear outlines of the background shapes and a few fine hatching strokes, much lighter than the subject.",
  "Do not add objects that are not in the photo, and do not draw the edges of the paper, the photo border, a frame or the surface behind the picture.",
  "Pure black lines on pure white paper only: no color, no gray, no stipple clumps, no text, no watermark, ready to print as a tattoo stencil.",
].join(" ");

/** Variant B: lightbox-tracing emphasis, still a faithful redraw of the same photo. */
export const STENCIL_PROMPT_TRACING = [
  "Trace the input photograph as a line-for-line tattoo stencil. This is a faithful technical redraw, not a stylized reinterpretation.",
  "Copy the exact outline of the person and every object in the photo.",
  "The contour of the head, the real length and fall of the hair (including a long braid if present), the real shape of any rifle or tool, the hands, and the clothing must match the photo exactly.",
  "Draw crisp black contour lines as if inking over a lightbox tracing of the photo.",
  "Shade only with very fine dense stipple dots (pen-and-ink / newspaper engraving): dense in shadows, sparse in midtones, pure white highlights.",
  "Turn fabric patterns into bold graphic black-and-white pattern, following the real checks and stripes.",
  "Pure black ink, pure white background, isolated subject, thermal-printer ready, high detail.",
  "No reimagining of the face, hair, or props.",
].join(" ");

/** Variant C: used when a second edge-guide image is also sent (FLUX input_image_1). */
export const STENCIL_PROMPT_GUIDED = [
  "Image 0 is the original photograph. Image 1 is a black-and-white edge-and-stipple guide derived from that same photograph.",
  "Redraw image 0 as a professional tattoo stencil, using image 1 only as a contour and shading guide.",
  "Preserve the exact pose, proportions, silhouette, long hair or braid if present, and the real shape of any rifle or object from image 0.",
  "Crisp black contour lines, fine dense stipple shading (dense shadows, sparse midtones, white highlights),",
  "bold graphic black textile patterns, pure black ink on a pure white background, isolated subject,",
  "no gray, no color, no text, high detail, thermal printer ready.",
].join(" ");

export const STENCIL_PROMPT = STENCIL_PROMPT_FAITHFUL;

export const STENCIL_PROMPT_VARIANTS = {
  faithful: STENCIL_PROMPT_FAITHFUL,
  tracing: STENCIL_PROMPT_TRACING,
  guided: STENCIL_PROMPT_GUIDED,
} as const;

export function promptWithAvoid(prompt: string, negative = STENCIL_NEGATIVE_PROMPT) {
  return `${prompt}

Avoid the following: ${negative}`;
}

export type StencilEnv = Record<string, string | undefined>;

export type ProviderId = "cloudflare" | "pollinations" | "gemini" | "openai" | "xai";

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  /** env vars that must ALL be set for the provider to be used */
  env: string[];
  freeTier: string;
  keyUrl: string;
};

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "cloudflare",
    name: "Cloudflare Workers AI (FLUX.2 klein)",
    env: ["STENCIL_CF_ACCOUNT_ID", "STENCIL_CF_API_TOKEN"],
    freeTier: "10,000 neurons/day free on the Workers Free plan",
    keyUrl: "https://dash.cloudflare.com/profile/api-tokens",
  },
  {
    id: "pollinations",
    name: "Pollinations (FLUX.2 klein)",
    env: ["STENCIL_POLLINATIONS_KEY"],
    freeTier: "free Quest credit, no card",
    keyUrl: "https://enter.pollinations.ai",
  },
  {
    id: "gemini",
    name: "Google Gemini image",
    env: ["STENCIL_GEMINI_API_KEY"],
    freeTier: "image models have no free API tier (billing required)",
    keyUrl: "https://aistudio.google.com/app/apikey",
  },
  {
    id: "openai",
    name: "OpenAI gpt-image",
    env: ["STENCIL_OPENAI_API_KEY"],
    freeTier: "no free API tier (billing required)",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "xai",
    name: "xAI Grok Imagine",
    env: ["STENCIL_XAI_API_KEY"],
    freeTier: "paid credits only",
    keyUrl: "https://console.x.ai",
  },
];

export function providerEnabled(p: ProviderInfo, env: StencilEnv) {
  return p.env.every((k) => Boolean(env[k]?.trim()));
}

export function enabledProviders(env: StencilEnv) {
  return PROVIDERS.filter((p) => providerEnabled(p, env));
}

/** Constant-time check of the app key sent in X-Stencil-Key against STENCIL_APP_KEY. */
export function appKeyOk(sent: string | null | undefined, env: StencilEnv) {
  const want = env.STENCIL_APP_KEY?.trim();
  if (!want || want.length < 12) return false; // not configured => closed
  const a = createHash("sha256").update(String(sent ?? "")).digest();
  const b = createHash("sha256").update(want).digest();
  return timingSafeEqual(a, b);
}

export const APP_ORIGIN = "https://appassets.androidplatform.net";

export function corsHeaders(origin: string | null): Record<string, string> {
  if (origin !== APP_ORIGIN) return {};
  return {
    "Access-Control-Allow-Origin": APP_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Stencil-Key",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export type ParsedImage = { mime: string; bytes: Buffer; b64: string; dataUrl: string };

export function parseDataUrl(value: unknown, maxBytes: number): ParsedImage | null {
  if (typeof value !== "string") return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!m) return null;
  const bytes = Buffer.from(m[2]!, "base64");
  if (!bytes.length || bytes.length > maxBytes) return null;
  return { mime: m[1]!, bytes, b64: m[2]!, dataUrl: value };
}

export type Attempt = { provider: ProviderId; ok: boolean; status?: number; reason?: string; code?: string; detail?: string; ms: number; /** 1-based position among the Cloudflare accounts (only set for cloudflare) */ entry?: number; /** slot id from the admin list, e.g. cf:main, pol:kontext */ slot?: string };
export type ConvertResult =
  | { ok: true; image: string; provider: ProviderId; providerName: string; attempts: Attempt[] }
  | { ok: false; attempts: Attempt[] };

type Fetcher = typeof fetch;

/** Short, secret-free summary of a provider error body (ids and long tokens removed). */
export function safeDetail(text: string) {
  let msg = text;
  try {
    const j = JSON.parse(text) as { errors?: { message?: string }[]; error?: { message?: string } | string; message?: string };
    msg = j.errors?.[0]?.message ?? (typeof j.error === "string" ? j.error : j.error?.message) ?? j.message ?? text;
  } catch {
    /* plain text body */
  }
  return String(msg)
    .replace(/\(?[0-9a-f]{8}-[0-9a-f-]{20,}\)?/gi, "")
    .replace(/[A-Za-z0-9_-]{32,}/g, "…")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

/** Cloudflare puts a numeric code in errors[0].code (3030 = output flagged, 4006 = daily neuron allowance used). */
function providerCode(text: string) {
  try {
    const j = JSON.parse(text) as { errors?: { code?: number | string }[] };
    const c = j.errors?.[0]?.code;
    return c == null ? "" : String(c);
  } catch {
    return "";
  }
}

export function reasonFrom(status: number, text: string) {
  const raw = text.toLowerCase();
  const code = providerCode(text);
  if (
    status === 429 ||
    code === "4006" ||
    /daily free allocation|neurons|too many requests|rate[ -]?limit|\bquota\b|exhausted/.test(raw)
  ) {
    return "limit";
  }
  if (status === 401 || status === 403) return "auth-or-region";
  if (/billing|credit|balance/.test(raw) || status === 402) return "billing";
  if (code === "3030" || /flagged|safety|moderat|policy|nsfw/.test(raw)) return "refused";
  return `http-${status}`;
}

class ProviderError extends Error {
  status: number;
  reason: string;
  code: string;
  detail: string;
  constructor(status: number, reason: string, code = "", detail = "") {
    super(reason);
    this.status = status;
    this.reason = reason;
    this.code = code;
    this.detail = detail;
  }
}

async function readError(res: Response): Promise<never> {
  const text = await res.text().catch(() => "");
  const body = text.slice(0, 1200);
  throw new ProviderError(res.status, reasonFrom(res.status, body), providerCode(body), safeDetail(body));
}

function pngOrJpegDataUrl(b64: string) {
  if (!b64 || b64.length > 12_000_000) return "";
  const head = Buffer.from(b64.slice(0, 16), "base64");
  const mime = head[0] === 0xff && head[1] === 0xd8 ? "image/jpeg" : head[0] === 0x52 && head[1] === 0x49 ? "image/webp" : "image/png";
  return `data:${mime};base64,${b64}`;
}

function outputSize(aspect: number) {
  const a = Number.isFinite(aspect) && aspect > 0.25 && aspect < 4 ? aspect : 1;
  const long = 1024;
  const w = a >= 1 ? long : Math.round((long * a) / 16) * 16;
  const h = a >= 1 ? Math.round(long / a / 16) * 16 : long;
  return { w: Math.max(256, w), h: Math.max(256, h) };
}

type CallInput = { image: ParsedImage; small: ParsedImage; aspect: number; prompt: string; guide?: ParsedImage; cfModel?: string };

/** Cloudflare FLUX models the app may pick; anything else falls back to the server default. */
export const CF_MODELS: Record<string, string> = { dev: "flux-2-dev", klein9: "flux-2-klein-9b", klein: "flux-2-klein-4b" };

async function callProvider(id: ProviderId, input: CallInput, env: StencilEnv, f: Fetcher, signal: AbortSignal): Promise<string> {
  const { w, h } = outputSize(input.aspect);
  if (id === "cloudflare") {
    // FLUX.2 dev first (sharper, more faithful); FLUX.2 klein as a same-account fallback.
    const primary = input.cfModel || env.STENCIL_CF_MODEL?.trim() || "flux-2-dev";
    const models = primary === "flux-2-klein-4b" ? [primary] : [primary, "flux-2-klein-4b"];
    let lastErr: unknown;
    for (const model of models) {
      const form = new FormData();
      form.append("prompt", promptWithAvoid(input.prompt));
      form.append("input_image_0", new Blob([new Uint8Array(input.small.bytes)], { type: input.small.mime }), "photo.jpg");
      if (input.guide) {
        form.append("input_image_1", new Blob([new Uint8Array(input.guide.bytes)], { type: input.guide.mime }), "guide.jpg");
      }
      form.append("width", String(w));
      form.append("height", String(h));
      const guidance = Number(env.STENCIL_CF_GUIDANCE);
      form.append("guidance", String(Number.isFinite(guidance) && guidance > 0 ? guidance : 4));
      try {
        const res = await f(
          `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.STENCIL_CF_ACCOUNT_ID!.trim())}/ai/run/@cf/black-forest-labs/${model}`,
          { method: "POST", headers: { Authorization: `Bearer ${env.STENCIL_CF_API_TOKEN!.trim()}` }, body: form, signal },
        );
        if (!res.ok) await readError(res);
        const j = (await res.json()) as { result?: { image?: string } };
        return pngOrJpegDataUrl(j.result?.image ?? "");
      } catch (err) {
        lastErr = err;
        // Only fall back when the model itself is unavailable; limits, 5xx and timeouts go to the normal chain.
        const unavailable = err instanceof ProviderError && [400, 403, 404].includes(err.status);
        if (!unavailable || signal.aborted) break;
      }
    }
    throw lastErr;
  }
  if (id === "pollinations") {
    const form = new FormData();
    form.append("prompt", promptWithAvoid(input.prompt));
    form.append("model", env.STENCIL_POLLINATIONS_MODEL?.trim() || "klein");
    form.append("image", new Blob([new Uint8Array(input.image.bytes)], { type: input.image.mime }), "photo.jpg");
    form.append("size", `${w}x${h}`);
    form.append("response_format", "b64_json");
    form.append("negative_prompt", STENCIL_NEGATIVE_PROMPT);
    const res = await f("https://gen.pollinations.ai/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.STENCIL_POLLINATIONS_KEY!.trim()}` },
      body: form,
      signal,
    });
    if (!res.ok) await readError(res);
    const j = (await res.json()) as { data?: { b64_json?: string }[] };
    return pngOrJpegDataUrl(j.data?.[0]?.b64_json ?? "");
  }
  if (id === "gemini") {
    const model = env.STENCIL_GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite-image";
    const res = await f(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.STENCIL_GEMINI_API_KEY!.trim() },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptWithAvoid(input.prompt) }, { inline_data: { mime_type: input.image.mime, data: input.image.b64 } }] }],
        generationConfig: { responseModalities: ["IMAGE"] },
      }),
      signal,
    });
    if (!res.ok) await readError(res);
    const j = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data?: string }; inline_data?: { data?: string } }[] } }[] };
    const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data || p.inline_data?.data);
    return pngOrJpegDataUrl(part?.inlineData?.data ?? part?.inline_data?.data ?? "");
  }
  if (id === "openai") {
    const form = new FormData();
    form.append("model", env.STENCIL_OPENAI_MODEL?.trim() || "gpt-image-1-mini");
    form.append("prompt", promptWithAvoid(input.prompt));
    form.append("image", new Blob([new Uint8Array(input.image.bytes)], { type: input.image.mime }), "photo.jpg");
    form.append("size", "auto");
    const res = await f("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.STENCIL_OPENAI_API_KEY!.trim()}` },
      body: form,
      signal,
    });
    if (!res.ok) await readError(res);
    const j = (await res.json()) as { data?: { b64_json?: string }[] };
    return pngOrJpegDataUrl(j.data?.[0]?.b64_json ?? "");
  }
  // xai
  const res = await f("https://api.x.ai/v1/images/edits", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.STENCIL_XAI_API_KEY!.trim()}` },
    body: JSON.stringify({
      model: env.STENCIL_XAI_MODEL?.trim() || "grok-imagine-image",
      prompt: promptWithAvoid(input.prompt),
      image: { url: input.image.dataUrl, type: "image_url" },
      response_format: "b64_json",
    }),
    signal,
  });
  if (!res.ok) await readError(res);
  const j = (await res.json()) as { data?: { b64_json?: string }[] };
  return pngOrJpegDataUrl(j.data?.[0]?.b64_json ?? "");
}

/** An extra Cloudflare account (own token), tried after the main one when it runs out of quota. */
export type CfExtra = { accountId: string; token: string; id?: number; label?: string };

// --- "exhausted until reset" memory -------------------------------------------------------------
// When an account hits its limit we remember it, so later requests skip it instead of burning a call each time.
// Daily limits last until the next quota reset (00:00 UTC = 03:30 Tehran); plain rate limits only 5 minutes.
const exhaustedMap = new Map<string, number>();
const RATE_COOLDOWN_MS = 5 * 60_000;

/** Stable, secret-free key for one provider account (hash of the account id, never the token). */
export function targetKey(provider: string, account = "") {
  return `${provider}:${createHash("sha256").update(account.trim()).digest("hex").slice(0, 12)}`;
}
export function exhaustedUntil(key: string, now = Date.now()) {
  const until = exhaustedMap.get(key) ?? 0;
  if (until <= now) {
    exhaustedMap.delete(key);
    return 0;
  }
  return until;
}
export function markExhausted(key: string, until: number) {
  exhaustedMap.set(key, until);
}
export function clearExhausted() {
  exhaustedMap.clear();
}
/** True when the error means the daily allowance is used up (as opposed to a short rate limit). */
export function isDailyLimit(e: { code?: string; detail?: string }) {
  return e.code === "4006" || /daily|allocation|neurons|quota|exhausted/i.test(e.detail ?? "");
}

// --- ordered slots (accounts and models) managed from the admin page ---------------------------------

export type SlotProvider = ProviderId | "agnes";
export type SlotCost = "free-quota" | "free-credit" | "paid" | "pending";

/** Pollinations image-to-image models that are not marked paid_only in its public catalog (checked 2026-12-15). */
export const POLLINATIONS_MODELS: { slot: string; model: string; name: string; defaultEnabled: boolean }[] = [
  { slot: "pol:klein", model: "klein", name: "Pollinations · FLUX.2 klein 4B", defaultEnabled: true },
  { slot: "pol:kontext", model: "black-forest-labs/flux.1-kontext-pro", name: "Pollinations · FLUX.1 Kontext Pro", defaultEnabled: false },
  { slot: "pol:flex", model: "black-forest-labs/flux.2-flex", name: "Pollinations · FLUX.2 flex", defaultEnabled: false },
  { slot: "pol:mai27flash", model: "microsoft/mai-image-2.7-flash", name: "Pollinations · MAI Image 2.7 flash", defaultEnabled: false },
  { slot: "pol:mai26flash", model: "microsoft/mai-image-2.6-flash", name: "Pollinations · MAI Image 2.6 flash", defaultEnabled: false },
  { slot: "pol:mai27", model: "microsoft/mai-image-2.7", name: "Pollinations · MAI Image 2.7", defaultEnabled: false },
  { slot: "pol:mai26", model: "microsoft/mai-image-2.6", name: "Pollinations · MAI Image 2.6", defaultEnabled: false },
];

export type SlotPref = { id: string; enabled: boolean };

export type SlotInfo = {
  id: string;
  provider: SlotProvider;
  kind: "cf-main" | "cf-extra" | "pollinations" | "other";
  name: string;
  model?: string;
  cost: SlotCost;
  /** false = shown in the panel but cannot be called yet (waiting for a key / API wiring) */
  wired: boolean;
  /** credentials are present */
  ready: boolean;
  enabled: boolean;
  /** exhaustion-memory key (Pollinations models share one balance, so they share one key) */
  key: string;
  extraId?: number;
  account?: string;
  env: StencilEnv;
};

/** Every slot in the owner's order. Unknown ids are dropped; new slots are appended in the default order. */
export function listSlots(env: StencilEnv, extraCf: CfExtra[] = [], prefs: SlotPref[] | null = null): SlotInfo[] {
  const has = (k: string) => Boolean(env[k]?.trim());
  const defaults: { s: SlotInfo; def: boolean }[] = [];
  const mainAccount = env.STENCIL_CF_ACCOUNT_ID?.trim() ?? "";
  defaults.push({
    def: true,
    s: {
      id: "cf:main", provider: "cloudflare", kind: "cf-main", name: "Cloudflare · حساب اصلی", cost: "free-quota",
      wired: true, ready: has("STENCIL_CF_ACCOUNT_ID") && has("STENCIL_CF_API_TOKEN"), enabled: true,
      key: targetKey("cloudflare", mainAccount), account: mainAccount, env,
    },
  });
  extraCf.forEach((x, i) => {
    const acc = x.accountId.trim();
    const tok = x.token.trim();
    defaults.push({
      def: true,
      s: {
        id: `cf:x${x.id ?? i + 1}`, provider: "cloudflare", kind: "cf-extra", name: x.label?.trim() ? `Cloudflare · ${x.label.trim()}` : `Cloudflare · حساب پشتیبان ${i + 1}`,
        cost: "free-quota", wired: true, ready: Boolean(acc && tok), enabled: true, key: targetKey("cloudflare", acc), extraId: x.id, account: acc,
        env: { ...env, STENCIL_CF_ACCOUNT_ID: acc, STENCIL_CF_API_TOKEN: tok },
      },
    });
  });
  for (const m of POLLINATIONS_MODELS) {
    const model = m.slot === "pol:klein" ? env.STENCIL_POLLINATIONS_MODEL?.trim() || m.model : m.model;
    defaults.push({
      def: m.defaultEnabled,
      s: {
        id: m.slot, provider: "pollinations", kind: "pollinations", name: m.name, model, cost: "free-credit", wired: true,
        ready: has("STENCIL_POLLINATIONS_KEY"), enabled: true, key: targetKey("pollinations"), env: { ...env, STENCIL_POLLINATIONS_MODEL: model },
      },
    });
  }
  const other: [string, ProviderId, string, string, SlotCost][] = [
    ["gemini", "gemini", "Google Gemini image", "STENCIL_GEMINI_API_KEY", "paid"],
    ["openai", "openai", "OpenAI gpt-image", "STENCIL_OPENAI_API_KEY", "paid"],
    ["xai", "xai", "xAI Grok Imagine", "STENCIL_XAI_API_KEY", "paid"],
  ];
  for (const [id, provider, name, envKey, cost] of other) {
    defaults.push({ def: true, s: { id, provider, kind: "other", name, cost, wired: true, ready: has(envKey), enabled: true, key: targetKey(id), env } });
  }
  // Agnes AI: slot only, waits for the owner's key (STENCIL_AGNES_API_KEY) and API wiring; never called.
  defaults.push({
    def: false,
    s: { id: "agnes", provider: "agnes", kind: "other", name: "Agnes AI (منتظر کلید)", cost: "pending", wired: false, ready: has("STENCIL_AGNES_API_KEY"), enabled: false, key: targetKey("agnes"), env },
  });
  const byId = new Map(defaults.map((d) => [d.s.id, d]));
  const out: SlotInfo[] = [];
  const used = new Set<string>();
  for (const p of prefs ?? []) {
    const d = byId.get(p.id);
    if (!d || used.has(p.id)) continue;
    used.add(p.id);
    out.push({ ...d.s, enabled: Boolean(p.enabled) });
  }
  for (const d of defaults) if (!used.has(d.s.id)) out.push({ ...d.s, enabled: d.def });
  return out;
}

type Target = { p: ProviderInfo; env: StencilEnv; key: string; entry?: number; slotId: string; name: string };

/** Ordered list of things to try. `preferred` (a slot id chosen by the app) is tried first when it is usable. */
export function buildTargets(env: StencilEnv, extraCf: CfExtra[] = [], prefs: SlotPref[] | null = null, preferred?: string): Target[] {
  const out: Target[] = [];
  const seen = new Set<string>();
  let cfN = 0;
  for (const s of listSlots(env, extraCf, prefs)) {
    if (!s.enabled || !s.ready || !s.wired) continue;
    const p = PROVIDERS.find((x) => x.id === s.provider);
    if (!p) continue;
    // one entry per Cloudflare account, one per Pollinations model, one per other provider
    const dedupe = s.kind === "pollinations" ? s.id : s.key;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push({ p, env: s.env, key: s.key, slotId: s.id, name: s.kind === "pollinations" ? s.name : s.provider === "cloudflare" ? p.name : p.name, entry: s.provider === "cloudflare" ? ++cfN : undefined });
  }
  const i = preferred ? out.findIndex((t) => t.slotId === preferred) : -1;
  if (i > 0) out.unshift(...out.splice(i, 1));
  return out;
}

/** Slot ids the app may send in "model" (besides the old dev / klein9 / klein Cloudflare aliases). */
export function isSlotModel(model: string | undefined) {
  return Boolean(model && /^(cf:main|cf:x\d+|pol:[a-z0-9]+|gemini|openai|xai)$/.test(model));
}

/**
 * Try every enabled provider/account/model in order until one returns an image.
 * A limit (429, 4006, quota text) moves on to the next entry and the exhausted one is skipped until the reset.
 */
export async function convertWithFallback(
  input: { image: ParsedImage; small?: ParsedImage | null; aspect?: number; model?: string },
  env: StencilEnv,
  f: Fetcher = fetch,
  timeoutMs = 75_000,
  extraCf: CfExtra[] = [],
  now: () => number = Date.now,
  prefs: SlotPref[] | null = null,
): Promise<ConvertResult> {
  const attempts: Attempt[] = [];
  const call: CallInput = { image: input.image, small: input.small ?? input.image, aspect: input.aspect ?? 1, prompt: STENCIL_PROMPT, cfModel: input.model ? CF_MODELS[input.model] : undefined };
  const preferred = isSlotModel(input.model) ? input.model : undefined;
  for (const t of buildTargets(env, extraCf, prefs, preferred)) {
    const p = t.p;
    if (exhaustedUntil(t.key, now())) {
      attempts.push({ provider: p.id, ok: false, status: 429, reason: "limit", detail: "skipped: limit already reached, waiting for reset", ms: 0, entry: t.entry, slot: t.slotId });
      continue;
    }
    for (let tryNo = 0; tryNo < 2; tryNo++) {
      const t0 = Date.now();
      try {
        const image = await callProvider(p.id, call, t.env, f, AbortSignal.timeout(timeoutMs));
        if (!image) throw new ProviderError(502, "empty");
        attempts.push({ provider: p.id, ok: true, ms: Date.now() - t0, entry: t.entry, slot: t.slotId });
        return { ok: true, image, provider: p.id, providerName: p.id === "pollinations" ? t.name : t.entry && t.entry > 1 ? `${p.name} #${t.entry}` : p.name, attempts };
      } catch (err) {
        const e = err instanceof ProviderError ? err : new ProviderError(504, err instanceof Error && err.name === "TimeoutError" ? "timeout" : "network");
        attempts.push({ provider: p.id, ok: false, status: e.status, reason: e.reason, code: e.code || undefined, detail: e.detail || undefined, ms: Date.now() - t0, entry: t.entry, slot: t.slotId });
        const reset = Date.parse(nextQuotaResetIso(new Date(now())));
        if (e.reason === "limit") markExhausted(t.key, isDailyLimit(e) ? reset : now() + RATE_COOLDOWN_MS);
        // Pollinations: an empty free-credit balance (402 / billing) lasts until the next daily reset.
        else if (e.reason === "billing" && p.id === "pollinations") markExhausted(t.key, reset);
        // A short network blip or a 5xx from the provider is worth one quick retry; limits, refusals and timeouts are not.
        const transient = e.reason === "network" || e.reason === "empty" || (e.status >= 500 && e.status !== 504);
        if (!transient || tryNo === 1) break;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }
  return { ok: false, attempts };
}

/** Tiny key check for Pollinations (reads the account balance; generates nothing, spends nothing). */
export async function testPollinations(env: StencilEnv, f: typeof fetch = fetch, timeoutMs = 12_000): Promise<CloudflareTest> {
  const key = env.STENCIL_POLLINATIONS_KEY?.trim() ?? "";
  if (!key) return { ok: false, reachable: false, tokenOk: false, accountOk: false, ms: 0, reason: "not-configured" };
  const t0 = Date.now();
  try {
    const res = await f("https://gen.pollinations.ai/account/balance", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(timeoutMs) });
    void res.arrayBuffer().catch(() => undefined);
    const ms = Date.now() - t0;
    if (res.status === 401 || res.status === 403) return { ok: false, reachable: true, tokenOk: false, accountOk: false, ms, reason: "auth" };
    if (!res.ok) return { ok: false, reachable: true, tokenOk: false, accountOk: false, ms, reason: `http-${res.status}` };
    return { ok: true, reachable: true, tokenOk: true, accountOk: true, ms };
  } catch {
    return { ok: false, reachable: false, tokenOk: false, accountOk: false, ms: Date.now() - t0, reason: "network" };
  }
}

const STORE_PREFIX = "stencil-ai-v1:";

function sealKey(secret: string) {
  return createHash("sha256").update(STORE_PREFIX + secret).digest();
}

/** Encrypt a secret for storage. Returns empty string for empty input. Never logs the plaintext. */
export function sealSecret(plain: string, serverSecret: string) {
  const text = plain.trim();
  if (!text) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealKey(serverSecret), iv);
  const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function unsealSecret(stored: string | null | undefined, serverSecret: string) {
  const raw = stored?.trim() ?? "";
  if (!raw) return "";
  const parts = raw.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return "";
  try {
    const iv = Buffer.from(parts[1]!, "base64");
    const tag = Buffer.from(parts[2]!, "base64");
    const enc = Buffer.from(parts[3]!, "base64");
    const decipher = createDecipheriv("aes-256-gcm", sealKey(serverSecret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export type StoredStencilSecrets = {
  appKey: string;
  cfAccountId: string;
  cfApiToken: string;
  pollinationsKey?: string;
  geminiKey?: string;
  openaiKey?: string;
  xaiKey?: string;
};

/** Env wins over stored values so a later .env still takes precedence. */
export function mergeStencilEnv(env: StencilEnv, stored: StoredStencilSecrets | null): StencilEnv {
  const out: StencilEnv = { ...env };
  if (!stored) return out;
  const put = (name: string, value: string) => {
    if (!env[name]?.trim() && value.trim()) out[name] = value.trim();
  };
  put("STENCIL_APP_KEY", stored.appKey);
  put("STENCIL_CF_ACCOUNT_ID", stored.cfAccountId);
  put("STENCIL_CF_API_TOKEN", stored.cfApiToken);
  if (stored.pollinationsKey) put("STENCIL_POLLINATIONS_KEY", stored.pollinationsKey);
  if (stored.geminiKey) put("STENCIL_GEMINI_API_KEY", stored.geminiKey);
  if (stored.openaiKey) put("STENCIL_OPENAI_API_KEY", stored.openaiKey);
  if (stored.xaiKey) put("STENCIL_XAI_API_KEY", stored.xaiKey);
  return out;
}

export function unpackStoredRow(
  row: {
    app_key_enc?: string;
    cf_account_id_enc?: string;
    cf_api_token_enc?: string;
    pollinations_key_enc?: string;
    gemini_key_enc?: string;
    openai_key_enc?: string;
    xai_key_enc?: string;
  } | null,
  serverSecret: string,
): StoredStencilSecrets | null {
  if (!row) return null;
  const appKey = unsealSecret(row.app_key_enc, serverSecret);
  if (!appKey) return null;
  return {
    appKey,
    cfAccountId: unsealSecret(row.cf_account_id_enc, serverSecret),
    cfApiToken: unsealSecret(row.cf_api_token_enc, serverSecret),
    pollinationsKey: unsealSecret(row.pollinations_key_enc, serverSecret) || undefined,
    geminiKey: unsealSecret(row.gemini_key_enc, serverSecret) || undefined,
    openaiKey: unsealSecret(row.openai_key_enc, serverSecret) || undefined,
    xaiKey: unsealSecret(row.xai_key_enc, serverSecret) || undefined,
  };
}


export type ConfigFlags = {
  appKey: boolean;
  cloudflareAccount: boolean;
  cloudflareToken: boolean;
};

export function configFlags(env: StencilEnv, stored: StoredStencilSecrets | null): { stored: ConfigFlags; fromEnv: ConfigFlags } {
  return {
    stored: {
      appKey: Boolean(stored?.appKey?.trim()),
      cloudflareAccount: Boolean(stored?.cfAccountId?.trim()),
      cloudflareToken: Boolean(stored?.cfApiToken?.trim()),
    },
    fromEnv: {
      appKey: Boolean(env.STENCIL_APP_KEY?.trim()),
      cloudflareAccount: Boolean(env.STENCIL_CF_ACCOUNT_ID?.trim()),
      cloudflareToken: Boolean(env.STENCIL_CF_API_TOKEN?.trim()),
    },
  };
}

export type CloudflareTest = {
  ok: boolean;
  reachable: boolean;
  tokenOk: boolean;
  accountOk: boolean;
  ms: number;
  reason?: string;
};

/** Tiny reachability + token check. Does not generate an image and never returns secret values. */
export async function testCloudflare(env: StencilEnv, f: typeof fetch = fetch, timeoutMs = 12_000): Promise<CloudflareTest> {
  const token = env.STENCIL_CF_API_TOKEN?.trim() ?? "";
  const account = env.STENCIL_CF_ACCOUNT_ID?.trim() ?? "";
  if (!token || !account) {
    return { ok: false, reachable: false, tokenOk: false, accountOk: false, ms: 0, reason: "not-configured" };
  }
  const t0 = Date.now();
  const headers = { Authorization: `Bearer ${token}` };
  const ms = () => Date.now() - t0;
  try {
    const verify = await f("https://api.cloudflare.com/client/v4/user/tokens/verify", {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    void verify.arrayBuffer().catch(() => undefined);
    if (verify.status === 401 || verify.status === 403) {
      return { ok: false, reachable: true, tokenOk: false, accountOk: false, ms: ms(), reason: "auth" };
    }
    if (!verify.ok) {
      return { ok: false, reachable: true, tokenOk: false, accountOk: false, ms: ms(), reason: `http-${verify.status}` };
    }
    const models = await f(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/models/search?per_page=1`,
      { headers, signal: AbortSignal.timeout(timeoutMs) },
    );
    void models.arrayBuffer().catch(() => undefined);
    if (models.status === 401 || models.status === 403) {
      return { ok: false, reachable: true, tokenOk: true, accountOk: false, ms: ms(), reason: "account-or-permission" };
    }
    if (models.status === 404) {
      return { ok: false, reachable: true, tokenOk: true, accountOk: false, ms: ms(), reason: "account" };
    }
    if (!models.ok) {
      return { ok: false, reachable: true, tokenOk: true, accountOk: false, ms: ms(), reason: `http-${models.status}` };
    }
    return { ok: true, reachable: true, tokenOk: true, accountOk: true, ms: ms() };
  } catch {
    return { ok: false, reachable: false, tokenOk: false, accountOk: false, ms: ms(), reason: "network" };
  }
}


/** Plain Persian explanation of why every provider failed, from the real per-provider reasons. */
export function failureMessageFa(attempts: Attempt[]) {
  const reasons = attempts.map((a) => a.reason || "");
  const tried = attempts.map((a) => a.provider).filter(Boolean).join("، ");
  if (reasons.includes("limit")) {
    return "سهمیه رایگان هوش مصنوعی برای امروز تمام شده. حدود ساعت ۳:۳۰ بامداد به وقت تهران دوباره پر می‌شود. نسخه آفلاین را داری.";
  }
  if (reasons.includes("refused")) {
    return "سرویس هوش مصنوعی این عکس را رد کرد. عکس دیگری امتحان کن یا از نسخه آفلاین استفاده کن.";
  }
  if (reasons.includes("auth-or-region")) {
    return "توکن یا دسترسی سرور قبول نشد. کلید را در تنظیمات سرور بررسی کن.";
  }
  if (reasons.includes("billing")) {
    return "سرویس هوش مصنوعی به پرداخت یا اعتبار نیاز دارد.";
  }
  if (reasons.includes("timeout") || reasons.includes("network")) {
    return `وصل شدن به سرویس طول کشید یا قطع شد. سرویس‌های امتحان‌شده: ${tried || "نامشخص"}. چند لحظه بعد دوباره امتحان کن.`;
  }
  return `سرویس هوش مصنوعی خطا داد. سرویس‌های امتحان‌شده: ${tried || "هیچ"}. دوباره امتحان کن یا از فیلتر آفلاین استفاده کن.`;
}

/** Next 00:00 UTC (when Cloudflare's free neurons refill), as an ISO string. */
export function nextQuotaResetIso(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
}
