import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { appKeyOk, convertWithFallback, corsHeaders, enabledProviders, mergeStencilEnv, parseDataUrl, sealSecret, unsealSecret, unpackStoredRow, STENCIL_PROMPT, STENCIL_NEGATIVE_PROMPT, STENCIL_PROMPT_TRACING, STENCIL_PROMPT_GUIDED, promptWithAvoid, configFlags, testCloudflare, reasonFrom, safeDetail, failureMessageFa, nextQuotaResetIso, clearExhausted, exhaustedUntil, targetKey, buildTargets, listSlots, testPollinations, POLLINATIONS_MODELS } from "./stencil-ai.ts";

const PNG_1PX = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const img = parseDataUrl(`data:image/png;base64,${PNG_1PX}`, 10_000)!;

describe("stencil ai proxy", () => {
  beforeEach(() => clearExhausted());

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

  it("built-in prompt is a detailed faithful hatching stencil brief, not just the word sketch", () => {
    assert.equal(/\bsketch\b/i.test(STENCIL_PROMPT) && STENCIL_PROMPT.trim().toLowerCase() === "sketch", false);
    assert.ok(STENCIL_PROMPT.length > 400);
    for (const word of ["faithful", "contour", "hatching", "strands", "eyelashes", "solid black", "photo's own background", "white", "tattoo stencil"]) {
      assert.ok(STENCIL_PROMPT.includes(word), word);
    }
    assert.ok(STENCIL_PROMPT_TRACING.includes("lightbox"));
    assert.ok(STENCIL_PROMPT_GUIDED.includes("Image 0"));
    for (const word of ["watermark", "ink blobs", "changed hairstyle", "invented objects", "gray"]) {
      assert.ok(STENCIL_NEGATIVE_PROMPT.includes(word), word);
    }
    const combined = promptWithAvoid(STENCIL_PROMPT);
    assert.ok(combined.includes("Avoid the following"));
    assert.ok(combined.includes("watermark"));
    assert.ok(!combined.includes("sk-"));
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

describe("owner config flags and cloudflare test", () => {
  it("reports only booleans and never copies secret values into the flags object", () => {
    const stored = { appKey: "stored-app-key-1", cfAccountId: "a".repeat(32), cfApiToken: "cf-token-value" };
    const flags = configFlags({ STENCIL_APP_KEY: "env-app-key-123" }, stored);
    assert.deepEqual(flags.stored, { appKey: true, cloudflareAccount: true, cloudflareToken: true });
    assert.equal(flags.fromEnv.appKey, true);
    assert.equal(flags.fromEnv.cloudflareToken, false);
    const dumped = JSON.stringify(flags);
    assert.equal(dumped.includes("stored-app-key-1"), false);
    assert.equal(dumped.includes("cf-token-value"), false);
    assert.equal(dumped.includes("env-app-key-123"), false);
  });

  it("testCloudflare returns not-configured without calling the network", async () => {
    let calls = 0;
    const fake = (async () => { calls += 1; return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
    const r = await testCloudflare({}, fake, 1000);
    assert.equal(r.reason, "not-configured");
    assert.equal(r.ok, false);
    assert.equal(calls, 0);
  });

  it("testCloudflare reports a reachable auth failure without echoing the token", async () => {
    const urls: string[] = [];
    const fake = (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ success: false }), { status: 401 });
    }) as unknown as typeof fetch;
    const r = await testCloudflare({ STENCIL_CF_API_TOKEN: "cf-token-value", STENCIL_CF_ACCOUNT_ID: "b".repeat(32) }, fake, 1000);
    assert.equal(r.reachable, true);
    assert.equal(r.tokenOk, false);
    assert.equal(r.reason, "auth");
    assert.ok(urls[0]?.includes("tokens/verify"));
    assert.equal(JSON.stringify(r).includes("cf-token-value"), false);
  });

  it("testCloudflare reports a successful token and account probe", async () => {
    const fake = (async () => new Response(JSON.stringify({ success: true }), { status: 200 })) as unknown as typeof fetch;
    const r = await testCloudflare({ STENCIL_CF_API_TOKEN: "cf-token-value", STENCIL_CF_ACCOUNT_ID: "b".repeat(32) }, fake, 1000);
    assert.equal(r.ok, true);
    assert.equal(r.reachable, true);
    assert.equal(r.tokenOk, true);
    assert.equal(r.accountOk, true);
  });

  it("testCloudflare treats a network error as unreachable", async () => {
    const fake = (async () => { throw new Error("connect"); }) as unknown as typeof fetch;
    const r = await testCloudflare({ STENCIL_CF_API_TOKEN: "cf-token-value", STENCIL_CF_ACCOUNT_ID: "b".repeat(32) }, fake, 1000);
    assert.equal(r.reachable, false);
    assert.equal(r.ok, false);
    assert.equal(r.reason, "network");
  });
});

describe("stencil ai real failure reasons", () => {
  beforeEach(() => clearExhausted());

  const flagged = JSON.stringify({ errors: [{ message: "AiError: AiError: Your output has been flagged. Please choose another prompt / input image combination (23b9144d-8296-4db3-a66a-48bff2a30975)", code: 3030 }], success: false });
  const used = JSON.stringify({ errors: [{ message: "AiError: you have used up your daily free allocation of 10,000 neurons, please upgrade to Cloudflare's Workers Paid plan", code: 4006 }], success: false });

  it("classifies Cloudflare's content filter (code 3030) as refused, not as a generic http-400", () => {
    assert.equal(reasonFrom(400, flagged), "refused");
  });
  it("classifies the daily neuron allowance (4006) and 429 as limit", () => {
    assert.equal(reasonFrom(429, "x"), "limit");
    assert.equal(reasonFrom(400, used), "limit");
  });
  it("does not mistake words like 'generate' for a rate limit", () => {
    assert.equal(reasonFrom(400, "Unable to generate image from this input"), "http-400");
  });
  it("auth and billing keep their own reasons", () => {
    assert.equal(reasonFrom(401, ""), "auth-or-region");
    assert.equal(reasonFrom(402, "billing required"), "billing");
  });
  it("safeDetail strips request ids and never returns more than 160 chars", () => {
    const d = safeDetail(flagged);
    assert.ok(!/23b9144d/.test(d));
    assert.ok(d.includes("flagged"));
    assert.ok(safeDetail("x".repeat(500)).length <= 160);
  });
  it("convertWithFallback surfaces status, code and detail for a flagged image", async () => {
    const fake = (async () => new Response(flagged, { status: 400 })) as unknown as typeof fetch;
    const r = await convertWithFallback({ image: img }, { STENCIL_CF_ACCOUNT_ID: "a", STENCIL_CF_API_TOKEN: "tok-secret" }, fake, 5000);
    assert.equal(r.ok, false);
    const a = r.attempts[0]!;
    assert.equal(a.reason, "refused");
    assert.equal(a.status, 400);
    assert.equal(a.code, "3030");
    assert.ok(a.detail?.includes("flagged"));
    assert.ok(!JSON.stringify(r.attempts).includes("tok-secret"));
    assert.equal(r.attempts.length, 1); // refusals are not retried
  });
  it("retries once after a transient 5xx and then succeeds", async () => {
    let n = 0;
    const fake = (async () => {
      n++;
      if (n === 1) return new Response("bad gateway", { status: 502 });
      return Response.json({ result: { image: PNG_1PX } });
    }) as unknown as typeof fetch;
    const r = await convertWithFallback({ image: img }, { STENCIL_CF_ACCOUNT_ID: "a", STENCIL_CF_API_TOKEN: "t" }, fake, 5000);
    assert.equal(r.ok, true);
    assert.equal(n, 2);
    assert.deepEqual(r.attempts.map((a) => a.ok), [false, true]);
  });
  it("explains each reason in Persian, with the reset time for a limit", () => {
    assert.ok(failureMessageFa([{ provider: "cloudflare", ok: false, reason: "limit", ms: 1 }]).includes("۳:۳۰"));
    assert.ok(failureMessageFa([{ provider: "cloudflare", ok: false, reason: "refused", ms: 1 }]).includes("رد کرد"));
    assert.ok(failureMessageFa([{ provider: "cloudflare", ok: false, reason: "http-400", ms: 1 }]).includes("خطا داد"));
    assert.equal(nextQuotaResetIso(new Date("2026-12-04T17:30:00Z")), "2026-12-05T00:00:00.000Z");
  });

  it("moves to the next Cloudflare account on a daily-limit error, and skips the exhausted one afterwards", async () => {
    const accA = "a".repeat(32);
    const accB = "b".repeat(32);
    const calls: string[] = [];
    const fake = (async (url: string) => {
      calls.push(String(url).includes(accA) ? "A" : String(url).includes(accB) ? "B" : "other");
      if (String(url).includes(accA)) {
        return new Response(JSON.stringify({ errors: [{ code: 4006, message: "you have used up your daily free allocation of 10,000 neurons" }] }), { status: 429 });
      }
      return Response.json({ result: { image: PNG_1PX } });
    }) as unknown as typeof fetch;
    const env = { STENCIL_CF_ACCOUNT_ID: accA, STENCIL_CF_API_TOKEN: "tokA-secret-0000000000000" };
    const extra = [{ accountId: accB, token: "tokB-secret-0000000000000" }];
    const r1 = await convertWithFallback({ image: img }, env, fake, 5000, extra);
    assert.equal(r1.ok, true);
    assert.ok(r1.ok && r1.providerName.endsWith("#2"));
    assert.deepEqual(calls, ["A", "B"]);
    assert.deepEqual(r1.attempts.map((a) => [a.entry, a.ok, a.reason]), [[1, false, "limit"], [2, true, undefined]]);
    assert.ok(exhaustedUntil(targetKey("cloudflare", accA)) > Date.now());
    // second request must not touch the exhausted main account
    calls.length = 0;
    const r2 = await convertWithFallback({ image: img }, env, fake, 5000, extra);
    assert.equal(r2.ok, true);
    assert.deepEqual(calls, ["B"]);
    assert.equal(r2.attempts[0]!.ms, 0);
    assert.ok(!JSON.stringify([r1, r2]).includes("secret"));
  });

  it("fails only when every account is exhausted, then makes no calls until the reset", async () => {
    let n = 0;
    const fake = (async () => {
      n++;
      return new Response(JSON.stringify({ errors: [{ code: 4006, message: "daily free allocation used" }] }), { status: 429 });
    }) as unknown as typeof fetch;
    const env = { STENCIL_CF_ACCOUNT_ID: "a".repeat(32), STENCIL_CF_API_TOKEN: "t1" };
    const extra = [{ accountId: "b".repeat(32), token: "t2" }];
    const t0 = Date.parse("2026-12-15T10:00:00Z"); // 13:30 Tehran
    const r1 = await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0);
    assert.equal(r1.ok, false);
    assert.equal(n, 2);
    assert.ok(failureMessageFa(r1.attempts).includes("۳:۳۰"));
    const r2 = await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0 + 3_600_000);
    assert.equal(r2.ok, false);
    assert.equal(n, 2); // nothing was called
    // after the 00:00 UTC (03:30 Tehran) reset both are tried again
    await convertWithFallback({ image: img }, env, fake, 5000, extra, () => Date.parse("2026-12-16T00:00:01Z"));
    assert.equal(n, 4);
  });

  it("a plain rate limit only pauses an account for a few minutes; a 5xx falls through to the next account", async () => {
    const accA = "a".repeat(32);
    const accB = "b".repeat(32);
    const calls: string[] = [];
    let aMode: "rate" | "5xx" = "rate";
    const fake = (async (url: string) => {
      const who = String(url).includes(accA) ? "A" : "B";
      calls.push(who);
      if (who === "A") return aMode === "rate" ? new Response("Too many requests", { status: 429 }) : new Response("bad gateway", { status: 502 });
      return Response.json({ result: { image: PNG_1PX } });
    }) as unknown as typeof fetch;
    const env = { STENCIL_CF_ACCOUNT_ID: accA, STENCIL_CF_API_TOKEN: "t1" };
    const extra = [{ accountId: accB, token: "t2" }];
    const t0 = Date.parse("2026-12-15T10:00:00Z");
    await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0);
    assert.deepEqual(calls, ["A", "B"]);
    calls.length = 0;
    await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0 + 60_000);
    assert.deepEqual(calls, ["B"]); // still paused
    calls.length = 0;
    aMode = "5xx";
    const r = await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0 + 6 * 60_000);
    assert.equal(r.ok, true);
    assert.deepEqual(calls, ["A", "A", "B"]); // A retried once on 502, then B
  });

  it("buildTargets orders main account, extra accounts, then other providers, without duplicates", () => {
    const env = { STENCIL_CF_ACCOUNT_ID: "a".repeat(32), STENCIL_CF_API_TOKEN: "t", STENCIL_GEMINI_API_KEY: "g" };
    const t = buildTargets(env, [
      { accountId: "b".repeat(32), token: "t2" },
      { accountId: "a".repeat(32), token: "t3" },
      { accountId: "c".repeat(32), token: "t4" },
    ]);
    assert.deepEqual(t.map((x) => [x.p.id, x.entry]), [["cloudflare", 1], ["cloudflare", 2], ["cloudflare", 3], ["gemini", undefined]]);
  });

  it("fails over across mixed providers: Cloudflare main, Cloudflare extra, then Pollinations", async () => {
    const accA = "a".repeat(32);
    const accB = "b".repeat(32);
    const calls: string[] = [];
    const models: string[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("pollinations")) {
        calls.push("P");
        models.push(String((init!.body as FormData).get("model")));
        return Response.json({ data: [{ b64_json: PNG_1PX }] });
      }
      calls.push(u.includes(accA) ? "A" : "B");
      if (u.includes(accA)) return new Response(JSON.stringify({ errors: [{ code: 4006, message: "daily free allocation used" }] }), { status: 429 });
      return new Response("Too many requests", { status: 429 });
    }) as unknown as typeof fetch;
    const env = { STENCIL_CF_ACCOUNT_ID: accA, STENCIL_CF_API_TOKEN: "t1", STENCIL_POLLINATIONS_KEY: "pk-secret-123456" };
    const extra = [{ accountId: accB, token: "t2" }];
    const t0 = Date.parse("2026-12-15T10:00:00Z");
    const r1 = await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0);
    assert.equal(r1.ok, true);
    assert.equal(r1.ok && r1.provider, "pollinations");
    assert.ok(r1.ok && r1.providerName.includes("klein"));
    assert.deepEqual(calls, ["A", "B", "P"]);
    assert.deepEqual(models, ["klein"]);
    assert.deepEqual(r1.attempts.map((a) => a.slot), ["cf:main", "cf:x1", "pol:klein"]);
    // 1 minute later: A is exhausted until reset, B only paused for 5 minutes, so both are skipped
    calls.length = 0;
    await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0 + 60_000);
    assert.deepEqual(calls, ["P"]);
    // 6 minutes later B is tried again, A still skipped
    calls.length = 0;
    await convertWithFallback({ image: img }, env, fake, 5000, extra, () => t0 + 6 * 60_000);
    assert.deepEqual(calls, ["B", "P"]);
    assert.ok(!JSON.stringify(r1.attempts).includes("secret"));
  });

  it("an empty Pollinations balance (402) pauses all Pollinations models until the reset", async () => {
    const calls: string[] = [];
    const fake = (async (url: string) => {
      const u = String(url);
      calls.push(u.includes("pollinations") ? "P" : "G");
      if (u.includes("pollinations")) return new Response(JSON.stringify({ error: { message: "insufficient pollen balance" } }), { status: 402 });
      return Response.json({ candidates: [{ content: { parts: [{ inlineData: { data: PNG_1PX } }] } }] });
    }) as unknown as typeof fetch;
    const env = { STENCIL_POLLINATIONS_KEY: "pk-123456789", STENCIL_GEMINI_API_KEY: "g" };
    const prefs = [{ id: "pol:klein", enabled: true }, { id: "pol:kontext", enabled: true }, { id: "gemini", enabled: true }];
    const r = await convertWithFallback({ image: img }, env, fake, 5000, [], () => Date.parse("2026-12-15T10:00:00Z"), prefs);
    assert.equal(r.ok && r.provider, "gemini");
    assert.deepEqual(calls, ["P", "G"]); // kontext was skipped without a call
    assert.deepEqual(r.attempts.map((a) => [a.slot, a.reason]), [["pol:klein", "billing"], ["pol:kontext", "limit"], ["gemini", undefined]]);
  });

  it("multi-model selection: owner order, on/off switches and the model the app asks for", async () => {
    const seen: string[] = [];
    const fake = (async (_u: string, init?: RequestInit) => {
      seen.push(String((init!.body as FormData).get("model")));
      return Response.json({ data: [{ b64_json: PNG_1PX }] });
    }) as unknown as typeof fetch;
    const env = { STENCIL_POLLINATIONS_KEY: "pk-123456789", STENCIL_AGNES_API_KEY: "agnes-key" };
    // default: only FLUX.2 klein is on; the other models are off until the owner enables them
    assert.deepEqual(buildTargets(env).map((t) => t.slotId), ["pol:klein"]);
    const prefs = [
      { id: "pol:flex", enabled: true },
      { id: "pol:klein", enabled: false },
      { id: "pol:kontext", enabled: true },
      { id: "agnes", enabled: true },
      { id: "bogus", enabled: true },
    ];
    assert.deepEqual(buildTargets(env, [], prefs).map((t) => t.slotId), ["pol:flex", "pol:kontext"]); // klein off, agnes never called, bogus dropped
    await convertWithFallback({ image: img }, env, fake, 5000, [], Date.now, prefs);
    assert.deepEqual(seen, ["black-forest-labs/flux.2-flex"]);
    // the app picks a model: it goes first; a disabled or unknown id is ignored
    seen.length = 0;
    await convertWithFallback({ image: img, model: "pol:kontext" }, env, fake, 5000, [], Date.now, prefs);
    assert.deepEqual(seen, ["black-forest-labs/flux.1-kontext-pro"]);
    seen.length = 0;
    await convertWithFallback({ image: img, model: "pol:klein" }, env, fake, 5000, [], Date.now, prefs);
    assert.deepEqual(seen, ["black-forest-labs/flux.2-flex"]);
    seen.length = 0;
    await convertWithFallback({ image: img, model: "nonsense" }, env, fake, 5000, [], Date.now, prefs);
    assert.deepEqual(seen, ["black-forest-labs/flux.2-flex"]);
  });

  it("listSlots keeps the owner's order, appends new slots, and shows slots without keys as not ready", () => {
    const slots = listSlots({}, [], [{ id: "xai", enabled: false }, { id: "cf:main", enabled: true }]);
    assert.deepEqual(slots.slice(0, 2).map((s) => [s.id, s.enabled, s.ready]), [["xai", false, false], ["cf:main", true, false]]);
    assert.equal(slots.length, 1 + POLLINATIONS_MODELS.length + 3 + 1); // main + models + gemini/openai/xai + agnes
    const ids = slots.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.includes("agnes") && ids.includes("pol:mai27flash"));
    assert.equal(slots.find((s) => s.id === "agnes")!.wired, false);
  });

  it("testPollinations checks the key without generating anything", async () => {
    const ok = (async (u: string) => {
      assert.ok(String(u).endsWith("/account/balance"));
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    const bad = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    assert.equal((await testPollinations({ STENCIL_POLLINATIONS_KEY: "k" }, ok)).ok, true);
    assert.equal((await testPollinations({ STENCIL_POLLINATIONS_KEY: "k" }, bad)).reason, "auth");
    assert.equal((await testPollinations({}, ok)).reason, "not-configured");
  });
});
