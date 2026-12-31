const CACHE = "lingua-ai-pwa-3.10.0";
const SHELL = [
  "/lingua/",
  "/lingua/index.html",
  "/lingua/app.css",
  "/lingua/app.js",
  "/lingua/phase3.js",
  "/lingua/phase4.js",
  "/lingua/pwa.js",
  "/lingua/manifest.webmanifest",
  "/lingua/data/content.js",
  "/lingua/data/pron.js",
  "/lingua/data/tutor.js",
  "/lingua/data/stories.js",
  "/lingua/data/idioms.js",
  "/lingua/writing.js",
  "/lingua/master_lesson.js",
  "/lingua/worldclass.js",
  "/lingua/home_path.js",
  "/lingua/motivation.js",
  "/lingua/smart_upgrade.js",
  "/lingua/data_loader.js",
  "/lingua/speaking.js",
  "/lingua/data/speaking_dialogues_v390.js",
  "/lingua/tattoo_shop.js",
  "/lingua/data/tattoo_shop_data.js",
  "/lingua/data/glossary.js",
  "/lingua/data/missions.js",
  "/lingua/data/master_lessons_pre_a1_u1.js",
  "/lingua/data/master_lessons_c2_final.js",
  "/lingua/data/master_lessons_c1_final.js",
  "/lingua/data/master_lessons_b2_final.js",
  "/lingua/data/master_lessons_b1_final.js",
  "/lingua/data/master_lessons_a1_final.js",
  "/lingua/data/master_lessons_a2_final.js",
  "/lingua/data/master_lessons_pre_a1_final.js",
  "/lingua/data/master_lessons_c1_u1.js",
  "/lingua/data/master_lessons_c1_u2.js",
  "/lingua/data/master_lessons_c1_u3.js",
  "/lingua/data/master_lessons_c1_u4.js",
  "/lingua/data/master_lessons_c1_u5.js",
  "/lingua/data/master_lessons_c2_u1.js",
  "/lingua/data/master_lessons_c2_u2.js",
  "/lingua/data/master_lessons_c2_u3.js",
  "/lingua/data/master_lessons_c2_u4.js",
  "/lingua/data/master_lessons_c2_u5.js",
  "/lingua/data/master_lessons_a2_u1.js",
  "/lingua/data/master_lessons_a2_u2.js",
  "/lingua/data/master_lessons_a2_u3.js",
  "/lingua/data/master_lessons_a2_u4.js",
  "/lingua/data/master_lessons_a2_u5.js",
  "/lingua/data/master_lessons_a2_u6.js",
  "/lingua/data/master_lessons_b1_u1.js",
  "/lingua/data/master_lessons_b1_u2.js",
  "/lingua/data/master_lessons_b1_u3.js",
  "/lingua/data/master_lessons_b1_u4.js",
  "/lingua/data/master_lessons_b1_u5.js",
  "/lingua/data/master_lessons_b1_u6.js",
  "/lingua/data/master_lessons_b2_u1.js",
  "/lingua/data/master_lessons_b2_u2.js",
  "/lingua/data/master_lessons_b2_u3.js",
  "/lingua/data/master_lessons_b2_u4.js",
  "/lingua/data/master_lessons_b2_u5.js",
  "/lingua/data/master_lessons_b2_u6.js",
  "/lingua/data/master_lessons_pre_a1_u2.js",
  "/lingua/data/master_lessons_pre_a1_u3.js",
  "/lingua/data/master_lessons_pre_a1_u4.js",
  "/lingua/data/master_lessons_a1_u1.js",
  "/lingua/data/master_lessons_a1_u2.js",
  "/lingua/data/master_lessons_a1_u3.js",
  "/lingua/data/master_lessons_a1_u4.js",
  "/lingua/data/master_lessons_a1_u5.js",
  "/lingua/data/master_lessons_a1_u6.js",
  "/lingua/deep.js",
  "/lingua/data/writing_tasks.js",
  "/lingua/data/reading.js",
  "/lingua/data/dialogues.js",
  "/lingua/data/aef_dialogues.js",
  "/lingua/aef_companion.js",
  "/lingua/data/deep_grammar.js",
  "/lingua/data/videos.js",
  "/lingua/videos.js",
  "/lingua/idioms.js",
  "/lingua/fonts/vazirmatn-arabic-wght-normal.woff2",
  "/lingua/fonts/vazirmatn-latin-wght-normal.woff2",
  "/lingua/icons/icon-192.png",
  "/lingua/icons/icon-512.png",
  "/lingua/icons/icon-maskable-512.png",
  "/lingua/icons/apple-touch-icon-180.png"
];
/* pages, code and lessons: newest from the network, offline copy as fallback. Fonts and icons: offline copy first.
   Only cached files are touched here. Saved progress (IndexedDB, localStorage) is never read or changed. */
const NETWORK_WAIT_MS = 6000;
const CACHE_FIRST = /^\/lingua\/(fonts|icons)\//;
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k !== CACHE && k.startsWith("lingua-ai-pwa-"));
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    // versions up to 3.1.0 have no reload code of their own: open the new version for them once
    if (!old.some((k) => /^lingua-ai-pwa-([12]\.|3\.0|3\.1\.0$)/.test(k))) return;
    for (const c of await self.clients.matchAll({ type: "window" })) { if (c.navigate) c.navigate(c.url).catch(() => {}); }
  })());
});
function save(req, res) {
  if (res && res.ok && res.type === "basic") { const copy = res.clone(); return caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
}
async function offlineCopy(req) {
  return (await caches.match(req)) || (req.mode === "navigate" ? await caches.match("/lingua/index.html") : undefined);
}
async function networkFirst(event) {
  const req = event.request;
  const net = fetch(req).then((res) => { event.waitUntil(Promise.resolve(save(req, res))); return res; });
  net.catch(() => {});
  let timer;
  const slow = new Promise((resolve) => { timer = setTimeout(resolve, NETWORK_WAIT_MS, "slow"); });
  try {
    const first = await Promise.race([net, slow]);
    if (first !== "slow" && first.status < 500) return first;
    return (await offlineCopy(req)) || (await net);
  } catch (e) {
    return (await offlineCopy(req)) || Response.error();
  } finally { clearTimeout(timer); }
}
async function cacheFirst(event) {
  const req = event.request, hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req); event.waitUntil(Promise.resolve(save(req, res))); return res;
}
// Some existing proxy configurations still disable the microphone on /lingua/.
// Apply only the intended LINGUA policy: allow this app to ask for microphone permission.
// The browser still asks the learner, and pages outside /lingua/ are unaffected.
async function linguaDocument(event) {
  const res = await networkFirst(event);
  if (!res || !res.ok || res.redirected) return res;
  const policy = res.headers.get("Permissions-Policy") || "";
  if (!/(^|,)\s*microphone\s*=\s*\(\s*\)\s*(,|$)/i.test(policy)) return res;
  const headers = new Headers(res.headers);
  headers.set("Permissions-Policy", policy.replace(/(^|,)(\s*)microphone\s*=\s*\(\s*\)/i, "$1$2microphone=(self)"));
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/lingua/")) return;
  if (url.pathname === "/lingua/health" || url.pathname === "/lingua/tutor" || url.pathname === "/health" || url.pathname === "/tutor" || url.pathname === "/api/health" || url.pathname === "/api/tutor" || url.pathname.startsWith("/.netlify/")) return;
  if (req.mode === "navigate" && (url.pathname === "/lingua/" || url.pathname === "/lingua/index.html")) {
    event.respondWith(linguaDocument(event));
    return;
  }
  event.respondWith(CACHE_FIRST.test(url.pathname) ? cacheFirst(event) : networkFirst(event));
});
