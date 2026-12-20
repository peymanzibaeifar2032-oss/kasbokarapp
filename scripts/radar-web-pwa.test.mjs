import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const DIR = join(process.cwd(), "public/radar-web");
const REQUIRED = [
  "index.html", "styles.css", "core.js", "tab-home.js", "tab-chat.js",
  "tab-projects.js", "tab-radar.js", "tab-research.js", "tab-more.js",
  "app.js", "sw.js", "manifest.json", "manifest.webmanifest",
  "chat.html", "chat.js", "icon-192.png", "icon-512.png"
];

test("all required RADAR iPhone PWA files exist", () => {
  for (const f of REQUIRED) {
    assert.equal(existsSync(join(DIR, f)), true, "missing " + f);
  }
});

test("manifest.json and manifest.webmanifest are valid standalone Persian PWA manifests", () => {
  for (const name of ["manifest.json", "manifest.webmanifest"]) {
    const m = JSON.parse(readFileSync(join(DIR, name), "utf8"));
    assert.equal(m.display, "standalone");
    assert.equal(m.dir, "rtl");
    assert.equal(m.lang, "fa");
    assert.equal(m.start_url, "/radar-web/");
    assert.equal(m.scope, "/radar-web/");
    assert.ok(Array.isArray(m.icons) && m.icons.length >= 2);
  }
});

test("index.html includes iOS PWA meta tags, all 6 tabs, and voice call controls", () => {
  const html = readFileSync(join(DIR, "index.html"), "utf8");
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.match(html, /black-translucent/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /manifest\.json/);
  for (const tab of ["home", "chat", "projects", "radar", "research", "more"]) {
    assert.match(html, new RegExp('id="view-' + tab + '"'));
    assert.match(html, new RegExp('data-tab="' + tab + '"'));
  }
  assert.match(html, /id="voiceMuteBtn"/);
  assert.match(html, /id="voiceRetryBtn"/);
});

test("sw.js caches shell modules and bypasses /api/", () => {
  const sw = readFileSync(join(DIR, "sw.js"), "utf8");
  assert.match(sw, /radar-web-v14/);
  assert.match(sw, /u\.pathname\.startsWith\("\/api\/"\)/);
  for (const asset of ["/radar-web/core.js", "/radar-web/tab-radar.js", "/radar-web/tab-more.js", "/radar-web/manifest.json", "/radar-web/chat.html"]) {
    assert.ok(sw.includes(asset), "sw.js missing " + asset);
  }
});

test("core.js safeLink allows only http/https/mailto/tel and blocks dangerous schemes", () => {
  const src = readFileSync(join(DIR, "core.js"), "utf8");
  const sandbox = { window: {}, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, URL };
  vm.runInNewContext(src, sandbox);
  const { safeLink } = sandbox.window.RADAR;
  assert.equal(safeLink("https://kasbokarapp.com/test"), "https://kasbokarapp.com/test");
  assert.equal(safeLink("http://example.com"), "http://example.com/");
  assert.equal(safeLink("mailto:info@cleopatraink.com"), "mailto:info@cleopatraink.com");
  assert.equal(safeLink("tel:+17135550199"), "tel:+17135550199");
  assert.equal(safeLink("javascript:alert(1)"), null);
  assert.equal(safeLink("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(safeLink("vbscript:msgbox(1)"), null);
});

test("no hardcoded secrets in public/radar-web/", () => {
  for (const f of REQUIRED.filter((x) => /\.(html|js|css|json|webmanifest)$/.test(x))) {
    const content = readFileSync(join(DIR, f), "utf8");
    assert.doesNotMatch(content, /(sk-[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|gsk_[a-zA-Z0-9]{20,})/, "possible secret in " + f);
  }
});

test("tab-radar.js renders >0 opportunities from exact op=opportunities server response shape and treats empty cache as stale", async () => {
  const coreSrc = readFileSync(join(DIR, "core.js"), "utf8");
  const radarSrc = readFileSync(join(DIR, "tab-radar.js"), "utf8");
  const store = new Map([
    ["radar-web-token", "tok_test"],
    // Poisoned empty cache from earlier session should be treated as stale!
    ["radar-web-global-opp-v1", JSON.stringify({ updatedAt: Date.now(), items: [] })]
  ]);
  const rootEl = { innerHTML: "", querySelectorAll: () => [] };
  let fetchedUrl = "";
  const samplePayload = {
    ok: true, v: 1, updatedAt: Date.now(), updatedAtFa: "۲۸ آذر ۱۴۰۵، ۲۱:۳۰", count: 1,
    items: [{
      id: "studio.example/job", sourceUrl: "https://studio.example/job", sourceTitle: "Resident Tattoo Artist",
      titleFa: "استخدام تاتوآرتیست مقیم در دبی", studio: "Dubai Ink", countryFa: "امارات", cityFa: "دبی", countryCode: "AE",
      descriptionFa: "استودیو معتبر در دبی با درآمد عالی و اسپانسرشیپ ویزا.", payFa: "۷۰ درصد کمیسیون", payStated: true,
      perksFa: ["کمک برای ویزا", "محل اقامت"], taxMarketFa: "مالیات صفر", score: 88,
      reasonFa: "درآمد و امکانات عالی", postedFa: "امروز",
      contacts: [{ type: "email", label: "ایمیل", url: "mailto:jobs@studio.example" }]
    }]
  };
  const sandbox = {
    window: {},
    document: { getElementById: (id) => (id === "view-radar" ? rootEl : null) },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    fetch: async (url) => { fetchedUrl = String(url); return { ok: true, status: 200, json: async () => samplePayload }; },
    URL,
    setTimeout, clearTimeout,
  };
  vm.runInNewContext(coreSrc, sandbox);
  vm.runInNewContext(radarSrc, sandbox);
  sandbox.window.RADAR_TABS.radar.render();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(fetchedUrl, "/api/radar-research?op=opportunities");
  assert.match(rootEl.innerHTML, /استخدام تاتوآرتیست مقیم در دبی/);
  assert.match(rootEl.innerHTML, /mailto:jobs@studio\.example/);
  assert.match(rootEl.innerHTML, /۷۰ درصد کمیسیون/);
});
