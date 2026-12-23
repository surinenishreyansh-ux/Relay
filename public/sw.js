const key = "relay-public-v2",
  assets = ["/offline.html", "/192.png", "/512.png", "/mask.png"];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(key).then((c) => c.addAll(assets))),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api/") ||
    u.pathname.startsWith("/admin") || u.pathname === "/webhook"
  )
    return;
  if (r.mode === "navigate")
    e.respondWith(fetch(r).catch(() => caches.match("/offline.html")));
  else if (assets.includes(u.pathname) && !u.search)
    e.respondWith(caches.match(r).then((x) => x || fetch(r)));
});

