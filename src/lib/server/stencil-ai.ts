/**
 * Stencil AI proxy for the نقطه‌خط Android app (com.peymanzibaeifar.stencil).
 *
 * - Every provider is OFF until its own server env var is set. Nothing here reuses the site's
 *   existing XAI_API_KEY, so turning this on can never spend the site's current credits by accident.
 * - Providers are tried in order; on a limit / error / timeout we move to the next one.
 * - The app always has an on-device fallback, so a failure here never blocks the user.
 * - Keys never leave the server and are never logged or echoed back.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export const STENCIL_PROMPT = [
  "Redraw this exact photo as a black-and-white tattoo stencil illustration on a pure white background.",
  "Crisp, confident pure-black contour lines for every major form, edge and clothing fold.",
  "All shading done ONLY with fine stippling dots: dense dots in shadows, sparse dots in mid-tones, pure white highlights.",
  "Dark patterns (checks, zigzags, prints) become bold solid-black graphic shapes; hair becomes flowing line strands with solid black in the darkest parts.",
  "Remove the background completely so the subject stands isolated on clean white.",
  "Keep the exact pose, proportions, composition, details and identity of the original.",
  "No grey wash, no gradients, no colour, no text, no signature, no watermark, no frame.",
].join(" ");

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

export type Attempt = { provider: ProviderId; ok: boolean; status?: number; reason?: string; ms: number };
export type ConvertResult =
  | { ok: true; image: string; provider: ProviderId; providerName: string; attempts: Attempt[] }
  | { ok: false; attempts: Attempt[] };

type Fetcher = typeof fetch;

function reasonFrom(status: number, text: string) {
  const raw = text.toLowerCase();
  if (status === 429 || raw.includes("rate") || raw.includes("quota") || raw.includes("exhausted")) return "limit";
  if (status === 401 || status === 403) return "auth-or-region";
  if (raw.includes("billing") || raw.includes("credit") || raw.includes("balance") || status === 402) return "billing";
  if (raw.includes("safety") || raw.includes("moderat") || raw.includes("policy")) return "refused";
  return `http-${status}`;
}

class ProviderError extends Error {
  status: number;
  reason: string;
  constructor(status: number, reason: string) {
    super(reason);
    this.status = status;
    this.reason = reason;
  }
}

async function readError(res: Response): Promise<never> {
  const text = await res.text().catch(() => "");
  throw new ProviderError(res.status, reasonFrom(res.status, text.slice(0, 400)));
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

type CallInput = { image: ParsedImage; small: ParsedImage; aspect: number; prompt: string };

async function callProvider(id: ProviderId, input: CallInput, env: StencilEnv, f: Fetcher, signal: AbortSignal): Promise<string> {
  const { w, h } = outputSize(input.aspect);
  if (id === "cloudflare") {
    const form = new FormData();
    form.append("prompt", input.prompt);
    form.append("input_image_0", new Blob([new Uint8Array(input.small.bytes)], { type: input.small.mime }), "photo.jpg");
    form.append("width", String(w));
    form.append("height", String(h));
    const res = await f(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.STENCIL_CF_ACCOUNT_ID!.trim())}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`,
      { method: "POST", headers: { Authorization: `Bearer ${env.STENCIL_CF_API_TOKEN!.trim()}` }, body: form, signal },
    );
    if (!res.ok) await readError(res);
    const j = (await res.json()) as { result?: { image?: string } };
    return pngOrJpegDataUrl(j.result?.image ?? "");
  }
  if (id === "pollinations") {
    const form = new FormData();
    form.append("prompt", input.prompt);
    form.append("model", env.STENCIL_POLLINATIONS_MODEL?.trim() || "klein");
    form.append("image", new Blob([new Uint8Array(input.image.bytes)], { type: input.image.mime }), "photo.jpg");
    form.append("size", `${w}x${h}`);
    form.append("response_format", "b64_json");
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
        contents: [{ parts: [{ text: input.prompt }, { inline_data: { mime_type: input.image.mime, data: input.image.b64 } }] }],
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
    form.append("prompt", input.prompt);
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
      prompt: input.prompt,
      image: { url: input.image.dataUrl, type: "image_url" },
      response_format: "b64_json",
    }),
    signal,
  });
  if (!res.ok) await readError(res);
  const j = (await res.json()) as { data?: { b64_json?: string }[] };
  return pngOrJpegDataUrl(j.data?.[0]?.b64_json ?? "");
}

/** Try every configured provider in order until one returns an image. */
export async function convertWithFallback(
  input: { image: ParsedImage; small?: ParsedImage | null; aspect?: number },
  env: StencilEnv,
  f: Fetcher = fetch,
  timeoutMs = 75_000,
): Promise<ConvertResult> {
  const attempts: Attempt[] = [];
  const call: CallInput = { image: input.image, small: input.small ?? input.image, aspect: input.aspect ?? 1, prompt: STENCIL_PROMPT };
  for (const p of enabledProviders(env)) {
    const t0 = Date.now();
    try {
      const image = await callProvider(p.id, call, env, f, AbortSignal.timeout(timeoutMs));
      if (!image) throw new ProviderError(502, "empty");
      attempts.push({ provider: p.id, ok: true, ms: Date.now() - t0 });
      return { ok: true, image, provider: p.id, providerName: p.name, attempts };
    } catch (err) {
      const e = err instanceof ProviderError ? err : new ProviderError(504, err instanceof Error && err.name === "TimeoutError" ? "timeout" : "network");
      attempts.push({ provider: p.id, ok: false, status: e.status, reason: e.reason, ms: Date.now() - t0 });
    }
  }
  return { ok: false, attempts };
}
