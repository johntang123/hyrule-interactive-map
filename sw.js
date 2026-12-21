/* 塞尔达工具助手 · Service Worker —— 离线优先 */
const VER = "botw-hyrule-v2.2.0";
const CORE = [
  "./",
  "./index.html",
  "./app.js",
  "./i18n.js",
  "./data/i18n-names.js",
  "./cloud-config.js",
  "./cloud-sync.js",
  "./cloud-self.js",
  "./update.js",
  "./storage.js",
  "./legal.js",
  "./library.js",
  "./delta.js",
  "./data/games.js",
  "./data/delta.js",
  "./data/delta-maps.js",
  "./data/deltamaps/db.jpg",
  "./data/deltamaps/grove.jpg",
  "./data/deltamaps/space.jpg",
  "./data/deltamaps/brakkesh.jpg",
  "./data/deltamaps/tidal.jpg",
  "./data/deltamaps/az3.jpg",
  "./data/wiki.js",
  "./feedback.js",
  "./data/totk.js",
  "./data/totk-ground.jpg",
  "./data/totk-depths.jpg",
  "./data/totk-sky.jpg",
  "./data/markers.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./data/basemap.jpg",
  "./data/icons/shrine.png",
  "./data/icons/tower.png",
  "./data/icons/stable.png",
  "./data/icons/village.png",
  "./data/icons/town.png",
  "./data/icons/fairy.png",
  "./data/icons/lab.png",
  "./data/icons/chest.png",
  "./data/icons/guardian.png",
  "./data/icons/talus.png",
  "./data/icons/hinox.png",
  "./data/icons/lynel.png",
  "./data/icons/sandbeast.png",
  "./data/icons/camp.png",
  "./data/icons/korok.png",
  "./data/icons/memory.png",
  "./data/icons/mainquest.png",
  "./data/icons/shrinequest.png",
  "./data/icons/sidequest.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VER)
      .then((c) => c.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VER).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        /* 后台静默更新 */
        fetch(req).then((res) => {
          if (res && res.ok) caches.open(VER).then((c) => c.put(req, res.clone()));
        }).catch(() => {});
        return hit;
      }
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VER).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match("./index.html"));
    })
  );
});
