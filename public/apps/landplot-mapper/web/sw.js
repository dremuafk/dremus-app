/* LandPlot Mapper web-app worker.
   GitHub Pages: never serve the old mapper. Clear caches and stay out of the way.
   Cloudflare: keep a small offline cache for the live mapper. */
const CACHE = "landplot-web-shell-v2";
const onGithub =
  self.location.hostname === "dremuafk.github.io" ||
  self.location.hostname.endsWith(".github.io");

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      if (onGithub) {
        await self.clients.claim();
        const windows = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        await self.registration.unregister();
        await Promise.all(
          windows.map((client) =>
            "navigate" in client ? client.navigate(client.url) : Promise.resolve(),
          ),
        );
        return;
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (onGithub) {
    event.respondWith(fetch(request));
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || Response.error())),
  );
});
