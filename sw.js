/* star-battle service worker — 由 vite plugin 注入 precache 清單同 build hash */
const CACHE = 'star-battle-mybrtwm1';
const ASSETS = [
  "./",
  "./assets/index-CRBg5YLD.js",
  "./assets/index-yYRU7GV9.css",
  "./chibi/buy-air.png",
  "./chibi/buy-armor.png",
  "./chibi/buy-artillery.png",
  "./chibi/buy-grenade.png",
  "./chibi/buy-heavy.png",
  "./chibi/buy-hq.png",
  "./chibi/buy-infantry.png",
  "./chibi/buy-super.png",
  "./chibi/sell-air.png",
  "./chibi/sell-armor.png",
  "./chibi/sell-artillery.png",
  "./chibi/sell-grenade.png",
  "./chibi/sell-heavy.png",
  "./chibi/sell-hq.png",
  "./chibi/sell-infantry.png",
  "./chibi/sell-super.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./index.html",
  "./manifest.webmanifest",
  "./sounds/nuclear-atom-rumble.mp3"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    }),
  );
});
