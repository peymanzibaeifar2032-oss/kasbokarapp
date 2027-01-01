const CACHE = "inkcare-pwa-1.1.4-assets/index-D9CJ5-f6.css-assets/index-DT0khQhc.js";
const SHELL = ["/inkcare/", "/inkcare/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((p) => c.add(new Request(p, { cache: "reload" })))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("inkcare-pwa-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith("/inkcare/") || url.pathname.startsWith("/inkcare/api/")) return;
  if (url.pathname === "/inkcare/sw.js" || url.pathname === "/inkcare/server-mode.json") return;
  event.respondWith(
    fetch(req, req.mode === "navigate" ? { cache: "no-cache" } : undefined)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          event.waitUntil(caches.open(CACHE).then((c) => c.put(req, clone)).catch(() => {}));
        }
        return res;
      })
      .catch(() => caches.open(CACHE).then((c) => c.match(req).then((r) => {
        if (r) return r;
        if (req.mode === "navigate") return c.match("/inkcare/").then((fallback) => fallback || Response.error());
        return Response.error();
      })))
  );
});
