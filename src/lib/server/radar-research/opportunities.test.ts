import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { safeLink, extractContacts, extractPage, buildItems, countryInfo, handleOpportunities, handleOpportunitiesHealth, resetOpportunitiesForTest, type Candidate } from "./opportunities.ts";
import { issueResearchToken } from "./token.ts";

test("safeLink allows only http/https/mailto/tel", () => {
  assert.ok(safeLink("https://example.com/job"));
  assert.ok(safeLink("http://example.com"));
  assert.ok(safeLink("mailto:jobs@studio.com"));
  assert.ok(safeLink("tel:+971501234567"));
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "intent://x", "file:///etc/passwd", "mailto:nope", ""]) assert.equal(safeLink(bad), null, bad);
});

test("contacts only from real page links/text", () => {
  const html = '<a href="mailto:london@sangbleu.tattoo">mail</a><a href="https://www.instagram.com/sangbleutattoolondon/">ig</a><a href="tel:442086160840">t</a><a href="javascript:evil()">x</a>';
  const p = extractPage(html, "https://london.sangbleu.tattoo/resident-tattoo-artist-job-vacancy");
  const c = extractContacts("https://london.sangbleu.tattoo/resident-tattoo-artist-job-vacancy", p.text, p.links);
  const urls = c.map((x) => x.url);
  assert.equal(c[0].type, "source");
  assert.ok(urls.includes("mailto:london@sangbleu.tattoo"));
  assert.ok(urls.some((u) => u.includes("instagram.com/sangbleutattoolondon")));
  assert.ok(urls.some((u) => u.startsWith("tel:")));
  assert.ok(!urls.some((u) => u.startsWith("javascript")));
});

const cand = (url: string, text: string, title = "Tattoo artist wanted"): Candidate => ({ url, title, snippet: "", text, links: [] });

test("buildItems drops invented URLs, never invents pay, sorts by score", () => {
  const cands = [
    cand("https://a.example/job1", "Resident tattoo artist in Dubai. 70% commission for the artist. Accommodation provided, marketing and bookings handled."),
    cand("https://b.example/job2", "Tattoo artist wanted in Berlin."),
  ];
  const items = buildItems(cands, [
    { url: "https://b.example/job2", titleFa: "استخدام تتو آرتیست در برلین", descriptionFa: "استودیویی در برلین به دنبال تتو آرتیست مقیم است و نمونه‌کار می‌خواهد.", payStated: true, payFa: "۵۰ درصد", countryCode: "DE" },
    { url: "https://evil.example/fake", titleFa: "فرصت جعلی", descriptionFa: "این لینک در نتایج جست‌وجو نبود و باید حذف شود." },
    { url: "https://a.example/job1", titleFa: "تتو آرتیست مقیم در دبی", descriptionFa: "استودیویی در دبی تتو آرتیست مقیم می‌خواهد و ۷۰ درصد کمیسیون و محل اقامت می‌دهد.", payStated: true, payFa: "۷۰ درصد کمیسیون برای آرتیست", countryCode: "AE" },
  ]);
  assert.equal(items.length, 2);
  assert.equal(items[0].sourceUrl, "https://a.example/job1");
  assert.ok(items[0].score > items[1].score);
  assert.equal(items[1].payFa, "در آگهی ذکر نشده");
  assert.equal(items[1].payStated, false);
  assert.ok(items.every((i) => i.contacts.every((c) => /^(https?|mailto|tel):/.test(c.url))));
});

test("country weights favour low-tax high-demand hubs", () => {
  assert.ok(countryInfo("AE", "").score > countryInfo("DE", "").score);
  assert.ok(countryInfo("", "studio in Houston, Texas").score > countryInfo("", "studio in New York").score);
});

test("handler: auth, daily cache, forced refresh + cooldown", async () => {
  resetOpportunitiesForTest();
  const secret = "x".repeat(40);
  const env = { RADAR_RESEARCH_TOKEN_SECRET: secret, RADAR_SEARCH_BASE_URL: "https://relay.example", RADAR_SEARCH_RELAY_SECRET: "y".repeat(32) };
  const token = issueResearchToken(secret, "test").token;
  const dir = mkdtempSync(join(tmpdir(), "opp-test-"));
  let searches = 0;
  const fetchImpl = async (url: string) => {
    if (url.endsWith("/search")) { searches++; return Response.json({ results: [{ url: "https://a.example/job1", title: "Resident tattoo artist wanted Dubai", content: "hiring" }] }); }
    return Response.json({ choices: [{ message: { content: JSON.stringify({ items: [{ url: "https://a.example/job1", titleFa: "تتو آرتیست مقیم در دبی", descriptionFa: "استودیویی در دبی تتو آرتیست مقیم استخدام می‌کند.", countryCode: "AE" }] }) } }] });
  };
  const pageFetch = async () => ({ text: "Dubai studio hiring resident tattoo artist", links: ["https://www.instagram.com/dubaitattoo/"] });
  let t = 1_800_000_000_000;
  const deps = { env, fetchImpl, pageFetch, cacheDir: dir, now: () => t };
  const req = (m: string, auth = true) => new Request("https://s/api/radar-research?op=opportunities", { method: m, headers: auth ? { authorization: "Bearer " + token } : {}, body: m === "POST" ? "{}" : undefined });
  assert.equal((await handleOpportunities(req("GET", false), deps)).status, 401);
  const r1 = await (await handleOpportunities(req("GET"), deps)).json();
  assert.equal(r1.count, 1); assert.equal(r1.cached, false); assert.equal(searches, 9);
  const r2 = await (await handleOpportunities(req("GET"), deps)).json();
  assert.equal(r2.cached, true); assert.equal(searches, 9);
  const r3 = await (await handleOpportunities(req("POST"), deps)).json();
  assert.equal(r3.cooldown, true);
  t += 11 * 60_000;
  const r4 = await (await handleOpportunities(req("POST"), deps)).json();
  assert.equal(r4.cached, false); assert.equal(searches, 18);
  t += 25 * 60 * 60_000;
  const r5 = await (await handleOpportunities(req("GET"), deps)).json();
  assert.equal(r5.refreshing, true);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(searches, 27);
});

test("handler never caches empty items when search fails, and falls back to real postings if LLM fails", async () => {
  resetOpportunitiesForTest();
  const secret = "x".repeat(40);
  const env = { RADAR_RESEARCH_TOKEN_SECRET: secret, RADAR_SEARCH_BASE_URL: "https://relay.example", RADAR_SEARCH_RELAY_SECRET: "y".repeat(32) };
  const token = issueResearchToken(secret, "test").token;
  const dir = mkdtempSync(join(tmpdir(), "opp-empty-test-"));
  const req = (m: string) => new Request("https://s/api/radar-research?op=opportunities", { method: m, headers: { authorization: "Bearer " + token }, body: m === "POST" ? "{}" : undefined });

  // 1) All searches return empty -> 502 error, NEVER caches empty items: []
  const emptySearchFetch = async () => Response.json({ results: [] });
  const rErr = await handleOpportunities(req("GET"), { env, fetchImpl: emptySearchFetch, pageFetch: async () => null, cacheDir: dir, now: () => 1_800_000_000_000 });
  assert.equal(rErr.status, 502);

  // 2) Next call finds real postings even if LLM fails -> deterministic real-posting fallback returns >0 items
  const llmFailFetch = async (url: string) => {
    if (url.endsWith("/search")) {
      return Response.json({ results: [{ url: "https://studio.example/hiring", title: "Resident tattoo artist wanted Dubai 70%", content: "70% commission, visa sponsorship and accommodation in Dubai." }] });
    }
    return new Response("upstream error", { status: 503 });
  };
  const pageFetch = async () => ({ text: "Dubai studio hiring resident tattoo artist 70% commission", links: ["mailto:jobs@studio.example"] });
  const rOk = await handleOpportunities(req("GET"), { env, fetchImpl: llmFailFetch, pageFetch, cacheDir: dir, now: () => 1_800_000_001_000 });
  assert.equal(rOk.status, 200);
  const body = await rOk.json();
  assert.equal(body.count, 1);
  assert.equal(body.items[0].sourceUrl, "https://studio.example/hiring");
  assert.ok(body.items[0].contacts.some((c: { url: string }) => c.url === "mailto:jobs@studio.example"));
});

test("when relay search returns 0 hits, Layer 2 live-fetches real studio career pages and health endpoint reports count > 0", async () => {
  resetOpportunitiesForTest();
  const secret = "x".repeat(40);
  const env = { RADAR_RESEARCH_TOKEN_SECRET: secret, RADAR_SEARCH_BASE_URL: "https://relay.example", RADAR_SEARCH_RELAY_SECRET: "y".repeat(32) };
  const dir = mkdtempSync(join(tmpdir(), "opp-direct-test-"));
  const emptyRelay = async () => new Response("rate limited", { status: 429 });
  const liveStudioPage = async (url: string) => ({
    text: "Hiring resident tattoo artist at our studio in Los Angeles California. 60/40 commission split and work visa sponsorship support for international artists. Apply via email.",
    links: ["mailto:jobs@studio.example", "https://www.instagram.com/studiotest/"],
  });
  const res = await handleOpportunitiesHealth(new Request("https://s/api/radar-research?op=opportunities-health&warm=1"), {
    env, fetchImpl: emptyRelay, pageFetch: liveStudioPage, cacheDir: dir, now: () => 1_800_000_000_000,
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.count >= 4, "expected direct studio pages to populate opportunities");
  assert.equal(body.diag.relayJobHits, 0);
  assert.ok(body.diag.directPageHits >= 4);
  assert.equal(body.diag.fallbackUsed, true);
});
