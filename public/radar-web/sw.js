// RADAR web: caches only the app shell; research/API calls always go to the network.
const C = "radar-web-v11";
const SHELL = ["/radar-web/", "/radar-web/app.js", "/radar-web/chat.html", "/radar-web/chat.js", "/radar-web/manifest.webmanifest", "/radar-web/icon-192.png", "/radar/assets/vazirmatn_regular.ttf"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (!SHELL.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
