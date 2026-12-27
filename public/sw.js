/*
 * A2B service worker (hand-written, D14). Keeps the app shell and the pages a person opened so
 * A2B starts without a connection; trip data itself lives in IndexedDB (src/data/offline).
 *  - /_next/static, /icons, /maplibre, /models, /draco, /patterns, fonts: cache first (file names change with
 *    each build; models carry ?v= from src/three/models.ts)
 *  - page loads: network first, then the saved copy of that page, then /offline
 *  - OpenFreeMap tiles and styles: saved as they're viewed (its terms allow it), newest 3000
 *  - everything else (Supabase, weather, RSC requests): straight to the network
 */
const STATIC = "a2b-static-v1";
const PAGES = "a2b-pages-v1";
const TILES = "a2b-tiles-v1";
// street routes, saved by src/providers/routing/osrm.ts
const ROUTES = "a2b-routes";
const KEEP = [STATIC, PAGES, TILES, ROUTES];
const TILE_HOSTS = ["tiles.openfreemap.org"];
const MAX_TILES = 3000;

/* the /offline page and every file it loads, so it can always be shown */
async function precache() {
  const res = await fetch("/offline", { credentials: "same-origin" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await (await caches.open(PAGES)).put("/offline", res);
  const files = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
  const stat = await caches.open(STATIC);
  await Promise.all(files.map((f) => fetch(f).then((r) => r.ok && stat.put(f, r)).catch(() => {})));
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(precache().catch(() => {}));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("a2b-") && !KEEP.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/icons/") ||
  url.pathname.startsWith("/maplibre/") ||
  url.pathname.startsWith("/models/") ||
  url.pathname.startsWith("/patterns/") ||
  url.pathname.startsWith("/draco/") ||
  /\.(woff2?|ttf)$/.test(url.pathname);

async function cacheFirst(cacheName, req) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function page(req) {
  const url = new URL(req.url);
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (res.ok && !url.pathname.startsWith("/auth/")) cache.put(url.pathname, res.clone());
    return res;
  } catch {
    return (await cache.match(url.pathname)) || (await cache.match("/offline")) || Response.error();
  }
}

let tilePuts = 0;
async function tile(req) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok) {
        cache.put(req, res.clone());
        if (++tilePuts % 200 === 0) trim(cache);
      }
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || fresh;
}

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_TILES)).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (TILE_HOSTS.includes(url.hostname)) e.respondWith(tile(req));
    return;
  }
  if (isStatic(url)) e.respondWith(cacheFirst(STATIC, req));
  else if (req.mode === "navigate") e.respondWith(page(req));
});

/* the app asks to keep a page it rendered with client-side navigation (the worker never saw it) */
self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type !== "keep" || typeof d.path !== "string" || !d.path.startsWith("/")) return;
  e.waitUntil(
    (async () => {
      // the files first: once the page is saved, everything it needs is too
      const stat = await caches.open(STATIC);
      for (const u of d.assets || []) {
        const url = new URL(u, self.location.origin);
        if (url.origin === self.location.origin && isStatic(url) && !(await stat.match(url.href))) {
          const res = await fetch(url).catch(() => null);
          if (res && res.ok) await stat.put(url.href, res);
        }
      }
      const pages = await caches.open(PAGES);
      if (!(await pages.match(d.path))) {
        const res = await fetch(d.path, { credentials: "same-origin" }).catch(() => null);
        if (res && res.ok) await pages.put(d.path, res);
      }
    })(),
  );
});

/* web push (M21, D96): the server sends {title, body, url, tag}; only same-origin paths are opened */
self.addEventListener("push", (e) => {
  let m = {};
  try {
    m = e.data ? e.data.json() : {};
  } catch {
    m = { title: e.data ? e.data.text() : "" };
  }
  const url = typeof m.url === "string" && m.url.startsWith("/") && !m.url.startsWith("//") ? m.url : "/";
  e.waitUntil(
    self.registration.showNotification(String(m.title || "A2B").slice(0, 120), {
      body: String(m.body || "").slice(0, 300),
      tag: typeof m.tag === "string" ? m.tag : undefined,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const same = open.find((c) => c.url === url) || open.find((c) => new URL(c.url).origin === self.location.origin);
      if (same) {
        await same.focus();
        if (same.url !== url && "navigate" in same) await same.navigate(url).catch(() => {});
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
