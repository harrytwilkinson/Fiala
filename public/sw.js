// Offline support for Fiala.
// - Page loads: network first, falling back to the saved copy if there's no connection or no answer in 3 seconds.
// - A new version of the app replaces the saved one only once every file it opens with is saved too.
// - news.json: left to the network; the app keeps its own offline copy.
// - Built files (scripts, styles, fonts): serve from cache; their names change when they do.
// - Other same-origin files (icons): serve from cache, refresh in the background.
// - On request from the page ("save"): keep the files it has already downloaded, so one visit is enough.
// Bump CACHE when this file's caching strategy changes.

const CACHE = "fiala-v12";
// Paths are relative to this file, so the app works under a subpath (GitHub Pages).
const SHELL = ["manifest.webmanifest", "fiala.svg", "icons/icon-192.png", "icons/apple-touch-icon.png", "privacy.html", "support.html", "terms.html", "library-checks.html"];

// Website folders whose pages also exist inside the app, for when one is opened offline without being saved.
const IN_APP = { peptides: "library", stacks: "stacks", "vial-guides": "guides", glossary: "glossary" };

const scopeUrl = (path) => new URL(path, self.registration.scope);
const isShell = (url) => ["./", "index.html"].some((p) => url.pathname === scopeUrl(p).pathname);

/**
 * Save the app's page last, after every script and style it needs, so a dropped connection leaves the old version
 * working and complete. The page names its first files; its main script names each screen's.
 */
async function saveApp(response) {
  const cache = await caches.open(CACHE);
  const page = response.clone();
  const html = await response.text();
  const saved = await cache.match("./");
  if (saved && (await saved.text()) === html) return;

  const save = async (file) => {
    if (!(await cache.match(file))) await cache.add(file);
  };
  // A name in the main script that turns out not to be a file mustn't block the update; a lost connection must.
  const saveScreen = async (file) => {
    if (await cache.match(file)) return;
    const answer = await fetch(file);
    if (answer.ok) await cache.put(file, answer);
    else if (answer.status !== 404) throw new Error(`${file} answered ${answer.status}`);
  };
  const first = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => scopeUrl(m[1]).href);
  await Promise.all(first.map(save));
  const main = first.find((file) => /\/index-[^/]+\.js$/.test(file));
  if (main) {
    const script = await (await cache.match(main)).text();
    // Built files end in an 8-character hash, e.g. "./TrackerPage-Boulx_Mx.js".
    const screens = new Set([...script.matchAll(/["'`]\.\/([\w-]+-[\w-]{8}\.(?:js|css))["'`]/g)].map((m) => new URL(m[1], main).href));
    await Promise.all([...screens].map(saveScreen));
  }
  // Fonts are a nicety: the app reads fine without them.
  for (const sheet of first.filter((file) => file.endsWith(".css"))) {
    const css = await (await cache.match(sheet)).text();
    const fonts = [...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => new URL(m[1], sheet).href);
    await Promise.allSettled([...new Set(fonts)].map(saveScreen));
  }
  await cache.put("./", page);
}

async function savedPage(request) {
  const url = new URL(request.url);
  if (isShell(url)) return caches.match("./");
  return caches.match(request, { ignoreSearch: true });
}

/** With no connection and no saved copy, open the same entry inside the app. */
function openInApp(request) {
  const [folder, id] = new URL(request.url).pathname.slice(scopeUrl("./").pathname.length).split("/");
  const section = IN_APP[folder];
  return Response.redirect(scopeUrl(section ? `./#/${section}${id ? `/${id}` : ""}` : "./").href);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE).then((cache) => cache.addAll(SHELL)),
      fetch("./", { cache: "no-cache" }).then((response) => {
        if (!response.ok) throw new Error(`The app's page answered ${response.status}`);
        return saveApp(response);
      }),
    ]),
  );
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
    const network = fetch(request);
    event.waitUntil(
      network
        .then((response) => {
          if (!response.ok) return;
          if (isShell(new URL(request.url))) return saveApp(response.clone());
          const copy = response.clone();
          return caches.open(CACHE).then((cache) => cache.put(request, copy));
        })
        .catch(() => {}), // offline, or a file didn't arrive: the saved version stays as it was
    );
    const slow = new Promise((resolve) => setTimeout(resolve, 3000)).then(() => savedPage(request)).then((page) => page ?? network);
    event.respondWith(
      Promise.race([network, slow]).catch(async () => (await savedPage(request)) ?? (isShell(new URL(request.url)) ? Response.error() : openInApp(request))),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      // Built files have their contents' hash in their name, so a saved one never goes out of date.
      if (cached && new URL(request.url).pathname.startsWith(scopeUrl("./assets/").pathname)) return cached;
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
