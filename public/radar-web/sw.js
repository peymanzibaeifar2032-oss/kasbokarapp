// RADAR iPhone PWA v1.8.0: caches only the static app shell; API calls always go to network.
const CACHE = "radar-web-v14";
const SHELL = [
  "/radar-web/",
  "/radar-web/index.html",
  "/radar-web/styles.css",
  "/radar-web/core.js",
  "/radar-web/tab-home.js",
  "/radar-web/tab-chat.js",
  "/radar-web/tab-projects.js",
  "/radar-web/tab-radar.js",
  "/radar-web/tab-research.js",
  "/radar-web/tab-more.js",
  "/radar-web/app.js",
  "/radar-web/chat.html",
  "/radar-web/chat.js",
  "/radar-web/manifest.json",
  "/radar-web/manifest.webmanifest",
  "/radar-web/icon-192.png",
  "/radar-web/icon-512.png",
  "/radar/assets/vazirmatn_regular.ttf"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (!SHELL.includes(u.pathname)) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r && r.ok) {
          const cp = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, cp));
        }
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
