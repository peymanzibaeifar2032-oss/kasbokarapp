import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appKeyOk, convertWithFallback, corsHeaders, enabledProviders, mergeStencilEnv, parseDataUrl, sealSecret, unsealSecret, unpackStoredRow, STENCIL_PROMPT } from "./stencil-ai.ts";

const PNG_1PX = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const img = parseDataUrl(`data:image/png;base64,${PNG_1PX}`, 10_000)!;

describe("stencil ai proxy", () => {
  it("is closed until STENCIL_APP_KEY is set, and compares keys exactly", () => {
    assert.equal(appKeyOk("anything", {}), false);
    assert.equal(appKeyOk("short", { STENCIL_APP_KEY: "short" }), false);
    const env = { STENCIL_APP_KEY: "a-long-app-key-123" };
    assert.equal(appKeyOk("a-long-app-key-123", env), true);
    assert.equal(appKeyOk("a-long-app-key-124", env), false);
    assert.equal(appKeyOk(null, env), false);
  });

  it("enables no provider without its own env vars (never reuses XAI_API_KEY)", () => {
    assert.deepEqual(enabledProviders({ XAI_API_KEY: "x" }), []);
    assert.deepEqual(enabledProviders({ STENCIL_CF_ACCOUNT_ID: "a" }).map((p) => p.id), []);
    assert.deepEqual(
      enabledProviders({ STENCIL_CF_ACCOUNT_ID: "a", STENCIL_CF_API_TOKEN: "t", STENCIL_GEMINI_API_KEY: "g" }).map((p) => p.id),
      ["cloudflare", "gemini"],
    );
  });

  it("only allows CORS for the Android app origin", () => {
    assert.equal(corsHeaders("https://evil.example")["Access-Control-Allow-Origin"], undefined);
    assert.equal(corsHeaders("https://appassets.androidplatform.net")["Access-Control-Allow-Origin"], "https://appassets.androidplatform.net");
  });

  it("validates data URLs and size", () => {
    assert.ok(img);
    assert.equal(parseDataUrl("data:text/html;base64,AAAA", 100), null);
    assert.equal(parseDataUrl(`data:image/png;base64,${PNG_1PX}`, 10), null);
  });

  it("falls back to the next provider when one is rate limited", async () => {
    const calls: string[] = [];
    const fake = (async (url: string) => {
      calls.push(String(url));
      if (String(url).includes("cloudflare")) return new Response("Too many requests", { status: 429 });
      return Response.json({ candidates: [{ content: { parts: [{ inlineData: { data: PNG_1PX } }] } }] });
    }) as unknown as typeof fetch;
    const env = { STENCIL_CF_ACCOUNT_ID: "a", STENCIL_CF_API_TOKEN: "t", STENCIL_GEMINI_API_KEY: "g" };
    const r = await convertWithFallback({ image: img, small: img, aspect: 0.6 }, env, fake, 5000);
    assert.equal(r.ok, true);
    assert.equal(r.ok && r.provider, "gemini");
    assert.equal(r.attempts[0]!.reason, "limit");
    assert.equal(calls.length, 2);
    assert.ok(r.ok && r.image.startsWith("data:image/png;base64,"));
  });

  it("reports failure (no throw) when every provider fails", async () => {
    const fake = (async () => new Response("billing required", { status: 400 })) as unknown as typeof fetch;
    const r = await convertWithFallback({ image: img }, { STENCIL_OPENAI_API_KEY: "o", STENCIL_XAI_API_KEY: "x" }, fake, 5000);
    assert.equal(r.ok, false);
    assert.deepEqual(r.attempts.map((a) => a.provider), ["openai", "xai"]);
    assert.equal(r.attempts[0]!.reason, "billing");
  });

  it("prompt asks for lines + stipple + white background", () => {
    for (const word of ["contour", "stippling", "white", "solid-black"]) assert.ok(STENCIL_PROMPT.includes(word));
  });
});


describe("stencil secret store", () => {
  const secret = "test-better-auth-secret";
  it("seals and unseals a value and rejects tampering", () => {
    const packed = sealSecret("hello-token", secret);
    assert.equal(packed.startsWith("v1:"), true);
    assert.equal(packed.includes("hello-token"), false);
    assert.equal(unsealSecret(packed, secret), "hello-token");
    assert.equal(unsealSecret(packed, "other-secret"), "");
    assert.equal(unsealSecret(packed.slice(0, -2) + "xx", secret), "");
  });

  it("lets process env override stored values", () => {
    const stored = { appKey: "stored-app-key-1", cfAccountId: "a".repeat(32), cfApiToken: "stored-token" };
    const merged = mergeStencilEnv({ STENCIL_APP_KEY: "env-app-key-123" }, stored);
    assert.equal(merged.STENCIL_APP_KEY, "env-app-key-123");
    assert.equal(merged.STENCIL_CF_API_TOKEN, "stored-token");
    assert.equal(merged.STENCIL_CF_ACCOUNT_ID, "a".repeat(32));
  });

  it("unpacks an encrypted row without exposing plaintext in the packed fields", () => {
    const row = {
      app_key_enc: sealSecret("stored-app-key-1", secret),
      cf_account_id_enc: sealSecret("b".repeat(32), secret),
      cf_api_token_enc: sealSecret("cf-token-value", secret),
    };
    const got = unpackStoredRow(row, secret);
    assert.equal(got?.appKey, "stored-app-key-1");
    assert.equal(got?.cfApiToken, "cf-token-value");
    assert.equal(JSON.stringify(row).includes("cf-token-value"), false);
  });
});
