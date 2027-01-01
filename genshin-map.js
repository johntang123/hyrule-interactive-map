/* 《原神》分层本地交互地图（提瓦特大地图 + 渊下宫 + 层岩巨渊·地下矿区 + 旧日之海 + 远古圣山 + 空之神殿 + 霜月）
 * 数据：data/genshin-map.js（window.GENSHIN_MAPS）与 data/genshin/*.webp（米游社观测枢官方瓦片拼接）
 * 交互对齐 GTA / 三角洲地图：分层切换、图层开关、点位详情、达成率面板、图鉴查漏、搜索、本机进度。
 */
(function () {
  "use strict";

  var S = { inited: false, mid: "", map: null, s: 1, fit: 1, tx: 0, ty: 0, iw: 1024, ih: 1024,
    layers: {}, done: {}, sel: null, q: "", panel: "", atlasOnly: false, atlasLayer: "all" };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function esc(t) {
    return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function maps() { return (window.GENSHIN_MAPS && window.GENSHIN_MAPS.maps) || []; }
  function findMap(id) {
    var ms = maps();
    for (var i = 0; i < ms.length; i++) if (ms[i].id === id) return ms[i];
    return null;
  }
  function layers() { return (S.map && S.map.layers) || []; }
  function lkey(lid) { return S.map.id + ":" + lid; }
  function mkey(lid, i) { return S.map.id + ":" + lid + ":" + i; }
  function skey() { return "genshin.map.v1." + S.mid; }

  function loadState() {
    S.layers = {}; S.done = {};
    try {
      var raw = JSON.parse(localStorage.getItem(skey()) || "{}");
      if (raw && raw.done && typeof raw.done === "object") S.done = raw.done;
      if (raw && raw.layers && typeof raw.layers === "object") S.layers = raw.layers;
    } catch (e) { /* 忽略 */ }
  }
  function saveState() {
    try { localStorage.setItem(skey(), JSON.stringify({ done: S.done, layers: S.layers })); } catch (e) { /* 忽略 */ }
  }
  function ensureLayer(lid) {
    var k = lkey(lid);
    if (typeof S.layers[k] !== "boolean") S.layers[k] = true;
  }

  function findMarker(k) {
    if (!k) return null;
    var p = String(k).split(":");
    if (p.length < 3) return null;
    var lid = p[1], i = Number(p[2]), arr = layers();
    for (var a = 0; a < arr.length; a++) {
      if (arr[a].id === lid && arr[a].markers[i]) return { layer: arr[a], i: i, m: arr[a].markers[i] };
    }
    return null;
  }
  function totalCount() { return layers().reduce(function (n, l) { return n + l.markers.length; }, 0); }
  function layerDone(l) {
    var n = 0;
    for (var i = 0; i < l.markers.length; i++) if (S.done[mkey(l.id, i)]) n++;
    return n;
  }
  function doneCount() { return layers().reduce(function (n, l) { return n + layerDone(l); }, 0); }

  /* ---------------- 视图变换 ---------------- */
  function applyView() {
    var inner = $("ysInner");
    if (inner) inner.style.transform = "translate(" + S.tx + "px," + S.ty + "px) scale(" + S.s + ")";
    var factor = S.s / (S.fit || S.s);
    var vsize = Math.max(8, Math.min(22, 8 + 14 * Math.min(1, Math.max(0, (factor - 1) / 2.4))));
    var mk = $("ysMarkers");
    if (mk) mk.style.setProperty("--inv", ((vsize / 21) / S.s).toFixed(4));
  }
  function fitView() {
    var st = $("ysStage");
    if (!st || !S.map) return;
    var w = st.clientWidth || 620, h = st.clientHeight || 460;
    S.s = Math.min(w / S.iw, h / S.ih);
    S.fit = S.s;
    S.tx = (w - S.iw * S.s) / 2;
    S.ty = (h - S.ih * S.s) / 2;
    applyView();
  }
  function zoomAt(f, cx, cy) {
    var st = $("ysStage");
    if (!st) return;
    var w = st.clientWidth, h = st.clientHeight;
    if (cx == null) cx = w / 2;
    if (cy == null) cy = h / 2;
    var ns = Math.max(0.04, Math.min(2.4, S.s * f));
    if (ns === S.s) return;
    var k = ns / S.s;
    S.tx = cx - (cx - S.tx) * k;
    S.ty = cy - (cy - S.ty) * k;
    S.s = ns;
    applyView();
  }
  function locate(k) {
    var f = findMarker(k), st = $("ysStage");
    if (!f || !st) return;
    var lk = lkey(f.layer.id);
    if (!S.layers[lk]) { S.layers[lk] = true; saveState(); renderChips(); }
    var w = st.clientWidth, h = st.clientHeight;
    var ns = Math.max(S.s, Math.min(2.4, Math.max(S.fit * 3.2, 0.9)));
    S.s = ns;
    S.tx = w / 2 - (f.m[0] / 100) * S.iw * ns;
    S.ty = h / 2 - (f.m[1] / 100) * S.ih * ns;
    S.sel = k;
    applyView();
    renderMarkers();
    showDetail(k);
    closePanel();
  }

  /* ---------------- 分层切换 / 图层 chips ---------------- */
  function renderMaps() {
    var box = $("ysMaps");
    if (!box) return;
    var ms = maps();
    box.innerHTML = ms.map(function (m) {
      var n = m.layers.reduce(function (a, l) { return a + l.markers.length; }, 0);
      return '<button class="gm-chip' + (m.id === S.mid ? " on" : "") + '" data-ysmap="' + esc(m.id) + '" type="button">' +
        esc(m.name) + ' <span class="ys-sub">' + esc(m.sub) + "</span> · " + n + "</button>";
    }).join("");
  }
  function renderChips() {
    var box = $("ysLayers");
    if (!box) return;
    box.innerHTML = layers().map(function (l) {
      var k = lkey(l.id);
      return '<button class="gm-chip' + (S.layers[k] ? " on" : "") + '" data-yslayer="' + esc(l.id) + '" style="--c:' + esc(l.color) + '" type="button">' +
        '<i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i>" + esc(l.name) + " " + l.markers.length + "</button>";
    }).join("");
  }

  /* ---------------- 点位渲染 ---------------- */
  function visibleMarkers() {
    var q = S.q.trim().toLowerCase(), out = [];
    layers().forEach(function (l) {
      if (!S.layers[lkey(l.id)]) return;
      for (var i = 0; i < l.markers.length; i++) {
        var m = l.markers[i];
        if (q && (l.name + " " + m[2] + " " + (m[3] || "")).toLowerCase().indexOf(q) < 0) continue;
        out.push({ l: l, i: i, m: m, k: mkey(l.id, i) });
      }
    });
    return out;
  }
  function renderMarkers() {
    var box = $("ysMarkers");
    if (!box) return;
    var arr = visibleMarkers(), html = "";
    arr.forEach(function (x) {
      html += '<button class="gmk gtxt' + (S.done[x.k] ? " done" : "") + (S.sel === x.k ? " sel" : "") + '" data-ysm="' + esc(x.k) + '" ' +
        'style="left:' + x.m[0] + "%;top:" + x.m[1] + "%;--c:" + esc(x.l.color) + '" title="' + esc(x.l.name + " · " + (x.m[2] || ("#" + (x.i + 1)))) + '" type="button">' +
        "<b>" + esc(x.l.glyph) + "</b></button>";
    });
    box.innerHTML = html;
    var stat = $("ysStat");
    if (stat) stat.textContent = arr.length + " / " + totalCount() + " · " + T("已收集") + " " + doneCount();
    if (S.sel && !arr.some(function (x) { return x.k === S.sel; })) { S.sel = null; showDetail(null); }
  }

  /* ---------------- 详情卡 ---------------- */
  function showDetail(k) {
    var box = $("ysDetail");
    if (!box) return;
    if (!k) {
      box.innerHTML = '<span style="color:var(--txt-3);font-size:11px">' +
        esc(T("点击地图点位查看详情；上方切换分层与图层，右上角查看进度与图鉴。")) + "</span>";
      return;
    }
    var f = findMarker(k);
    if (!f) { box.innerHTML = ""; return; }
    var l = f.layer, m = f.m, isDone = !!S.done[k];
    var title = m[2] || (l.name + " #" + (f.i + 1));
    var desc = m[3] || "";
    box.innerHTML = '<div><b class="gt">' + esc(title) + '</b><span class="gcat" style="--c:' + esc(l.color) + '">' +
      '<i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i> " + esc(l.name) + " " + (f.i + 1) + "/" + l.markers.length + "</span></div>" +
      (desc ? '<div class="gdesc">' + esc(desc) + "</div>" : "") +
      (l.note ? '<div class="gnote">' + esc(l.note) + "</div>" : "") +
      '<div class="gm-acts">' +
      '<button class="' + (isDone ? "ok" : "pri") + '" data-ysact="toggle" type="button">' + esc(T(isDone ? "取消已收集" : "标记为已收集")) + "</button>" +
      '<button data-ysact="prev" type="button">' + esc(T("上一处")) + "</button>" +
      '<button data-ysact="next" type="button">' + esc(T("下一处")) + "</button>" +
      '<button data-ysact="close" type="button">' + esc(T("关闭")) + "</button></div>";
  }
  function stepMarker(dir) {
    var arr = visibleMarkers();
    if (!arr.length) return;
    var idx = -1;
    for (var i = 0; i < arr.length; i++) if (arr[i].k === S.sel) idx = i;
    idx = idx < 0 ? 0 : (idx + dir + arr.length) % arr.length;
    locate(arr[idx].k);
  }
  function toggleDone(k) {
    if (!k) return;
    if (S.done[k]) delete S.done[k]; else S.done[k] = 1;
    saveState();
    renderMarkers();
    showDetail(k);
    if (S.panel === "progress" || S.panel === "atlas") renderPanel();
  }

  /* ---------------- 进度 / 图鉴面板 ---------------- */
  function openPanel(mode) {
    S.panel = mode;
    var p = $("ysPanel");
    if (p) p.classList.add("show");
    renderPanel();
  }
  function closePanel() {
    S.panel = "";
    var p = $("ysPanel");
    if (p) p.classList.remove("show");
  }
  function renderPanel() {
    var title = $("ysPanelTitle"), body = $("ysPanelBody");
    if (!title || !body || !S.map) return;
    if (S.panel === "progress") {
      title.textContent = T("收集进度与达成率") + " · " + S.map.name;
      var tot = totalCount(), dn = doneCount(), pct = tot ? Math.round(dn / tot * 100) : 0;
      var h = '<div class="gm-ringbox"><div class="gm-ring" style="--p:' + pct + '%"><span>' + pct + '%</span></div>' +
        '<div class="gm-ringtxt"><b>' + T("已收集") + " " + dn + " / " + tot + "</b>" +
        esc(T("进度仅保存在本机，按当前分层与应用内点位统计，不等于游戏内完成度。")) + "</div></div>";
      h += layers().map(function (l) {
        var d = layerDone(l), n = l.markers.length, pc = n ? Math.round(d / n * 100) : 0;
        return '<div class="gm-progrow"><div class="top"><span><i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i> " + esc(l.name) + '</span><span>' + d + " / " + n + " · " + pc + "%</span></div>" +
          '<div class="gm-bar2"><i style="width:' + pc + "%;--c:" + esc(l.color) + '"></i></div></div>';
      }).join("");
      h += '<div class="gm-pnote">' + esc(T("点位与底图来自米游社观测枢官方互动地图（公开数据），仅作个人游玩辅助；版本更新后点位可能变化，请以游戏内为准。")) + "</div>";
      h += '<button class="gm-btn danger" data-ysact2="reset" type="button">' + esc(T("清空本机地图进度")) + " · " + esc(S.map.name) + "</button>";
      body.innerHTML = h;
      return;
    }
    if (S.panel === "atlas") {
      title.textContent = T("图鉴 · 点位查漏") + " · " + S.map.name;
      var h2 = '<div class="gm-afilter"><select id="ysAtlasLayer"><option value="all">' + esc(T("全部图层")) + "</option>" +
        layers().map(function (l) { return '<option value="' + esc(l.id) + '"' + (S.atlasLayer === l.id ? " selected" : "") + ">" + esc(l.name) + " (" + l.markers.length + ")</option>"; }).join("") +
        '</select><label><input type="checkbox" id="ysAtlasOnly"' + (S.atlasOnly ? " checked" : "") + ">" + esc(T("只看未收集")) + "</label></div>";
      var rows = [];
      layers().forEach(function (l) {
        if (S.atlasLayer !== "all" && S.atlasLayer !== l.id) return;
        for (var i = 0; i < l.markers.length; i++) {
          var m = l.markers[i], k = mkey(l.id, i), d = !!S.done[k];
          if (S.atlasOnly && d) continue;
          rows.push('<button class="gm-arow' + (d ? " done" : "") + '" data-ysatlas="' + esc(k) + '" style="--c:' + esc(l.color) + '" type="button">' +
            '<i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i><span class=\"txt\"><b>" + esc(m[2] || (l.name + " #" + (i + 1))) + "</b><small>" +
            esc(m[3] || l.name) + '</small></span><span class="chk">' + (d ? "✓" : "") + "</span></button>");
        }
      });
      h2 += rows.length ? rows.join("") : '<div class="gm-empty">' + esc(T("没有符合条件的点位")) + "</div>";
      body.innerHTML = h2;
      return;
    }
  }

  /* ---------------- 打开 / 分层切换 ---------------- */
  function hideOthers() {
    ["settings", "cloudPanel", "drawer", "sheet", "ratePanel", "wikiView", "libSheet"].forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("open");
    });
    if (window.Delta && window.Delta.close) try { window.Delta.close(); } catch (e) { /* 忽略 */ }
    if (window.GtaMap && window.GtaMap.close) try { window.GtaMap.close(); } catch (e) { /* 忽略 */ }
    if (window.GtaLegacyMap && window.GtaLegacyMap.close) try { window.GtaLegacyMap.close(); } catch (e) { /* 忽略 */ }
    if (window.StarRailMap && window.StarRailMap.close) try { window.StarRailMap.close(); } catch (e) { /* 忽略 */ }
  }
  function clearTemp() {
    closePanel();
    S.sel = null; S.q = ""; S.atlasLayer = "all"; S.atlasOnly = false;
    var qi = $("ysSearch");
    if (qi) qi.value = "";
  }
  function setMap(mid, keepQuery) {
    var m = findMap(mid);
    if (!m) return;
    if (S.mid && S.mid !== m.id) { /* 切换分层：进度按分层分别保存 */ }
    S.mid = m.id; S.map = m;
    loadState();
    if (!keepQuery) clearTemp();
    S.iw = 1024;
    S.ih = Math.round(1024 * (m.h || 1) / (m.w || 1));
    var inner = $("ysInner");
    if (inner) { inner.style.width = S.iw + "px"; inner.style.height = S.ih + "px"; }
    var img = $("ysImg");
    if (img) img.src = m.img;
    var sub = $("ysSub");
    if (sub) sub.textContent = [m.name, m.sub, "官方分层地图"].join(" · ");
    layers().forEach(function (l) { ensureLayer(l.id); });
    renderMaps(); renderChips(); renderMarkers(); showDetail(null);
    requestAnimationFrame(fitView);
  }
  function open(startMap) {
    var v = $("genshinMapView");
    if (!v) return;
    hideOthers();
    if (!S.inited) init();
    var ms = maps();
    if (!ms.length) return;
    v.classList.add("open");
    var t1 = $("ysTitle"); if (t1) t1.textContent = "原神 · 分层地图";
    var mid = startMap && findMap(startMap) ? startMap : (S.mid || ms[0].id);
    setMap(mid, true);
  }
  function close() {
    var v = $("genshinMapView");
    if (v) v.classList.remove("open");
    closePanel();
    S.sel = null;
  }
  function isOpen() {
    var v = $("genshinMapView");
    return !!(v && v.classList.contains("open"));
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    if (S.inited) return;
    S.inited = true;
    if (!maps().length) return;

    var back = $("ysBack");
    if (back) back.addEventListener("click", close);

    var mapsBox = $("ysMaps");
    if (mapsBox) mapsBox.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ysmap]");
      if (!b) return;
      setMap(b.getAttribute("data-ysmap"));
    });

    var chips = $("ysLayers");
    if (chips) chips.addEventListener("click", function (e) {
      var b = e.target.closest("[data-yslayer]");
      if (!b) return;
      var k = lkey(b.getAttribute("data-yslayer"));
      S.layers[k] = !S.layers[k];
      saveState();
      renderChips(); renderMarkers();
    });

    var search = $("ysSearch");
    if (search) search.addEventListener("input", function () {
      S.q = search.value; S.sel = null;
      renderMarkers(); showDetail(null);
    });

    var zin = $("ysZoomIn");
    if (zin) zin.addEventListener("click", function () { zoomAt(1.3); });
    var zout = $("ysZoomOut");
    if (zout) zout.addEventListener("click", function () { zoomAt(1 / 1.3); });
    var rst = $("ysReset");
    if (rst) rst.addEventListener("click", function () { fitView(); S.sel = null; renderMarkers(); showDetail(null); });

    var pbtn = $("ysProgressBtn");
    if (pbtn) pbtn.addEventListener("click", function () { S.panel === "progress" ? closePanel() : openPanel("progress"); });
    var abtn = $("ysAtlasBtn");
    if (abtn) abtn.addEventListener("click", function () { S.panel === "atlas" ? closePanel() : openPanel("atlas"); });
    var pclose = $("ysPanelClose");
    if (pclose) pclose.addEventListener("click", closePanel);

    var panel = $("ysPanel");
    if (panel) {
      panel.addEventListener("click", function (e) {
        var c = e.target.closest('[data-ysact2="reset"]');
        if (c) {
          if (window.confirm(T("确认清空本机保存的当前分层进度？"))) {
            var pfx = S.map.id + ":";
            Object.keys(S.done).forEach(function (k) { if (k.indexOf(pfx) === 0) delete S.done[k]; });
            saveState(); renderMarkers(); showDetail(S.sel); renderPanel();
          }
          return;
        }
        var row = e.target.closest("[data-ysatlas]");
        if (row) locate(row.getAttribute("data-ysatlas"));
      });
      panel.addEventListener("change", function (e) {
        if (e.target && e.target.id === "ysAtlasLayer") { S.atlasLayer = e.target.value; renderPanel(); }
        if (e.target && e.target.id === "ysAtlasOnly") { S.atlasOnly = e.target.checked; renderPanel(); }
      });
    }

    var markers = $("ysMarkers");
    if (markers) markers.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ysm]");
      if (!b) return;
      e.stopPropagation();
      locate(b.getAttribute("data-ysm"));
    });

    var detail = $("ysDetail");
    if (detail) detail.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ysact]");
      if (!b) return;
      var act = b.getAttribute("data-ysact");
      if (act === "toggle") toggleDone(S.sel);
      else if (act === "prev") stepMarker(-1);
      else if (act === "next") stepMarker(1);
      else if (act === "close") { S.sel = null; renderMarkers(); showDetail(null); }
    });

    /* 拖拽 / 滚轮 / 双指缩放 */
    var stage = $("ysStage");
    if (stage) {
      var ptrs = {}, lastX = 0, lastY = 0, pinchDist = 0;
      stage.addEventListener("pointerdown", function (e) {
        if (e.target.closest(".gmk")) return;
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
        lastX = e.clientX; lastY = e.clientY;
        var ids = Object.keys(ptrs);
        if (ids.length === 2) {
          var a = ptrs[ids[0]], b = ptrs[ids[1]];
          pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
        }
      });
      stage.addEventListener("pointermove", function (e) {
        if (!ptrs[e.pointerId]) return;
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(ptrs);
        if (ids.length === 2) {
          var a = ptrs[ids[0]], b = ptrs[ids[1]];
          var dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinchDist > 0) {
            var rect = stage.getBoundingClientRect();
            zoomAt(dist / pinchDist, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
          }
          pinchDist = dist;
          return;
        }
        if (ids.length === 1) {
          S.tx += e.clientX - lastX;
          S.ty += e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          applyView();
        }
      });
      function endPtr(e) {
        delete ptrs[e.pointerId];
        pinchDist = 0;
        var ids = Object.keys(ptrs);
        if (ids.length === 1) { lastX = ptrs[ids[0]].x; lastY = ptrs[ids[0]].y; }
      }
      stage.addEventListener("pointerup", endPtr);
      stage.addEventListener("pointercancel", endPtr);
      stage.addEventListener("wheel", function (e) {
        e.preventDefault();
        var rect = stage.getBoundingClientRect();
        zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - rect.left, e.clientY - rect.top);
      }, { passive: false });
    }

    /* 深链：?ysmap=1[&ysmid=<分层id>][&yspanel=progress|atlas] */
    try {
      var qs = new URLSearchParams(location.search);
      if (qs.get("ysmap") === "1") {
        setTimeout(function () {
          open(qs.get("ysmid"));
          var gp = qs.get("yspanel");
          if (gp === "progress" || gp === "atlas") openPanel(gp);
        }, 80);
      }
    } catch (e) { /* 忽略 */ }
  }

  window.GenshinMap = {
    open: open, close: close, isOpen: isOpen, locate: locate,
    progress: function () { return { done: doneCount(), total: totalCount() }; }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
