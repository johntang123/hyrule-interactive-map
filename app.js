/* ===================================================================
 * 个人游戏助手 · 引擎 v2
 * 底图：游戏原版地图（data/basemap.jpg 3600×3000）
 * 坐标：游戏世界坐标归一化，与底图像素严格对应
 * =================================================================== */
(function () {
  "use strict";

  /* 游戏分页：?game=totk 进入王国之泪，默认旷野之息 */
  const GAME = (new URLSearchParams(location.search).get("game") === "totk") ? "totk" : "botw";
  const IS_TOTK = GAME === "totk";
  const HAS_GAME = !!GAME;

  const D = IS_TOTK ? (function buildTotk() {
    const T = window.TOTK_DATA || { markers: [], groups: {}, layers: {} };
    return {
      map: { img: "", w: 4800, h: 4000, aspect: 0.833333 },
      totk: T.markers || [], groups: T.groups || {}, layers: T.layers || {},
      towers: [], shrines: [], pois: [], koroks: [], extras: []
    };
  })() : window.BOTW_DATA;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const $ = (id) => document.getElementById(id);

  if (!D) {
    document.body.innerHTML = '<div style="padding:40px;color:#8fa9b8;font-size:14px;line-height:1.8;font-family:system-ui">数据文件缺失：请确认 <code>data/markers.js</code> 与本页面在同一目录。</div>';
    return;
  }

  /* ---------------- 存储 ---------------- */
  const SKEY = IS_TOTK ? "totk.map.v1" : "botw.map.v2";
  const store = {
    done: {}, links: {}, names: {},
    set: { videoMode: "web", onlyUndone: false, seen: 0 }
  };
  try {
    const raw = localStorage.getItem(SKEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o.done) store.done = o.done;
      if (o.links) store.links = o.links;
      if (o.names) store.names = o.names;
      if (o.set) Object.assign(store.set, o.set);
    }
    const old = localStorage.getItem("botw.map.v1");
    if (old) {
      const o1 = JSON.parse(old);
      if (o1.set && o1.set.videoMode) store.set.videoMode = o1.set.videoMode;
    }
  } catch (e) { /* 忽略 */ }

  let saveTimer = 0;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(SKEY, JSON.stringify(store));
        localStorage.setItem("map.lastLocal", String(Date.now()));
      } catch (e) { toast("本地进度较多，建议导出备份"); }
      if (window.CloudSync) window.CloudSync.onLocalChange();
    }, 200);
  }

  /* ---------------- 常量 ---------------- */
  /* 多语言：文案统一走 T()，点位名走 NAME()，视频源由 I18N 判定 */
  const T = (s) => (window.I18N ? window.I18N.t(s) : s);
  const NAME = (id, fb) => (window.I18N ? window.I18N.nameOf(id, fb) : (fb || ""));
  const GUIDE_URL = (term) => (window.I18N ? window.I18N.guideUrl(term)
    : "https://search.bilibili.com/all?keyword=" + encodeURIComponent(term));
  const IS_YT = () => !!(window.I18N && window.I18N.videoSource() === "youtube");

  const ASPECT = D.map.aspect || 0.833333;
  const FSANS = '"HarmonyOS Sans SC","PingFang SC","Noto Sans SC",system-ui,sans-serif';

  /* 图层：name 显示名 / icon 图标键 / size 图标边长 / z 起始显示缩放 */
  const LAYERS = {
    /* 王国之泪新增类别（与旷野之息同名图层共用键，运行时按游戏覆盖名称与颜色） */
    lightroot: { name: "树根",   icon: "totk_lightroot", size: 20, z: 1.0, color: "#7ef0c0" },
    cave:      { name: "洞穴",   icon: "totk_cave",      size: 18, z: 1.0, color: "#c9a26b" },
    well:      { name: "井",     icon: "totk_well",      size: 18, z: 1.3, color: "#9fd0ff" },
    facility:  { name: "设施",   icon: "totk_dispenser", size: 16, z: 1.6, color: "#ffd166" },
    equip:     { name: "装备",   icon: "chest",          size: 16, z: 2.0, color: "#a6d8ff" },
    shrine:  { name: "本体神庙", icon: "shrine",   size: 22, z: 1.0, color: "#ffa63d" },
    shrine_dlc: { name: "DLC 神庙", icon: "shrine", size: 22, z: 1.0, color: "#b58cff" },
    tower:   { name: "瞭望塔",   icon: "tower",    size: 27, z: 1.0, color: "#35d6f5" },
    beast:   { name: "神兽",     icon: null,       size: 38, z: 1.0, color: "#ff6b8a" },
    stable:  { name: "驿站",     icon: "stable",   size: 22, z: 1.4, color: "#c8a26a" },
    village: { name: "村庄",     icon: "village",  size: 22, z: 1.7, color: "#9ad6ff" },
    fairy:   { name: "大妖精",   icon: "fairy",    size: 20, z: 1.3, color: "#ff9ee0" },
    lab:     { name: "研究所",   icon: "lab",      size: 22, z: 1.3, color: "#7fd6c1" },
    chest:   { name: "宝箱",     icon: "chest",    size: 14, z: 3.6, color: "#ffe066" },
    monster: { name: "怪物",     icon: "guardian", size: 21, z: 2.6, color: "#ff7a6b" },
    camp:    { name: "营火",     icon: "camp",     size: 15, z: 3.0, color: "#ffb04a" },
    memory:  { name: "回忆",     icon: "memory",   size: 19, z: 1.7, color: "#b58cff" },
    quest:   { name: "任务",     icon: "sidequest",size: 18, z: 1.15, color: "#ffd166" },
    korok:   { name: "呀哈哈",   icon: "korok",    size: 13, z: 2.9, color: "#8bdc74" }
  };
  const QKIND = { mainquest: "主线任务", shrinequest: "神庙任务", sidequest: "支线任务" };
  const QCOL = { mainquest: "#ffd166", shrinequest: "#7be0c8", sidequest: "#a9c6e8" };

  const KORDER = IS_TOTK
    ? ["shrine", "tower", "lightroot", "stable", "fairy", "village", "korok", "cave", "well", "memory", "facility", "monster", "equip"]
    : ["shrine", "shrine_dlc", "tower", "quest", "beast", "memory", "stable", "village", "fairy", "lab", "chest", "monster", "camp", "korok"];
  const isShrine = (k) => k === "shrine" || k === "shrine_dlc";
  const KCOL = {};
  const KNAME = {};
  KORDER.forEach(k => { KCOL[k] = LAYERS[k].color; KNAME[k] = T(LAYERS[k].name); });

  if (IS_TOTK) {
    const TZ = {
      shrine: ["神庙", "#ffa63d", "totk_shrine"],
      tower: ["鸟望台", "#8ef0ff", "totk_tower"],
      lightroot: ["树根", "#7ef0c0", "totk_lightroot"],
      korok: ["呀哈哈", "#a8e06a", "totk_korok"],
      cave: ["洞穴", "#c9a26b", "totk_cave"],
      well: ["井", "#9fd0ff", "totk_well"],
      memory: ["龙之泪", "#ffd166", "totk_tear"],
      stable: ["驿站", "#c8a26a", "stable"],
      fairy: ["大妖精泉", "#ff9ee0", "fairy"],
      village: ["聚落", "#ff9ec4", "village"],
      facility: ["设施", "#e0c07a", "totk_dispenser"],
      monster: ["怪物", "#ff7a8a", "monster"],
      equip: ["装备", "#a6d8ff", "chest"]
    };
    KORDER.forEach(k => {
      if (!TZ[k]) return;
      KNAME[k] = T(TZ[k][0]);
      KCOL[k] = TZ[k][1];
      LAYERS[k].icon = TZ[k][2];
      LAYERS[k].color = TZ[k][1];
    });
  }

  /* ---------------- 图标：按游戏内造型复刻的矢量图 ---------------- */
  const ICON = {
    shrine:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd08a"/><stop offset="1" stop-color="#e07b12"/></linearGradient></defs>' +
      '<circle cx="48" cy="48" r="31" fill="none" stroke="COL" stroke-width="3" opacity=".3"/>' +
      '<path d="M48 12 Q67 26 68 48 L68 78 L28 78 L28 48 Q29 26 48 12 Z" fill="url(#sg)" stroke="COL" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M40 78 L40 58 Q48 51 56 58 L56 78 Z" fill="#2a1300" opacity=".88"/>' +
      '<path d="M28 66 L68 66" stroke="#2a1300" stroke-width="2.6" opacity=".45"/>' +
      '<path d="M48 20 Q58 30 60 42 L36 42 Q38 30 48 20 Z" fill="#fff" opacity=".22"/></svg>',
    shrineDone:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<defs><linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8ecff"/><stop offset="1" stop-color="#2196c9"/></linearGradient></defs>' +
      '<path d="M48 12 Q67 26 68 48 L68 78 L28 78 L28 48 Q29 26 48 12 Z" fill="url(#sd)" stroke="#bdf0ff" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M40 78 L40 58 Q48 51 56 58 L56 78 Z" fill="#04202e" opacity=".85"/>' +
      '<path d="M28 66 L68 66" stroke="#04202e" stroke-width="2.6" opacity=".4"/></svg>',
    tower:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8f6ff"/><stop offset="1" stop-color="#0e8bb0"/></linearGradient></defs>' +
      '<path d="M48 12 L66 26 L60 30 L60 78 L36 78 L36 30 L30 26 Z" fill="url(#tg)" stroke="#9be8ff" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M48 30 L48 78" stroke="#04222c" stroke-width="3" opacity=".5"/>' +
      '<path d="M36 78 L60 78" stroke="#9be8ff" stroke-width="4" stroke-linecap="round"/></svg>',
    beastFire:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="31" fill="rgba(6,14,20,.78)"/><circle cx="48" cy="48" r="30" fill="none" stroke="#ff6b4a" stroke-width="1.6" opacity=".6"/><g fill="#ff6b4a"><path d="M33 44c6-8 16-8 22-2 5 5 5 12 0 16-6 4-15 3-19-2-3-4-4-8-3-12z"/><path d="M57 47l10-4 6 5-7 5-8 1z"/><path d="M34 50c-7 2-12 8-14 15 5-1 10-4 14-8z"/><rect x="38" y="56" width="5" height="10" rx="2"/><rect x="49" y="55" width="5" height="11" rx="2"/><rect x="41" y="36" width="5" height="9" rx="2"/><rect x="51" y="35" width="5" height="9" rx="2"/></g></svg>',
    beastWind:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="31" fill="rgba(6,14,20,.78)"/><circle cx="48" cy="48" r="30" fill="none" stroke="#7fd6c1" stroke-width="1.6" opacity=".6"/><g fill="#7fd6c1"><path d="M13 41c9-9 21-12 30-6l5 5 5-5c9-6 21-3 30 6-9-2-17 0-23 5l-12 10-12-10c-6-5-14-7-23-5z"/><path d="M48 25a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"/><path d="M48 52l4 8-4 9-4-9z"/></g></svg>',
    beastWater:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="31" fill="rgba(6,14,20,.78)"/><circle cx="48" cy="48" r="30" fill="none" stroke="#4fa8f5" stroke-width="1.6" opacity=".6"/><g fill="#4fa8f5"><path d="M28 38h26a10 10 0 0 1 10 10v6a7 7 0 0 1-7 7H28a7 7 0 0 1-7-7V45a7 7 0 0 1 7-7z"/><path d="M64 44a9 9 0 0 1 0 18 9 9 0 0 1 0-18z"/><path d="M70 52c4 2 4 8 0 12s-4 8-1 12" fill="none" stroke="#4fa8f5" stroke-width="6" stroke-linecap="round"/><rect x="28" y="59" width="6" height="11" rx="2.5"/><rect x="38" y="59" width="6" height="11" rx="2.5"/><rect x="48" y="59" width="6" height="11" rx="2.5"/><rect x="58" y="59" width="6" height="11" rx="2.5"/></g><circle cx="57" cy="52" r="5.5" fill="#04121a" opacity=".55"/></svg>',
    beastThunder:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="31" fill="rgba(6,14,20,.78)"/><circle cx="48" cy="48" r="30" fill="none" stroke="#c77dff" stroke-width="1.6" opacity=".6"/><g fill="#c77dff"><path d="M26 52h40a6 6 0 0 1 6 6v4H26z"/><path d="M30 52c0-9 6-14 12-14s11 5 11 14z"/><path d="M44 52c0-8 6-12 11-12s10 4 10 12z"/><path d="M62 44c3-9 8-13 12-13 2 0 3 1 3 3 0 6-4 9-9 10l-3 4z"/><rect x="29" y="61" width="5" height="12" rx="2.2"/><rect x="38" y="61" width="5" height="12" rx="2.2"/><rect x="50" y="61" width="5" height="12" rx="2.2"/><rect x="60" y="61" width="5" height="12" rx="2.2"/></g></svg>',
    korok:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<path d="M48 84 C48 56 62 38 84 30 C82 60 68 76 48 84 Z" fill="#8bdc74" stroke="#3f7a2e" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M48 84 C46 62 36 48 18 40 C20 64 32 76 48 84 Z" fill="#68c255" stroke="#3f7a2e" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M48 82 L48 62" stroke="#2f5c22" stroke-width="3" stroke-linecap="round"/></svg>',
    korokDone:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<circle cx="48" cy="48" r="27" fill="rgba(12,26,18,.7)" stroke="#8bdc74" stroke-width="3"/>' +
      '<path d="M34 50 L44 60 L64 38" fill="none" stroke="#8bdc74" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fairy:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<path d="M48 39 C36 24 24 28 28 40 C20 44 24 58 36 56 C38 70 52 70 54 58 C66 62 74 50 64 42 C72 30 58 24 48 39 Z" fill="#ff9ee0" stroke="#ffd0ec" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<circle cx="48" cy="48" r="8" fill="#ffe3f5"/></svg>',
    lab:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<path d="M20 70 L20 46 Q30 26 48 26 Q66 26 76 46 L76 70 Z" fill="#123039" stroke="#7fd6c1" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M48 26 L48 10" stroke="#7fd6c1" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="48" cy="9" r="5" fill="#7fd6c1"/>' +
      '<rect x="38" y="52" width="20" height="18" rx="2" fill="#7fd6c1" opacity=".5"/></svg>',
    landmark:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<path d="M48 10 L58 38 L88 42 L66 62 L72 90 L48 74 L24 90 L30 62 L8 42 L38 38 Z" fill="#dbe9f2" stroke="#8fb4c9" stroke-width="3" stroke-linejoin="round"/></svg>'
  };

  const PNG_ICONS = ["shrine", "tower", "stable", "village", "town", "fairy", "lab",
    "chest", "guardian", "talus", "hinox", "lynel", "sandbeast", "camp", "korok",
    "memory", "mainquest", "shrinequest", "sidequest",
    "beastWind", "beastThunder", "beastWater", "beastFire"];

  /* 王国之泪图标：直接引用文件（svg / png），来源 zeldamods/objmap-totk */
  const FILE_ICON = {
    totk_shrine: "totk_shrine.svg",
    totk_shrine_cave: "totk_shrine_cave.svg",
    totk_tower: "totk_tower.svg",
    totk_lightroot: "totk_lightroot.svg",
    totk_cave: "totk_cave.png",
    totk_chasm: "totk_chasm.png",
    totk_well: "totk_well.svg",
    totk_tear: "totk_tear.svg",
    totk_dispenser: "totk_dispenser.svg",
    totk_statue: "totk_statue.svg",
    totk_korok: "totk_korok.png"
  };

  const iconCache = {};
  function getIcon(key) {
    if (iconCache[key]) return iconCache[key];
    const img = new Image();
    img.decoding = "async";
    img.onload = () => requestDraw();
    if (FILE_ICON[key]) {
      img.src = "data/icons/" + FILE_ICON[key];
    } else if (PNG_ICONS.indexOf(key) >= 0) {
      img.src = "data/icons/" + key + ".png";
    } else {
      let src = ICON[key] || ICON.landmark;
      src = src.replace(/COL/g, "#ffffff");
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);
    }
    iconCache[key] = img;
    return img;
  }

  /* 未通关神庙：把蓝色图标染色为琥珀色，保持同一套造型 */
  const tintCache = {};
  function getTinted(key, rgb) {
    const ck = key + rgb;
    if (tintCache[ck]) return tintCache[ck];
    const cv = document.createElement("canvas");
    cv.width = 64; cv.height = 64;
    tintCache[ck] = { cv: cv, ready: false };
    const base = getIcon(key);
    const paint = () => {
      if (!(base.naturalWidth || base.width)) { base.addEventListener("load", paint); return; }
      const c = cv.getContext("2d");
      c.clearRect(0, 0, 64, 64);
      const bw = base.naturalWidth || 64, bh = base.naturalHeight || 64;
      const k = Math.min(64 / bw, 64 / bh);
      const dw = bw * k, dh = bh * k;
      c.drawImage(base, (64 - dw) / 2, (64 - dh) / 2, dw, dh);
      /* 用 color 混合换色相，保留原图的明暗层次与描边；
         再用原图 alpha 裁回，避免整块实色 */
      c.globalCompositeOperation = "color";
      c.fillStyle = "rgb(" + rgb + ")";
      c.fillRect(0, 0, 64, 64);
      c.globalCompositeOperation = "destination-in";
      c.drawImage(base, (64 - dw) / 2, (64 - dh) / 2, dw, dh);
      c.globalCompositeOperation = "source-over";
      tintCache[ck].ready = true;
      requestDraw();
    };
    /* SVG 常无 intrinsic 尺寸：complete 为真但 naturalWidth 为 0，需一并放行 */
    if (base.complete && (base.naturalWidth || base.width)) paint();
    else base.addEventListener("load", paint);
    return tintCache[ck];
  }

  /* ---------------- 数据 → 标记 ---------------- */
  const markers = [];
  const byId = {};
  const towerById = {};
  D.towers.forEach(t => { towerById[t.id] = t; });

  const mk = (o) => {
    const L = LAYERS[o.kind] || LAYERS.korok;
    o.icon = o.icon || L.icon;
    o.size = L.size;
    o.minZ = L.z;
    o.wx = o.x * 12000 - 6000;
    o.wz = o.y * 10000 - 5000;
    markers.push(o);
    byId[o.id] = o;
    return o;
  };

  if (IS_TOTK) {
    (D.totk || []).forEach((m, i) => {
      const L = LAYERS[m[4]];
      mk({
        id: "s_" + i, kind: m[4], idx: i + 1,
        x: m[1], y: m[2], layer: m[3],
        name: m[0] || m[5], cat: m[5], full: m[6] || "", note: m[7] || "",
        icon: L ? L.icon : "shrine", area: "", trial: ""
      });
    });
  }

  D.towers.forEach(t => {
    mk({
      id: "t_" + t.id, kind: "tower", name: t.name, area: t.area,
      x: t.x, y: t.y, towerId: t.id,
      note: "点亮后解锁「" + t.area + "」区域地图，并在地图上标出周边神庙。"
    });
  });

  D.shrines.forEach((s, i) => {
    const t = towerById[s[2]];
    mk({
      id: "s_" + i, kind: s[3] === 1 ? "shrine_dlc" : "shrine", idx: i + 1,
      dlc: s[3] === 1, special: s[3] === 2,
      x: s[0], y: s[1], towerId: s[2], area: t ? t.area : "",
      name: s[4] || "神庙", trial: s[5] || "",
      quest: s[6] || "", questInfo: s[7] || "",
      layer: s[8] || "", en: s[9] || "", coordText: s[10] || "",
      note: s[3] === 1 ? "DLC《英杰们的诗篇》追加神庙。" : (s[3] === 2 ? "初始台地复苏之地，不参与神庙达成率。" : "")
    });
  });

  D.pois.forEach((p, i) => {
    mk({ id: "p_" + i, kind: p[0], name: p[1], x: p[2], y: p[3], note: p[4] });
  });

  D.koroks.forEach((k, i) => {
    mk({
      id: "k_" + i, kind: "korok", idx: i + 1,
      x: k[0], y: k[1], name: "呀哈哈",
      place: k[2] || "", note: k[3] || "克洛格的果实，全图共 900 颗。"
    });
  });

  const cleanText = (t) => String(t || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<!--[\s\S]*$/, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  /* 同一坐标、同一类型的多个任务合并为一个标记，详情卡列出该点位全部任务 */
  const qSeen = {};
  D.extras.forEach((e, i) => {
    const note = cleanText(e[5]);
    if (e[0] === "quest") {
      const key = e[1] + "|" + Math.round(e[2] * 5000) + "|" + Math.round(e[3] * 5000);
      const hit = qSeen[key];
      if (hit) { hit.more.push({ name: e[4] || "任务", note: note }); return; }
      const m = mk({
        id: "q_" + i, kind: "quest", icon: e[1], name: e[4] || "任务",
        x: e[2], y: e[3], note: note
      });
      m.questKind = e[1];
      m.more = [];
      qSeen[key] = m;
      return;
    }
    mk({ id: "x_" + i, kind: e[0], icon: e[1], name: e[4] || "", x: e[2], y: e[3], note: note });
  });

  /* 特殊神庙（复苏神庙）只作地标，不参与 120/16 与达成率 */
  const SHRINE_TOTAL = D.shrines.filter(s => s[3] !== 2).length;
  const KOROK_TOTAL = D.koroks.length;

  /* ---------------- 状态 ---------------- */
  const layerOn = {};
  KORDER.forEach(k => (layerOn[k] = true));
  /* 王国之泪：重类别（合计 2000+ 点位）默认收起，先给「精华类」一个可读的首屏 */
  if (IS_TOTK) ["equip", "monster", "facility", "cave", "korok"].forEach(k => { layerOn[k] = false; });
  let onlyUndone = !!store.set.onlyUndone;
  let selected = null;
  /* 王国之泪默认只看地上：地下与地面同投影，混合显示会重叠 */
  let totkLayer = "ground";   /* all | ground | underground | sky */

  const canvas = $("map");
  const ctx = canvas.getContext("2d", { alpha: false });
  const size = { w: 1, h: 1, dpr: 1 };
  let S0 = 1;
  const view = { x: 0, y: 0, s: 1 };
  const MAXS = 7;

  const MW = () => S0 * view.s;
  const MH = () => S0 * view.s * ASPECT;

  /* ---------------- 底图 ---------------- */
  const baseImg = new Image();
  let baseReady = false;
  baseImg.onload = () => { baseReady = true; requestDraw(); };
  baseImg.onerror = () => { toast("底图加载失败：请检查 data/basemap.jpg"); };
  if (D.map.img) baseImg.src = D.map.img;
  else baseImg.onerror = null;

  /* 王国之泪：三层地形底图，按当前层切换；非当前层延后加载以省流量 */
  const TOTK_BASE = IS_TOTK ? {
    ground: "data/totk-ground.jpg",
    underground: "data/totk-depths.jpg",
    sky: "data/totk-sky.jpg"
  } : null;
  const totkImgs = {};
  function ensureTotkBase(key) {
    if (!TOTK_BASE) return;
    if (!TOTK_BASE[key] || totkImgs[key]) return;
    const im = new Image();
    im.decoding = "async";
    im.onload = () => requestDraw();
    im.src = TOTK_BASE[key];
    totkImgs[key] = im;
  }
  if (TOTK_BASE) ensureTotkBase("ground");

  const customImg = new Image();
  let customReady = false;

  /* ---------------- 视图 ---------------- */

  /* 顶栏与底部进度条之间的可视带：地图在带内居中，避免整屏居中在竖屏上留出大片空白 */
  let BAND = { top: 0, height: 0 };

  function contentBand() {
    if (BAND.height > 0) return BAND;
    const tb = document.querySelector(".topbar");
    const ch = document.getElementById("chips");
    let top = 0;
    if (tb) top = Math.max(top, tb.getBoundingClientRect().bottom);
    if (ch) top = Math.max(top, ch.getBoundingClientRect().bottom);
    const foot = document.querySelector("footer.hud");
    let bottomReserve = 86;
    if (foot) {
      const r = foot.getBoundingClientRect();
      if (r.height > 0) bottomReserve = Math.max(64, size.h - r.top + 4);
    }
    const bandBottom = Math.max(top + 120, size.h - bottomReserve);
    BAND = { top: top, bottom: bandBottom, height: Math.max(1, bandBottom - top) };
    return BAND;
  }

  function resetBand() { BAND = { top: 0, height: 0 }; }

  function clampView() {
    const w = MW(), h = MH();
    if (w <= size.w) view.x = (size.w - w) / 2;
    else view.x = clamp(view.x, size.w - w, 0);
    if (h <= size.h) {
      const band = contentBand();
      /* 先带内居中，再限制在画布内，保证既不顶部悬空也不越出底边 */
      view.y = clamp(band.top + (band.height - h) / 2, Math.min(0, size.h - h), Math.max(0, size.h - h));
    } else {
      view.y = clamp(view.y, size.h - h, 0);
    }
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const lowMem = (navigator.deviceMemory || 8) <= 4;
    const dpr = Math.min(window.devicePixelRatio || 1, lowMem ? 2 : 2.5);
    size.w = w; size.h = h; size.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S0 = Math.max(1, Math.min(w, h / ASPECT));
    resetBand();
    if (!isFinite(view.s) || view.s <= 0 || !isFinite(view.x) || !isFinite(view.y)) {
      fitView();
      return;
    }
    clampView();
    requestDraw();
  }

  function fitView() {
    const cover = Math.max(size.w / S0, size.h / (S0 * ASPECT));
    const contain = Math.min(size.w / S0, size.h / (S0 * ASPECT));
    /* 竖屏长宽比大时 cover 可达 2.6 倍，全要素会把地形糊住；
       限制在 contain 的 2 倍以内，宁可上下留少量边 */
    view.s = clamp(Math.min(cover, contain * 2) * 0.98, 1, MAXS);
    view.x = size.w / 2 - 0.47 * MW();
    view.y = size.h / 2 - 0.44 * MH();
    clampView();
    requestDraw();
  }

  function zoomAt(px, py, factor) {
    const ns = clamp(view.s * factor, 1, MAXS);
    const k = ns / view.s;
    view.x = px - (px - view.x) * k;
    view.y = py - (py - view.y) * k;
    view.s = ns;
    clampView();
    requestDraw();
  }

  function focusOn(m, targetS) {
    view.s = clamp(targetS || Math.max(view.s, 3.2), 1, MAXS);
    view.x = size.w / 2 - m.x * MW();
    view.y = size.h / 2 - m.y * MH();
    clampView();
    requestDraw();
  }

  /* ---------------- 绘制 ---------------- */
  let needDraw = false, lastPulseDraw = 0;

  function requestDraw() {
    if (needDraw) return;
    needDraw = true;
    requestAnimationFrame(draw);
  }

  function draw() {
    needDraw = false;
    if (!isFinite(view.s) || view.s <= 0) { fitView(); return; }
    const w = size.w, h = size.h, T = performance.now();
    const mw = MW(), mh = MH();

    const og = ctx.createLinearGradient(0, 0, w * 0.35, h);
    og.addColorStop(0, "#071722");
    og.addColorStop(0.5, "#05121b");
    og.addColorStop(1, "#030c13");
    ctx.fillStyle = og;
    ctx.fillRect(0, 0, w, h);

    let img = customReady ? customImg : (baseReady ? baseImg : null);
    if (TOTK_BASE) {
      const bk = totkLayer === "all" ? "ground" : totkLayer;
      ensureTotkBase(bk);
      const im = totkImgs[bk];
      img = (im && im.complete && im.naturalWidth) ? im : null;
    }
    if (img) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, view.x, view.y, mw, mh);
    } else {
      ctx.fillStyle = "rgba(9,24,34,.97)";
      ctx.fillRect(view.x, view.y, mw, mh);
      if (IS_TOTK) drawGrid(view.x, view.y, mw, mh);
    }

    ctx.strokeStyle = "rgba(66,226,255,.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(view.x + 0.5, view.y + 0.5, mw - 1, mh - 1);

    const list = [];
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      if (IS_TOTK && totkLayer !== "all" && m.layer !== totkLayer) continue;
      if (!layerOn[m.kind]) continue;
      const a = m.minZ <= 1 ? 1 : clamp((view.s - m.minZ) / 0.6, 0, 1);
      if (a < 0.03) continue;
      const done = !!store.done[m.id];
      if (onlyUndone && done) continue;
      const sx = view.x + m.x * mw;
      const sy = view.y + m.y * mh;
      if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) continue;
      list.push({ m: m, x: sx, y: sy, done: done, a: a });
    }

    const order = { korok: 0, chest: 0, camp: 1, monster: 2, shrine: 3, fairy: 3, lab: 3, village: 3, stable: 3, beast: 4, tower: 5 };
    list.sort((a, b) => (order[a.m.kind] || 1) - (order[b.m.kind] || 1));
    for (let i = 0; i < list.length; i++) drawMarker(list[i], list[i].a);

    /* 塔名：中高倍缩放时显示 */
    const narrow = size.w < 520;
    if (layerOn.tower && view.s > (narrow ? 3.2 : 2.4)) {
      const la = clamp((view.s - (narrow ? 3.2 : 2.4)) / 0.9, 0, 1) * 0.92;
      ctx.save();
      ctx.font = "600 " + (narrow ? "9.5" : "10.5") + "px " + FSANS;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let i = 0; i < D.towers.length; i++) {
        const t = D.towers[i];
        const sx = view.x + t.x * mw;
        const sy = view.y + t.y * mh;
        if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) continue;
        ctx.globalAlpha = la;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(3,10,16,.9)";
        ctx.strokeText(t.name, sx, sy + 15);
        ctx.fillStyle = "#8ef0ff";
        ctx.fillText(t.name, sx, sy + 15);
      }
      ctx.restore();
    }

    if (selected) {
      const sx = view.x + selected.x * mw;
      const sy = view.y + selected.y * mh;
      const ph = (T / 1100) % 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 13 + ph * 26, 0, TAU);
      ctx.strokeStyle = "rgba(126,236,255," + (0.75 * (1 - ph)).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (T - lastPulseDraw > 32) { lastPulseDraw = T; requestDraw(); }
    }
  }


  function drawMarker(d, alpha) {
    const m = d.m;
    const a = alpha === undefined ? 1 : alpha;
    /* 王国之泪点位达 3552 个，按缩放收敛图标尺寸，避免低倍时糊成一片 */
    const sz = (m.size || 18) * (IS_TOTK ? clamp(view.s / 3, 0.5, 1) : 1);

    ctx.save();
    ctx.globalAlpha = a;
    /* 阴影只给主体标记；宝箱/呀哈哈/营火数量大，关闭以保证帧率 */
    if (m.kind !== "korok" && m.kind !== "chest" && m.kind !== "camp") {
      ctx.shadowColor = "rgba(0,0,0,.9)";
      ctx.shadowBlur = 6;
    }

    /* 任务加圆形底衬：图标本身多为白色卷轴，与宝箱同类形状，需明确区分 */
    if (m.kind === "quest") {
      const qc = QCOL[m.questKind] || "#ffd166";
      ctx.beginPath();
      ctx.arc(d.x, d.y, sz * 0.66, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(6,12,18,.62)";
      ctx.fill();
      ctx.strokeStyle = qc;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    let src, ar = 1;
    if (m.kind === "beast") {
      src = getIcon("beast" + (m.name.indexOf("鲁达尼亚") >= 0 ? "Fire"
        : m.name.indexOf("梅度") >= 0 ? "Wind"
        : m.name.indexOf("露塔") >= 0 ? "Water" : "Thunder"));
    } else if (isShrine(m.kind)) {
      /* 本体：未完成琥珀、完成原蓝；DLC：未完成深紫、完成亮紫，两类永久可辨 */
      let rgb = null;
      if (IS_TOTK) {
        rgb = (m.layer === "sky") ? (d.done ? "150,215,255" : "96,170,235")
                                  : (d.done ? "140,235,200" : "236,146,32");
      } else if (m.kind === "shrine") { if (!d.done) rgb = "236,146,32"; }
      /* DLC 完成后不再染亮紫，直接使用本体完成后的原蓝图标 */
      else { if (!d.done) rgb = "146,108,230"; }
      if (rgb) {
        const t = getTinted(m.icon || "shrine", rgb);
        src = t.ready ? t.cv : getIcon("shrine");
      } else src = getIcon("shrine");
    } else if (d.done) {
      /* 其余图层统一「已完成」态：图标去色转灰蓝并压低不透明度，右下角加勾选角标 */
      const t = getTinted(m.icon || "chest", "126,148,166");
      src = t.ready ? t.cv : getIcon(m.icon);
      ctx.globalAlpha = a * 0.55;
    } else {
      src = getIcon(m.icon);
    }

    /* 图标尚未解码时跳过，避免 drawImage 抛错中断整轮绘制；加载完成后会自动重绘。
       染色结果是 canvas，没有 complete 属性，需单独放行——否则所有神庙都会被跳过。 */
    const isCanvas = src && src.tagName === "CANVAS";
    if (!src || (!isCanvas && (!src.complete || !(src.naturalWidth || src.width)))) { ctx.restore(); return; }

    /* 原始图标多为非正方形（塔 28×39），按高度归一、宽度等比，避免被压扁 */
    const nw = (isCanvas ? src.width : src.naturalWidth) || src.width || 1;
    const nh = (isCanvas ? src.height : src.naturalHeight) || src.height || 1;
    ar = nw / nh;
    const dh = sz, dw = sz * ar;
    ctx.drawImage(src, d.x - dw / 2, d.y - dh / 2, dw, dh);

    /* 非神庙图层的完成角标；神庙靠颜色区分，不再叠加，避免视觉冗余 */
    if (d.done && !isShrine(m.kind)) {
      const r = Math.max(3.6, sz * 0.3);
      const bx = d.x + dw * 0.34, by = d.y + dh * 0.34;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(6,14,20,.9)";
      ctx.fill();
      ctx.strokeStyle = "rgba(140,235,200,.85)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.45, by + r * 0.02);
      ctx.lineTo(bx - r * 0.08, by + r * 0.38);
      ctx.lineTo(bx + r * 0.5, by - r * 0.4);
      ctx.strokeStyle = "#8ef0ff";
      ctx.lineWidth = Math.max(1.2, r * 0.34);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    ctx.restore();

    if (view.s > 4.2 && isShrine(m.kind)) {
      ctx.save();
      ctx.globalAlpha = clamp((view.s - 4.2) / 1.2, 0, 0.85) * a;
      ctx.font = "600 10px " + FSANS;
      ctx.textAlign = "center";
      ctx.fillStyle = d.done ? "#8ef0ff" : (m.kind === "shrine_dlc" ? "#c9a7ff" : "#ffd7a3");
      ctx.shadowColor = "rgba(0,0,0,.95)";
      ctx.shadowBlur = 4;
      ctx.fillText(String(m.idx), d.x, d.y + sz / 2 + 11);
      ctx.restore();
    }
  }

  function shrineName(m) {
    return store.names[m.id] || NAME(m.id, m.name) || T("神庙");
  }

  /* ---------------- 统计 ---------------- */
  function shrineProgress() {
    let done = 0;
    D.shrines.forEach((s, i) => { if (s[3] === 2) return; if (store.done["s_" + i]) done++; });
    return { done: done, total: SHRINE_TOTAL };
  }
  function korokProgress() {
    let done = 0;
    D.koroks.forEach((s, i) => { if (store.done["k_" + i]) done++; });
    return { done: done, total: KOROK_TOTAL };
  }
  function areaStats(kind) {
    const out = {};
    D.towers.forEach(t => { out[t.id] = { total: 0, done: 0 }; });
    D.shrines.forEach((s, i) => {
      if (s[3] === 2) return;
      if (kind && (s[3] === 1 ? "shrine_dlc" : "shrine") !== kind) return;
      const st = out[s[2]];
      if (!st) return;
      st.total++;
      if (store.done["s_" + i]) st.done++;
    });
    return out;
  }

  /* 王国之泪：按三层统计 */
  function totkSplit() {
    const o = { ground: { done: 0, total: 0 }, underground: { done: 0, total: 0 }, sky: { done: 0, total: 0 } };
    (D.totk || []).forEach((m, i) => {
      const g = o[m[3]] || o.ground;
      g.total++;
      if (store.done["s_" + i]) g.done++;
    });
    return o;
  }

  function totkTotal() {
    let done = 0, total = 0;
    (D.totk || []).forEach((m, i) => { total++; if (store.done["s_" + i]) done++; });
    return { done, total };
  }

  /* 本体 / DLC 分开计数 */
  function shrineSplit() {
    const o = { base: { done: 0, total: 0 }, dlc: { done: 0, total: 0 } };
    D.shrines.forEach((s, i) => {
      if (s[3] === 2) return;
      const g = s[3] === 1 ? o.dlc : o.base;
      g.total++;
      if (store.done["s_" + i]) g.done++;
    });
    return o;
  }

  /* ---------------- 详情 ---------------- */
  let sheetOpen = false;

  function fmtCoord(m) {
    const f = (v) => (v < 0 ? "-" : "") + String(Math.abs(Math.round(v))).padStart(4, "0");
    return f(m.wx) + " , " + f(m.wz);
  }

  function iconSvg(kind, col) {
    const c = col || KCOL[kind] || "#9fb8c8";
    const wrap = (inner) => '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + inner + "</svg>";
    switch (kind) {
      case "shrine": return wrap('<path d="M12 3l7 5v10H5V8z"/><path d="M9.5 18v-5h5v5"/>');
      case "tower": return wrap('<path d="M12 3l5 4v13H7V7z"/><path d="M12 9v8"/>');
      case "beast": return wrap('<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="2.4"/>');
      case "korok": return wrap('<path d="M12 20c0-6 3-10 8-11-1 6-4 9-8 11z"/><path d="M12 20C9 15 6 13 4 8c5 1 7 4 8 12z"/>');
      case "fairy": return wrap('<path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/>');
      case "lab": return wrap('<path d="M4 20V11a8 8 0 0116 0v9z"/><path d="M12 3V1M9 15h6"/>');
      default: return wrap('<path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/>');
    }
  }

  function openSheet(m) {
    selected = m;
    const col = KCOL[m.kind] || "#9fb8c8";
    $("sIcon").innerHTML = iconSvg(m.kind, col);
    $("sIcon").style.background = "rgba(255,255,255,.04)";
    $("sIcon").style.borderColor = col + "55";

    if (isShrine(m.kind)) {
      $("sName").textContent = shrineName(m);
      if (IS_TOTK) {
        const LN = { ground: T("地上"), underground: T("地下"), sky: T("天空") };
        $("sType").textContent = (KNAME[m.kind] || T("点位")) + " · " + (LN[m.layer] || T("地上"));
      } else {
        $("sType").textContent = (m.special ? T("特殊神庙 · ") : (m.dlc ? T("英杰们的诗篇 · DLC 神庙 · ") : T("本体神庙 · "))) + T(m.area || "海拉鲁");
      }
    } else if (m.kind === "korok") {
      $("sName").textContent = T("呀哈哈");
      $("sType").textContent = (m.place ? T(m.place) + " · " : "") + (window.I18N && window.I18N.lang() !== "zh"
        ? "#" + m.idx : "第 " + m.idx + " 颗");
    } else if (m.kind === "quest") {
      $("sName").textContent = NAME(m.id, m.name);
      $("sType").textContent = T(QKIND[m.questKind] || "任务") +
        (m.more && m.more.length ? (window.I18N && window.I18N.lang() !== "zh"
          ? " · " + (m.more.length + 1) + " quests here" : " · 同点位 " + (m.more.length + 1) + " 个任务") : "");
    } else {
      $("sName").textContent = NAME(m.id, m.name);
      $("sType").textContent = KNAME[m.kind] || T("地标");
    }

    const rows = [];
    if (isShrine(m.kind)) {
      if (m.trial) rows.push([T("试炼"), m.trial]);
      if (IS_TOTK && m.en) rows.push([T("英文名"), m.en]);
      if (IS_TOTK && m.coordText) rows.push([T("游戏坐标"), m.coordText]);
      if (m.quest) rows.push([T("挑战"), m.quest]);
      if (IS_TOTK) {
        if (m.cat) rows.push([T("类别"), m.cat]);
        rows.push([T("序号"), "#" + String(m.idx)]);
      } else {
        rows.push([T("塔区"), T(m.area) || "—"]);
        rows.push([T("编号"), "#" + String(m.idx).padStart(3, "0")]);
      }
    } else if (m.kind === "korok") {
      if (m.place) rows.push([T("地区"), m.place]);
      rows.push([T("编号"), "#" + String(m.idx).padStart(3, "0") + " / 900"]);
    }
    rows.push([T("坐标"), fmtCoord(m)]);
    $("sMeta").innerHTML = rows.map(r =>
      "<dt>" + r[0] + "</dt><dd" + (r[0] === "坐标" ? ' class="mono"' : "") + ">" + r[1] + "</dd>"
    ).join("");

    let note = m.note || "";
    if (m.kind === "quest" && m.more && m.more.length) {
      note += "\n\n" + T("同一点位另有：");
      m.more.forEach(q => { note += "\n· " + q.name + (q.note ? "：" + q.note : ""); });
    }
    if (m.questInfo) {
      const q = m.questInfo.split("｜");
      note = T("神庙挑战") + ": " + m.quest + "\n" + T("起点") + ": " + (q[0] || "—") +
             "  " + T("委托者") + ": " + (q[1] || "—") + "\n" + (q[2] || "") +
             (m.note ? "\n" + m.note : "");
    }
    $("sNote").style.display = note ? "block" : "none";
    $("sNote").textContent = note;
    $("sNote").style.whiteSpace = "pre-line";

    const done = !!store.done[m.id];
    $("btnDone").classList.toggle("is-done", done);
    $("btnDoneTxt").textContent = done ? T("已完成") : T("标记完成");
    $("btnVideoTxt").textContent = store.links[m.id] ? T("播放已绑定视频") : T(IS_YT() ? "YouTube 看攻略" : "B 站看攻略");
    $("sMini").textContent = T("检索词：") + buildKw(m);

    renderNamePicker(m);
    guideOpen = false;
    $("guideBox").classList.remove("on");
    $("btnGuide").classList.remove("is-on");

    $("sheet").classList.add("open");
    sheetOpen = true;

    requestDraw();
  }

  function renderNamePicker(m) {
    const box = $("pickWrap");
    if (!box) return;
    if (!isShrine(m.kind)) { box.style.display = "none"; return; }
    box.style.display = "flex";
    const sel = $("namePick");
    const pool = markers
      .filter(x => isShrine(x.kind) && x.towerId === m.towerId)
      .map(x => shrineName(x));
    const uniq = pool.filter((v, i) => pool.indexOf(v) === i);
    const cur = shrineName(m);
    if (uniq.indexOf(cur) < 0) uniq.unshift(cur);
    sel.innerHTML = uniq.map(n => '<option' + (n === cur ? " selected" : "") + ">" + n + "</option>").join("");
    sel.value = cur;
  }

  function closeSheet() {
    $("sheet").classList.remove("open");
    sheetOpen = false;
    selected = null;
    requestDraw();
  }

  /* ---------------- 路线指引 ---------------- */
  let guideOpen = false;

  function anchorList() {
    return markers.filter(x => x.kind === "tower" || x.kind === "stable");
  }

  function guideMath(m, from) {
    const dx = m.wx - from.wx, dz = m.wz - from.wz;
    const dist = Math.hypot(dx, dz);
    let deg = Math.atan2(dx, -dz) * 180 / Math.PI;
    if (deg < 0) deg += 360;
    const dirs = ["正北", "东北", "正东", "东南", "正南", "西南", "正西", "西北"];
    return { dist: dist, deg: deg, dir: dirs[Math.round(deg / 45) % 8] };
  }

  function fmtDist(v) {
    return v >= 1000 ? (v / 1000).toFixed(2) + " km" : Math.round(v / 10) * 10 + " m";
  }

  function fillGuideFrom(m) {
    const sel = $("gFrom");
    const list = anchorList().slice().sort((a, b) =>
      Math.hypot(a.wx - m.wx, a.wz - m.wz) - Math.hypot(b.wx - m.wx, b.wz - m.wz));
    const keep = sel.value;
    sel.innerHTML = list.map(x =>
      '<option value="' + x.id + '">' + (x.kind === "tower" ? "塔 · " : "驿站 · ") + x.name + "</option>").join("");
    const hit = list.filter(x => x.id === keep)[0] || list[0];
    if (hit) sel.value = hit.id;
    updateGuide(m);
  }

  function updateGuide(m) {
    const from = byId[$("gFrom").value];
    if (!m || !from) return;
    const g = guideMath(m, from);
    $("gDir").textContent = g.dir + " · " + g.deg.toFixed(0) + "°";
    $("gDist").textContent = "直线 " + fmtDist(g.dist);
  }

  /* ---------------- 视频 ---------------- */
  function buildKw(m) {
    const en = !window.I18N || window.I18N.lang() !== "zh";
    const game = en ? (IS_TOTK ? "Tears of the Kingdom" : "Breath of the Wild") : "旷野之息";
    const nm = NAME(m.id, m.name) || "";
    if (en) {
      if (isShrine(m.kind)) return "Zelda " + game + " " + nm.replace(/ Shrine$/, "") + " shrine guide";
      if (m.kind === "korok") return "Zelda " + game + " korok " + (m.place || "");
      if (m.kind === "beast") return "Zelda " + game + " " + nm + " Divine Beast guide";
      if (m.kind === "tower") return "Zelda " + game + " " + nm + " tower";
      if (m.kind === "quest") return "Zelda " + game + " " + nm + " quest guide";
      return "Zelda " + game + " " + nm;
    }
    if (isShrine(m.kind)) return "塞尔达传说 旷野之息 " + shrineName(m) + " 攻略";
    if (m.kind === "korok") return "塞尔达传说 旷野之息 呀哈哈 " + (m.place || "位置");
    if (m.kind === "beast") return "塞尔达传说 旷野之息 " + m.name + " 神兽 攻略";
    if (m.kind === "tower") return "塞尔达传说 旷野之息 " + m.name + " 解锁";
    if (m.kind === "quest") return "塞尔达传说 旷野之息 " + m.name + " 任务 攻略";
    return "塞尔达传说 旷野之息 " + m.name;
  }

  function openBili(m) {
    const custom = store.links[m.id];
    const bridge = window.NativeBridge;

    /* 非中文语言或非中国大陆区域：改用 YouTube 搜索 */
    if (IS_YT()) {
      if (custom) {
        if (bridge && bridge.openVideo) bridge.openVideo(custom);
        else window.open(custom, "_blank");
        return;
      }
      window.open("https://www.youtube.com/results?search_query=" + encodeURIComponent(buildKw(m)), "_blank");
      return;
    }

    /* 安卓壳：交给原生决定 —— 已装 B 站则拉起 App 视频页，未装才回退浏览器 */
    if (custom) {
      if (bridge && bridge.openVideo) bridge.openVideo(custom);
      else window.open(custom, "_blank");
      return;
    }

    const kw = encodeURIComponent(buildKw(m));
    if (store.set.videoMode !== "app") {
      window.open("https://search.bilibili.com/all?keyword=" + kw, "_blank");
      return;
    }
    if (bridge && bridge.openVideo) {
      bridge.openVideo("https://search.bilibili.com/all?keyword=" + kw);
      return;
    }
    let left = false;
    const onVis = () => { if (document.hidden) left = true; };
    document.addEventListener("visibilitychange", onVis);
    try { window.location.href = "bilibili://search?keyword=" + kw; } catch (e) { /* 忽略 */ }
    setTimeout(() => {
      document.removeEventListener("visibilitychange", onVis);
      if (!left) window.open("https://search.bilibili.com/all?keyword=" + kw, "_blank");
    }, 950);
  }

  /* ---------------- 手势 ---------------- */
  const pointers = new Map();
  let dragStart = null, moved = 0, lastTap = 0, pinchStart = 0, pinchS = 1;

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
      moved = 0;
    } else if (pointers.size === 2) {
      const p = [...pointers.values()];
      pinchStart = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      pinchS = view.s;
      dragStart = null;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
      const p = [...pointers.values()];
      const dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (pinchStart > 0) {
        const ns = clamp(pinchS * (dist / pinchStart), 1, MAXS);
        const cx = (p[0].x + p[1].x) / 2, cy = (p[0].y + p[1].y) / 2;
        const k = ns / view.s;
        view.x = cx - (cx - view.x) * k;
        view.y = cy - (cy - view.y) * k;
        view.s = ns;
        clampView();
        requestDraw();
      }
      return;
    }

    if (dragStart) {
      const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      view.x = dragStart.vx + dx;
      view.y = dragStart.vy + dy;
      clampView();
      requestDraw();
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = 0;
    if (pointers.size === 0) {
      if (dragStart && moved < 9) {
        const now = performance.now();
        if (now - lastTap < 300 && lastTap > 0) {
          zoomAt(e.clientX, e.clientY, 1.9);
          lastTap = 0;
        } else {
          lastTap = now;
          const hit = hitTest(e.clientX, e.clientY);
          if (hit) openSheet(hit);
          else if (sheetOpen) closeSheet();
        }
      }
      dragStart = null;
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.deltaY > 0 ? 0.88 : 1.14);
  }, { passive: false });

  function hitTest(px, py) {
    let best = null, bestD = 1e9;
    const mw = MW(), mh = MH();
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      if (!layerOn[m.kind]) continue;
      if (view.s < (m.minZ || 1) - 0.15) continue;
      if (IS_TOTK && totkLayer !== "all" && m.layer !== totkLayer) continue;
      if (onlyUndone && store.done[m.id]) continue;
      const sx = view.x + m.x * mw;
      const sy = view.y + m.y * mh;
      const r = Math.max(22, (m.size || 18) / 2 + 9);
      const d = Math.hypot(sx - px, sy - py);
      if (d < r && d < bestD) { bestD = d; best = m; }
    }
    return best;
  }

  /* ---------------- 图鉴 ---------------- */
  let tab = "shrine";
  let q = "";

  const TABS = KORDER.map(k => [k, KNAME[k] || LAYERS[k].name]);

  function renderTabs() {
    $("tabs").innerHTML = TABS.map(t =>
      '<button class="tab ' + (tab === t[0] ? "on" : "") + '" data-t="' + t[0] + '">' + t[1] + "</button>"
    ).join("");
  }

  function renderList() {
    renderTabs();
    renderRates();
    const kw = q.trim().toLowerCase();
    let html = "";

    if (!IS_TOTK && (tab === "shrine" || tab === "shrine_dlc")) {
      const stat = areaStats(tab);
      D.towers.forEach(tw => {
        const items = markers.filter(m => m.kind === tab && m.towerId === tw.id && !m.special);
        if (!items.length) return;
        const st = stat[tw.id];
        const grpTitle = tw.name ? (T(tw.area) + " · " + NAME("t_" + tw.id, tw.name)) : (T(tw.area) || T("未分区"));
        html += '<div class="grp"><h3>' + grpTitle + "<span>" + st.done + " / " + st.total + "</span></h3>";
        items.forEach(m => {
          const done = !!store.done[m.id];
          html += '<div class="row ' + (done ? "done" : "") + '" data-id="' + m.id + '">' +
            '<div class="rdot" style="color:' + (KCOL[tab] || "#ffa63d") + '"></div>' +
            '<div class="rname">' + shrineName(m).replace("神庙", "") +
            (m.dlc ? ' <i style="display:inline;color:#b58cff">DLC</i>' : "") +
            "<i>#" + String(m.idx).padStart(3, "0") + " · " + (m.quest ? "挑战·" + m.quest : (m.trial || fmtCoord(m))) + "</i></div>" +
            '<div class="chk" data-chk="' + m.id + '"><svg viewBox="0 0 24 24"><path d="M4.5 12.6l4.6 4.6L19.5 6.8"/></svg></div>' +
            "</div>";
        });
        html += "</div>";
      });
    } else if (tab === "korok") {
      const kp = korokProgress();
      html += '<div class="grp"><h3>全图呀哈哈<span>' + kp.done + " / " + kp.total + "</span></h3>" +
        '<div class="mini" style="text-align:left;padding:8px 10px 12px;line-height:1.7">' +
        "900 颗均为游戏内实体坐标，每颗带所在地区与解谜方法。地图缩放至 2.7 倍以上显示，点击即可查看解法并勾选。</div></div>";
    } else {
      const items = markers.filter(m => m.kind === tab)
        .filter(m => {
          if (!kw) return true;
          const zh = (m.name || "").toLowerCase().includes(kw);
          const en = (NAME(m.id, "") || "").toLowerCase().includes(kw);
          return zh || en || (m.note || "").toLowerCase().includes(kw);
        });
      if (!items.length) html = '<div class="mini" style="padding:30px 0">' + T("无匹配结果") + '</div>';
      else {
        html += '<div class="grp"><h3>' + (KNAME[tab] || T("地标")) + "<span>" + items.length +
          (window.I18N && window.I18N.lang() !== "zh" ? " items" : " 项") + "</span></h3>";
        items.forEach(m => {
          const done = !!store.done[m.id];
          html += '<div class="row ' + (done ? "done" : "") + '" data-id="' + m.id + '">' +
            '<div class="rdot" style="color:' + (KCOL[m.kind] || "#9fb8c8") + '"></div>' +
            '<div class="rname">' + NAME(m.id, m.name) +
            (m.kind === "quest" ? ' <i style="display:inline;color:#ffd166">' + (QKIND[m.questKind] || "") +
              (m.more && m.more.length ? ((window.I18N && window.I18N.lang() !== "zh") ? " · +" + m.more.length : " · 同点 " + (m.more.length + 1)) : "") + "</i>" : "") +
            (m.note ? "<i>" + (m.note.length > 38 ? m.note.slice(0, 38) + "…" : m.note) + "</i>" : "") + "</div>" +
            '<div class="chk" data-chk="' + m.id + '"><svg viewBox="0 0 24 24"><path d="M4.5 12.6l4.6 4.6L19.5 6.8"/></svg></div>' +
            "</div>";
        });
        html += "</div>";
      }
    }
    $("dlist").innerHTML = html;
  }

  /* ---------------- 同步码 ---------------- */
  function makeSyncCode() {
    const n = SHRINE_TOTAL + KOROK_TOTAL;
    const bytes = new Uint8Array(Math.ceil(n / 8));
    for (let i = 0; i < SHRINE_TOTAL; i++) {
      if (store.done["s_" + i]) bytes[i >> 3] |= 1 << (i & 7);
    }
    for (let i = 0; i < KOROK_TOTAL; i++) {
      if (store.done["k_" + i]) {
        const b = SHRINE_TOTAL + i;
        bytes[b >> 3] |= 1 << (b & 7);
      }
    }
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function applySyncCode(code) {
    const t = String(code || "").trim().replace(/-/g, "+").replace(/_/g, "/");
    if (!t) return 0;
    let bin;
    try { bin = atob(t); } catch (e) { return -1; }
    const n = SHRINE_TOTAL + KOROK_TOTAL;
    if (bin.length < Math.ceil(n / 8)) return -1;
    let cnt = 0;
    const done = {};
    for (let i = 0; i < SHRINE_TOTAL; i++) {
      if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) { done["s_" + i] = 1; cnt++; }
    }
    for (let i = 0; i < KOROK_TOTAL; i++) {
      const b = SHRINE_TOTAL + i;
      if (bin.charCodeAt(b >> 3) & (1 << (b & 7))) { done["k_" + i] = 1; cnt++; }
    }
    store.done = done;
    return cnt;
  }

  /* ---------------- 提示 ---------------- */
  let toastTimer = 0;
  function toast(msg) {
    const el = $("toast");
    el.textContent = T(msg);
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), 1900);
  }

  /* ---------------- 达成率 ---------------- */
  const RATE_KEYS = IS_TOTK ? KORDER.slice() : ["shrine", "shrine_dlc", "korok", "tower", "beast", "memory", "quest",
    "stable", "village", "fairy", "lab", "chest", "monster", "camp"];

  function renderRates() {
    const el = $("rates");
    if (!el) return;
    const st = {};
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      const a = st[m.kind] || (st[m.kind] = { done: 0, total: 0 });
      a.total++;
      if (store.done[m.id]) a.done++;
    }
    let html = "";
    RATE_KEYS.forEach(k => {
      const a = st[k];
      if (!a || !a.total) return;
      const pct = a.done / a.total;
      const col = KCOL[k] || "#42e2ff";
      html += '<div class="rate">' +
        '<b style="color:' + col + '">' + Math.round(pct * 100) + "%</b>" +
        "<em>" + (KNAME[k] || k) + "</em>" +
        '<div class="rb"><i style="width:' + (pct * 100).toFixed(1) + "%;background:" + col + '"></i></div>' +
        "<u>" + a.done + " / " + a.total + "</u></div>";
    });
    el.innerHTML = html;
  }

  /* ---------------- HUD ---------------- */
  function renderHud() {
    const p = IS_TOTK ? totkTotal() : shrineProgress();
    const r = p.total ? p.done / p.total : 0;
    if ($("hudLabel")) $("hudLabel").textContent = IS_TOTK ? "已标记" : "神庙已通关";
    $("hudDone").textContent = p.done;
    $("hudTotal").textContent = p.total;
    $("hudBar").style.width = (r * 100).toFixed(1) + "%";
    $("ringArc").style.strokeDashoffset = (113.1 * (1 - r)).toFixed(1);
    $("ringPct").textContent = Math.round(r * 100) + "%";
    if (IS_TOTK) {
      const tk = totkSplit();
      if ($("hudBase")) $("hudBase").textContent = T("地上") + " " + tk.ground.done + "/" + tk.ground.total;
      if ($("hudDlc")) $("hudDlc").textContent =
        "地下 " + tk.underground.done + "/" + tk.underground.total +
        " · 空 " + tk.sky.done + "/" + tk.sky.total;
    } else {
      const sp = shrineSplit();
      if ($("hudBase")) $("hudBase").textContent = T("本体") + " " + sp.base.done + "/" + sp.base.total;
      if ($("hudDlc")) $("hudDlc").textContent = "DLC " + sp.dlc.done + "/" + sp.dlc.total;
    }
  }

  function renderChips() {
    const counts = {};
    /* 特殊神庙（复苏神庙）不计入图层数量，与 136 座统计口径保持一致 */
    markers.forEach(m => { if (m.special) return; counts[m.kind] = (counts[m.kind] || 0) + 1; });

    /* 王国之泪：芯片是「层」过滤，不是图层开关 */
    if (IS_TOTK) {
      const sp = totkSplit();
      const mk = (k, label, n, color) =>
        '<button class="chip ' + (totkLayer === k ? "on" : "") + '" data-l="' + k + '">' +
        '<span class="dot" style="color:' + color + '"></span>' + label +
        (n != null ? '<span class="n">' + n + "</span>" : "") + "</button>";
      let layerHtml =
        mk("all", "全部", sp.ground.total + sp.underground.total + sp.sky.total, "#42e2ff") +
        mk("ground", "地上", sp.ground.total, "#ffa63d") +
        mk("underground", "地下", sp.underground.total, "#7ef0c0") +
        mk("sky", "天空", sp.sky.total, "#6aaee8");
      /* 类别开关：与层过滤并列，横向滚动 */
      let catHtml = "";
      KORDER.forEach(k => {
        if (!counts[k]) return;
        catHtml += '<button class="chip ' + (layerOn[k] ? "on" : "") + '" data-k="' + k + '">' +
          '<span class="dot" style="color:' + KCOL[k] + '"></span>' + KNAME[k] +
          '<span class="n">' + counts[k] + "</span></button>";
      });
      $("chips").innerHTML = layerHtml +
        '<span style="width:6px;flex:0 0 6px"></span>' + catHtml;
      return;
    }

    let html = '<button class="chip" id="chipAll"><span class="dot" style="color:#42e2ff"></span>全部</button>';
    KORDER.forEach(k => {
      if (!counts[k]) return;
      html += '<button class="chip ' + (layerOn[k] ? "on" : "") + '" data-k="' + k + '">' +
        '<span class="dot" style="color:' + KCOL[k] + '"></span>' + KNAME[k] +
        '<span class="n">' + counts[k] + "</span></button>";
    });
    $("chips").innerHTML = html;
  }

  /* ---------------- 事件 ---------------- */
  function bind() {
    $("chips").addEventListener("click", (e) => {
      const lchip = e.target.closest(".chip[data-l]");
      if (lchip) {
        totkLayer = lchip.dataset.l;
        if (TOTK_BASE) ensureTotkBase(totkLayer === "all" ? "ground" : totkLayer);
        renderChips(); renderHud(); requestDraw();
        return;
      }
      if (e.target.closest("#chipAll")) {
        const anyOff = KORDER.some(k => !layerOn[k]);
        KORDER.forEach(k => (layerOn[k] = anyOff));
        renderChips(); requestDraw();
        return;
      }
      const chip = e.target.closest(".chip[data-k]");
      if (!chip) return;
      layerOn[chip.dataset.k] = !layerOn[chip.dataset.k];
      renderChips(); requestDraw();
    });

    const libBtn = $("btnLib");
    if (libBtn) {
      libBtn.addEventListener("click", () => {
        if (HAS_GAME) {
          const u = new URL(location.href);
          u.searchParams.delete("game");
          location.href = u.toString();
        } else if (window.Library) {
          window.Library.show();
        }
      });
    }

    $("btnIn").addEventListener("click", () => zoomAt(size.w / 2, size.h / 2, 1.45));
    $("btnOut").addEventListener("click", () => zoomAt(size.w / 2, size.h / 2, 0.69));
    $("btnRecenter").addEventListener("click", () => { fitView(); toast("视图已复位"); });

    $("btnCloseSheet").addEventListener("click", closeSheet);

    $("btnGuide").addEventListener("click", () => {
      if (!selected) return;
      guideOpen = !guideOpen;
      $("guideBox").classList.toggle("on", guideOpen);
      $("btnGuide").classList.toggle("is-on", guideOpen);
      if (guideOpen) { fillGuideFrom(selected); requestDraw(); }
    });

    $("gFrom").addEventListener("change", () => { if (selected) updateGuide(selected); });

    $("ringTap").addEventListener("click", () => {
      renderRates();
      $("ratePanel").classList.add("open");
    });
    $("btnCloseRate").addEventListener("click", () => $("ratePanel").classList.remove("open"));
    $("btnVideo").addEventListener("click", () => { if (selected) openBili(selected); });

    $("btnDone").addEventListener("click", () => {
      if (!selected) return;
      const id = selected.id;
      if (store.done[id]) delete store.done[id]; else store.done[id] = 1;
      persist();
      const done = !!store.done[id];
      $("btnDone").classList.toggle("is-done", done);
      $("btnDoneTxt").textContent = done ? "已完成" : "标记完成";
      renderHud(); requestDraw();
    });

    $("namePick").addEventListener("change", (e) => {
      if (!selected) return;
      store.names[selected.id] = e.target.value;
      persist();
      $("sName").textContent = e.target.value;
      $("sMini").textContent = T("检索词：") + buildKw(selected);
      toast("已校正为「" + e.target.value + "」");
      renderList();
    });

    $("btnLocate").addEventListener("click", () => {
      if (selected) focusOn(selected, Math.max(view.s, 3.2));
    });

    $("btnShare").addEventListener("click", async () => {
      if (!selected) return;
      const u = new URL(location.href);
      u.searchParams.set("game", GAME);
      u.searchParams.set("p", selected.id);
      const link = u.toString();
      try {
        await navigator.clipboard.writeText(link);
        toast("链接已复制，可直接分享");
      } catch (e) {
        window.prompt("复制此链接分享（长按选择复制）", link);
      }
    });

    $("btnBind").addEventListener("click", () => {
      if (!selected) return;
      const cur = store.links[selected.id] || "";
      const v = window.prompt("粘贴 B 站视频链接或 BV 号（留空取消绑定）", cur);
      if (v === null) return;
      const t = v.trim();
      if (!t) { delete store.links[selected.id]; toast("已取消绑定"); }
      else {
        const mm = t.match(/BV[0-9A-Za-z]{8,12}/);
        store.links[selected.id] = mm ? "https://www.bilibili.com/video/" + mm[0] : t;
        toast("已绑定该条目的专属视频");
      }
      persist();
      $("btnVideoTxt").textContent = store.links[selected.id] ? T("播放已绑定视频") : T(IS_YT() ? "YouTube 看攻略" : "B 站看攻略");
    });

    $("btnCodex").addEventListener("click", () => { renderList(); $("drawer").classList.add("open"); });
    $("btnCloseDrawer").addEventListener("click", () => $("drawer").classList.remove("open"));
    $("btnSearch").addEventListener("click", () => { renderList(); $("drawer").classList.add("open"); });
    $("q").addEventListener("input", (e) => { q = e.target.value; renderList(); });
    $("tabs").addEventListener("click", (e) => {
      const t = e.target.closest(".tab");
      if (!t) return;
      tab = t.dataset.t;
      renderList();
    });

    $("dlist").addEventListener("click", (e) => {
      const chk = e.target.closest("[data-chk]");
      if (chk) {
        const id = chk.dataset.chk;
        if (store.done[id]) delete store.done[id]; else store.done[id] = 1;
        persist(); renderList(); renderHud(); requestDraw();
        e.stopPropagation();
        return;
      }
      const row = e.target.closest(".row");
      if (!row) return;
      const m = byId[row.dataset.id];
      if (!m) return;
      $("drawer").classList.remove("open");
      focusOn(m);
      setTimeout(() => openSheet(m), 220);
    });

    $("btnSetting").addEventListener("click", () => $("settings").classList.add("open"));

    /* 仅安卓壳内提供安全退出：先落盘，再关闭 Activity */
    if ($("btnExit") && typeof window.NativeBridge !== "undefined") {
      $("secExit").style.display = "";
      $("btnExit").addEventListener("click", () => {
        window.__flushSave();
        try { window.NativeBridge.exitApp(); }
        catch (e) { toast("当前环境不支持退出"); }
      });
    }
    $("btnCloseSetting").addEventListener("click", () => $("settings").classList.remove("open"));

    $("segVideo").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      store.set.videoMode = b.dataset.v;
      [...$("segVideo").children].forEach(x => x.classList.toggle("on", x === b));
      persist();
    });

    $("swOnlyUndone").addEventListener("click", () => {
      onlyUndone = !onlyUndone;
      store.set.onlyUndone = onlyUndone;
      $("swOnlyUndone").classList.toggle("on", onlyUndone);
      persist(); requestDraw();
    });

    $("btnUpload").addEventListener("click", () => $("fileInput").click());
    $("fileInput").addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        customImg.onload = () => {
          customReady = true;
          $("baseName").textContent = "自定义图片";
          requestDraw();
          toast("底图已载入");
        };
        customImg.src = fr.result;
      };
      fr.readAsDataURL(f);
    });

    $("btnSyncOut").addEventListener("click", () => {
      const code = makeSyncCode();
      const txt = "BOTW1-" + code;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => toast("同步码已复制，共 " + txt.length + " 字符"), () => window.prompt("复制下面的同步码：", txt));
      } else {
        window.prompt("复制下面的同步码：", txt);
      }
    });

    $("btnSyncIn").addEventListener("click", () => {
      const v = window.prompt("粘贴同步码（形如 BOTW1-xxxx）");
      if (!v) return;
      const n = applySyncCode(v.replace(/^BOTW1-/, ""));
      if (n < 0) { toast("同步码无效或长度不足"); return; }
      persist(); renderHud(); renderList(); requestDraw();
      toast("已同步：共 " + n + " 项完成");
    });

    $("btnExport").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "botw-progress-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("进度已导出");
    });

    $("btnImport").addEventListener("click", () => $("importInput").click());
    $("importInput").addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const o = JSON.parse(fr.result);
          if (o.done) store.done = o.done;
          if (o.links) store.links = o.links;
          if (o.names) store.names = o.names;
          persist(); renderHud(); renderList(); requestDraw();
          toast("进度已导入");
        } catch (err) { toast("文件格式不正确"); }
      };
      fr.readAsText(f);
    });

    $("btnReset").addEventListener("click", () => {
      if (!window.confirm("确定清空全部勾选与绑定视频？此操作不可撤销。")) return;
      store.done = {}; store.links = {};
      persist(); renderHud(); renderList(); requestDraw();
      toast("进度已清空");
    });

    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", () => setTimeout(resize, 220));
  }

  /* ---------------- 供云同步调用 ---------------- */
  window.__toast = toast;

  /* 安卓壳的系统返回键：优先关闭已打开的界面层，全部关闭后由壳决定是否退出。
     不再依赖 WebView 历史回退——回退会把页面退回旧状态，造成存档污染。 */
  window.__shellBack = function () {
    try {
      /* 崩坏：星穹铁道 分层地图 */
      if (window.StarRailMap && window.StarRailMap.isOpen && window.StarRailMap.isOpen()) { window.StarRailMap.close(); return true; }
      /* 原神分层地图 */
      if (window.GenshinMap && window.GenshinMap.isOpen && window.GenshinMap.isOpen()) { window.GenshinMap.close(); return true; }
      /* 历代 PC 版 GTA 本地地图 */
      if (window.GtaLegacyMap && window.GtaLegacyMap.isOpen && window.GtaLegacyMap.isOpen()) { window.GtaLegacyMap.close(); return true; }
      /* GTA5 本地地图 */
      if (window.GtaMap && window.GtaMap.isOpen && window.GtaMap.isOpen()) { window.GtaMap.close(); return true; }
      /* 三角洲行动专区优先于其他层 */
      if (window.Delta && window.Delta.isOpen && window.Delta.isOpen()) { window.Delta.close(); return true; }
      /* 游戏库：Wiki 视图 → 详情弹层 → 从二级页面退回列表 */
      const lib = window.Library;
      if (lib) {
        if (lib.wikiOpen && lib.wikiOpen()) { lib.closeWiki(); return true; }
        if (lib.sheetOpen && lib.sheetOpen()) { lib.closeSheet(); return true; }
        if (lib.visible && lib.visible()) {
          /* 由 ?game= 进入的二级页面：退回列表 */
          if (HAS_GAME) { location.href = location.pathname + "?lang=" + (localStorage.getItem("hyrule.lang") || "zh"); return true; }
          return false; /* 库即首页：交给系统退出 */
        }
      }
      const overlays = ["sheet", "drawer", "cloudPanel", "ratePanel", "settings"];
      for (let i = 0; i < overlays.length; i++) {
        const el = $(overlays[i]);
        if (el && el.classList.contains("open")) {
          if (overlays[i] === "sheet") closeSheet();
          else el.classList.remove("open");
          return true;
        }
      }
      return false;
    } catch (e) { return false; }
  };

  /* 退出前立即落盘，跳过 200ms 防抖，避免进程被杀丢最后一次勾选 */
  window.__flushSave = function () {
    clearTimeout(saveTimer);
    try { localStorage.setItem(SKEY, JSON.stringify(store)); } catch (e) { /* 忽略 */ }
  };
  window.MAP = {
    snapshot: function () {
      return { done: store.done, names: store.names, links: store.links };
    },
    /* 供云同步展示存档概况：只依据传入的 done 统计，不触碰当前状态 */
    summarize: function (done) {
      done = done || {};
      const ids = Object.keys(done).filter(k => done[k]);
      const cnt = {};
      let known = 0;
      markers.forEach(m => {
        if (!done[m.id]) return;
        known++;
        cnt[m.kind] = (cnt[m.kind] || 0) + 1;
      });
      const parts = KORDER.filter(k => cnt[k]).map(k => ({ key: k, name: KNAME[k], n: cnt[k] }));
      return {
        marked: ids.length,
        known: known,
        other: Math.max(0, ids.length - known),
        total: markers.length,
        parts: parts
      };
    },
    applyRemote: function (d) {
      if (!d) return;
      store.done = d.done || {};
      store.names = d.names || {};
      store.links = d.links || {};
      try { localStorage.setItem(SKEY, JSON.stringify(store)); } catch (e) { /* 忽略 */ }
      localStorage.setItem("map.lastLocal", String(Date.now()));
      renderHud(); renderList(); requestDraw();
      if (sheetOpen && selected) openSheet(selected);
    }
  };

  /* 王国之泪暂无地形底图，用世界坐标网格提供定位参考 */
  function drawGrid(x, y, w, h) {
    ctx.save();
    ctx.lineWidth = 1;
    const step = 0.1;
    for (let i = 1; i < 10; i++) {
      const gx = x + w * i * step, gy = y + h * i * step;
      ctx.strokeStyle = (i === 5) ? "rgba(120,210,255,.34)" : "rgba(120,210,255,.12)";
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(120,210,255,.30)";
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (view.s > 2.4) {
      ctx.fillStyle = "rgba(150,200,220,.72)";
      ctx.font = "500 10px ui-monospace,monospace";
      ctx.textAlign = "left";
      for (let i = 1; i < 10; i++) {
        const wx = Math.round(-6000 + 12000 * i * step);
        const wz = Math.round(5000 - 10000 * i * step);
        ctx.fillText(String(wx), x + w * i * step + 3, y + 11);
        ctx.fillText(String(wz), x + 3, y + h * i * step - 3);
      }
    }
    ctx.restore();
  }

  /* 王国之泪的文案与标题 */
  if (IS_TOTK) {
    document.title = "个人游戏助手 · 王国之泪";
    const bsub = document.querySelector(".bsub");
    if (bsub) bsub.textContent = "TEARS OF THE KINGDOM";
    if (!HAS_GAME) {
      document.title = "个人游戏助手";
      const bs = document.querySelector(".bsub");
      if (bs) bs.textContent = "ZELDA TOOLBOX";
    }
  }

  /* 分页高亮 */
  (function markGameTab() {
    const nav = $("gameSwitch");
    if (!nav) return;
    nav.querySelectorAll(".gs").forEach(a => {
      if (a.dataset.g === GAME) a.classList.add("on");
      a.addEventListener("click", () => {
        if (a.dataset.g === GAME) return;
        const u = new URL(location.href);
        u.searchParams.set("game", a.dataset.g);
        location.href = u.toString();
      });
    });
  })();

  /* ---------------- 启动 ---------------- */
  function boot() {
    resize();
    fitView();
    renderChips();
    renderHud();
    renderList();
    bind();
    $("baseName").textContent = "游戏原版地图";
    [...$("segVideo").children].forEach(x => x.classList.toggle("on", x.dataset.v === store.set.videoMode));
    $("swOnlyUndone").classList.toggle("on", onlyUndone);
    $("kwSample").textContent = T("例：") + buildKw({ kind: "shrine", id: "s_41", name: "玛·奥努神庙" });
    /* 非中文或非大陆：说明改为 YouTube */
    if ($("videoHint") && IS_YT()) {
      $("videoHint").textContent = T("攻略通过 YouTube 搜索打开；APP 优先模式仅对 B 站生效");
    }
    requestDraw();

    /* 分享链接：?p=s_1234 直接定位并展开该点位 */
    const shareId = new URLSearchParams(location.search).get("p");
    if (shareId) {
      const m = markers.find(x => x.id === shareId);
      if (m) {
        setTimeout(() => {
          if (IS_TOTK) { totkLayer = "all"; layerOn[m.kind] = true; renderChips(); }
          focusOn(m, 4.8);
          openSheet(m);
        }, 300);
      } else {
        toast("链接中的点位已不存在");
      }
    }

    if (!store.set.seen) {
      setTimeout(() => toast("双指缩放 · 拖动平移 · 点击标记查看详情"), 700);
      store.set.seen = 1;
      persist();
    }

    if ("serviceWorker" in navigator &&
        (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
