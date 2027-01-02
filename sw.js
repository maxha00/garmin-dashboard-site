// Service Worker fuer die installierte Handy-App.
//
// v4: Seitenaufrufe holen IMMER die frische Version vom Server (am HTTP-Cache
// vorbei -- GitHub Pages erlaubt sonst bis zu 10 min alte Kopien). Der Cache
// ist nur noch Notnagel ohne Netz. Beim Aktivieren werden alte Caches geloescht
// und offene Fenster einmal neu geladen, damit niemand auf einer alten Version
// haengen bleibt.
const CACHE = "garmin-dash-v4";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    const wins = await self.clients.matchAll({ type: "window" });
    wins.forEach((c) => { try { c.navigate(c.url); } catch (e) {} });
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // CDN-Skripte, GitHub-API: nicht anfassen
  if (url.pathname.startsWith("/api/")) return;
  const isPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (!isPage) return;
  event.respondWith((async () => {
    try {
      const res = await fetch(req.url, { cache: "no-store", credentials: "same-origin" });
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(url.pathname, copy)).catch(() => {});
      }
      return res;
    } catch (e) {
      const hit = await caches.match(url.pathname);
      return hit || Response.error();
    }
  })());
});
