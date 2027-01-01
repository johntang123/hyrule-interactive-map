/* 个人游戏助手 · Service Worker —— 离线优先 */
const VER = "botw-hyrule-v3.4.0";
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
  "./gta-map.js",
  "./data/gta5-map.js",
  "./data/gta5map/map.jpg",
  "./gta-legacy-map.js",
  "./data/gta-legacy-maps.js",
  "./data/gta-legacy/gta1-liberty.webp",
  "./data/gta-legacy/gta1-sanandreas.webp",
  "./data/gta-legacy/gta1-vicecity.webp",
  "./data/gta-legacy/gta2-downtown.webp",
  "./data/gta-legacy/gta2-industrial.webp",
  "./data/gta-legacy/gta2-residential.webp",
  "./data/gta-legacy/gta3-city.webp",
  "./data/gta-legacy/gtavc-city.webp",
  "./data/gta-legacy/gtasa-state.webp",
  "./data/gta-legacy/gtasa-ls.webp",
  "./data/gta-legacy/gtasa-sf.webp",
  "./data/gta-legacy/gta4-city.webp",
  "./genshin-map.js",
  "./data/genshin-map.js",
  "./starrail-map.js",
  "./data/starrail-map.js",
  "./data/genshin/teyvat.webp",
  "./data/genshin/enkanomiya.webp",
  "./data/genshin/chasm.webp",
  "./data/genshin/oldsea.webp",
  "./data/genshin/sacred.webp",
  "./data/genshin/temple.webp",
  "./data/genshin/frostmoon.webp",
  "./data/games.js",
  "./data/delta.js",
  "./data/delta-maps.js",
  "./data/deltamaps/db.jpg",
  "./data/deltamaps/grove.jpg",
  "./data/deltamaps/space.jpg",
  "./data/deltamaps/brakkesh.jpg",
  "./data/deltamaps/tidal.jpg",
  "./data/deltamaps/az3.jpg",
  "./data/deltamaps/fl_daba_0f.jpg",
  "./data/deltamaps/fl_daba_1f.jpg",
  "./data/deltamaps/fl_daba_2f.jpg",
  "./data/deltamaps/fl_cgxg_1f.jpg",
  "./data/deltamaps/fl_cgxg_2f.jpg",
  "./data/deltamaps/fl_cgxg_ldz_1f.jpg",
  "./data/deltamaps/fl_cgxg_ldz_2f.jpg",
  "./data/deltamaps/fl_cgxg_ldz_3f.jpg",
  "./data/deltamaps/fl_cgxg_ldz_4f.jpg",
  "./data/deltamaps/fl_cgxg_ldz_b1.jpg",
  "./data/deltamaps/fl_bks_1f.jpg",
  "./data/deltamaps/fl_bks_2f.jpg",
  "./data/deltamaps/fl_bks_3f.jpg",
  "./data/deltamaps/fl_cxjy_1f.jpg",
  "./data/deltamaps/fl_cxjy_2f.jpg",
  "./data/deltamaps/fl_cxjy_3f.jpg",
  "./data/deltamaps/fl_az3_1_1f.jpg",
  "./data/deltamaps/fl_az3_1_2f.jpg",
  "./data/deltamaps/fl_az3_1_3f.jpg",
  "./data/deltamaps/fl_az3_2_1f.jpg",
  "./data/deltamaps/fl_az3_2_2f.jpg",
  "./data/deltamaps/fl_az3_3_2f.jpg",
  "./data/deltamaps/fl_az3_3_1f.jpg",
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

  /* 页面导航（HTML）：网络优先，保证更新后立即拿到新版页面；断网时回退缓存 */
  if (req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") >= 0) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VER).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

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
