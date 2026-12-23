// Offline support for Fiala.
// - Page loads: network first, falling back to the cached app shell.
// - news.json: left to the network; the app keeps its own offline copy.
// - Other same-origin files (hashed JS/CSS, icons): serve from cache, refresh in the background.
// - On request from the page ("save"): keep the files it has already downloaded, so one visit is enough.
// Bump CACHE when this file's caching strategy changes.

const CACHE = "fiala-v11";
// Paths are relative to this file, so the app works under a subpath (GitHub Pages).
const SHELL = ["./", "manifest.webmanifest", "fiala.svg", "icons/icon-192.png", "icons/apple-touch-icon.png", "privacy.html", "support.html", "terms.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "save") return;
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(event.data.urls.map(async (url) => (await cache.match(url)) ?? cache.add(url))),
    ),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  if (new URL(request.url).pathname.endsWith("/news.json")) return;

  if (request.mode === "navigate") {
    // The app shell lives at the scope root; other pages (privacy, support) are cached under their own URL
    // so visiting them never replaces the app shell.
    const { pathname } = new URL(request.url);
    const isShell = ["./", "index.html"].some((p) => pathname === new URL(p, self.registration.scope).pathname);
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(isShell ? "./" : request, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request, { ignoreSearch: true })) ?? caches.match("./")),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached ?? network;
    }),
  );
});
