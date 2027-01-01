/* 历代 PC 版 GTA 本地交互地图（GTA、GTA2、GTA III、罪恶都市、圣安地列斯、GTA IV）
 * 数据：data/gta-legacy-maps.js（window.GTA_LEGACY_MAPS）与 data/gta-legacy/*.webp
 * 交互对齐 GTA V 本地地图：子图切换、图层开关、点位详情、达成率面板、图鉴查漏、搜索、本地进度。
 * 仅收录单机剧情内容；GTA V 使用既有 gta-map.js。
 */
(function () {
  "use strict";

  var S = { inited: false, gid: "", mid: "", group: null, map: null, s: 1, fit: 1, tx: 0, ty: 0, iw: 1024, ih: 1024,
    layers: {}, done: {}, sel: null, q: "", panel: "", atlasOnly: false, atlasLayer: "all" };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function esc(t) {
    return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function groups() { return (window.GTA_LEGACY_MAPS && window.GTA_LEGACY_MAPS.groups) || []; }
  function findGroup(id) {
    var gs = groups();
    for (var i = 0; i < gs.length; i++) if (gs[i].id === id) return gs[i];
    return null;
  }
  function findMap(mid) {
    if (!S.group) return null;
    var ms = S.group.maps || [];
    for (var i = 0; i < ms.length; i++) if (ms[i].id === mid) return ms[i];
    return null;
  }
  function layers() { return (S.map && S.map.layers) || []; }
  function lkey(lid) { return S.map.id + ":" + lid; }
  function mkey(lid, i) { return S.map.id + ":" + lid + ":" + i; }
  function key(lid) { return "gta.legacy.map.v1." + S.gid; }

  function loadState() {
    S.layers = {}; S.done = {};
    try {
      var raw = JSON.parse(localStorage.getItem(key()) || "{}");
      if (raw && raw.done && typeof raw.done === "object") S.done = raw.done;
      if (raw && raw.layers && typeof raw.layers === "object") S.layers = raw.layers;
    } catch (e) { /* 忽略 */ }
  }
  function saveState() {
    try { localStorage.setItem(key(), JSON.stringify({ done: S.done, layers: S.layers })); } catch (e) { /* 忽略 */ }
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
    var inner = $("glInner");
    if (inner) inner.style.transform = "translate(" + S.tx + "px," + S.ty + "px) scale(" + S.s + ")";
    var factor = S.s / (S.fit || S.s);
    var vsize = Math.max(8, Math.min(22, 8 + 14 * Math.min(1, Math.max(0, (factor - 1) / 2.4))));
    var mk = $("glMarkers");
    if (mk) mk.style.setProperty("--inv", ((vsize / 21) / S.s).toFixed(4));
  }
  function fitView() {
    var st = $("glStage");
    if (!st || !S.map) return;
    var w = st.clientWidth || 620, h = st.clientHeight || 460;
    S.s = Math.min(w / S.iw, h / S.ih);
    S.fit = S.s;
    S.tx = (w - S.iw * S.s) / 2;
    S.ty = (h - S.ih * S.s) / 2;
    applyView();
  }
  function zoomAt(f, cx, cy) {
    var st = $("glStage");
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
    var f = findMarker(k), st = $("glStage");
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

  /* ---------------- 地图切换 / 图层 chips ---------------- */
  function renderMaps() {
    var box = $("glMaps");
    if (!box) return;
    var ms = (S.group && S.group.maps) || [];
    box.innerHTML = ms.map(function (m) {
      return '<button class="gm-chip' + (m.id === S.mid ? " on" : "") + '" data-glmap="' + esc(m.id) + '" type="button">' +
        esc(m.name) + " · " + m.layers.reduce(function (n, l) { return n + l.markers.length; }, 0) + "</button>";
    }).join("");
    box.style.display = ms.length > 1 ? "" : "none";
  }
  function renderChips() {
    var box = $("glLayers");
    if (!box) return;
    box.innerHTML = layers().map(function (l) {
      var k = lkey(l.id);
      return '<button class="gm-chip' + (S.layers[k] ? " on" : "") + '" data-gllayer="' + esc(l.id) + '" style="--c:' + esc(l.color) + '" type="button">' +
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
        if (q && (l.name + " " + l.en + " " + m[2] + " " + m[3]).toLowerCase().indexOf(q) < 0) continue;
        out.push({ l: l, i: i, m: m, k: mkey(l.id, i) });
      }
    });
    return out;
  }
  function renderMarkers() {
    var box = $("glMarkers");
    if (!box) return;
    var arr = visibleMarkers(), html = "";
    arr.forEach(function (x) {
      html += '<button class="gmk gtxt' + (S.done[x.k] ? " done" : "") + (S.sel === x.k ? " sel" : "") + '" data-glm="' + esc(x.k) + '" ' +
        'style="left:' + x.m[0] + "%;top:" + x.m[1] + "%;--c:" + esc(x.l.color) + '" title="' + esc(x.l.name + " · " + (x.m[2] || ("#" + (x.i + 1)))) + '" type="button">' +
        "<b>" + esc(x.l.glyph) + "</b></button>";
    });
    box.innerHTML = html;
    var stat = $("glStat");
    if (stat) stat.textContent = arr.length + " / " + totalCount() + " · " + T("已收集") + " " + doneCount();
    if (S.sel && !arr.some(function (x) { return x.k === S.sel; })) { S.sel = null; showDetail(null); }
  }

  /* ---------------- 详情卡 ---------------- */
  function descFirst(desc) { return String(desc || "").split("；")[0] || ""; }
  function showDetail(k) {
    var box = $("glDetail");
    if (!box) return;
    if (!k) {
      box.innerHTML = '<span style="color:var(--txt-3);font-size:11px">' +
        esc(T("点击地图点位查看详情；用上方图层筛选分类，右上角查看进度与图鉴。")) + "</span>";
      return;
    }
    var f = findMarker(k);
    if (!f) { box.innerHTML = ""; return; }
    var l = f.layer, m = f.m, isDone = !!S.done[k];
    var title = m[2] || (l.name + " #" + (f.i + 1));
    var desc = m[3] || "";
    box.innerHTML = '<div><b class="gt">' + esc(title) + '</b><span class="gcat" style="--c:' + esc(l.color) + '">' +
      '<i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i> " + esc(l.name) + " " + (f.i + 1) + "/" + l.markers.length + "</span>" +
      "</div>" +
      (desc ? '<div class="gdesc">' + esc(desc) + "</div>" : "") +
      (l.note ? '<div class="gnote">' + esc(l.note) + "</div>" : "") +
      '<div class="gm-acts">' +
      '<button class="' + (isDone ? "ok" : "pri") + '" data-gact="toggle" type="button">' + esc(T(isDone ? "取消已收集" : "标记为已收集")) + "</button>" +
      '<button data-gact="prev" type="button">' + esc(T("上一处")) + "</button>" +
      '<button data-gact="next" type="button">' + esc(T("下一处")) + "</button>" +
      '<button data-gact="close" type="button">' + esc(T("关闭")) + "</button></div>";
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
    var p = $("glPanel");
    if (p) p.classList.add("show");
    renderPanel();
  }
  function closePanel() {
    S.panel = "";
    var p = $("glPanel");
    if (p) p.classList.remove("show");
  }
  function renderPanel() {
    var title = $("glPanelTitle"), body = $("glPanelBody");
    if (!title || !body || !S.map) return;
    if (S.panel === "progress") {
      title.textContent = T("收集进度与达成率") + " · " + S.map.name;
      var tot = totalCount(), dn = doneCount(), pct = tot ? Math.round(dn / tot * 100) : 0;
      var h = '<div class="gm-ringbox"><div class="gm-ring" style="--p:' + pct + '%"><span>' + pct + '%</span></div>' +
        '<div class="gm-ringtxt"><b>' + T("已收集") + " " + dn + " / " + tot + "</b>" +
        esc(T("进度仅保存在本机，按当前子图与应用内点位统计，不等于游戏内 100% 完成度。")) + "</div></div>";
      h += layers().map(function (l) {
        var d = layerDone(l), n = l.markers.length, pc = n ? Math.round(d / n * 100) : 0;
        return '<div class="gm-progrow"><div class="top"><span><i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i> " + esc(l.name) + '</span><span>' + d + " / " + n + " · " + pc + "%</span></div>" +
          '<div class="gm-bar2"><i style="width:' + pc + "%;--c:" + esc(l.color) + '"></i></div></div>';
      }).join("");
      h += '<div class="gm-pnote">' + esc(T("点位来自 gta.wiki 各代 GTA 地图资料（社区整理），仅供个人游玩参考；不同版本点位与完成度口径可能不同，以游戏内与官方信息为准。")) + "</div>";
      h += '<button class="gm-btn danger" data-glact2="reset" type="button">' + esc(T("清空本机地图进度")) + " · " + esc(S.map.name) + "</button>";
      body.innerHTML = h;
      return;
    }
    if (S.panel === "atlas") {
      title.textContent = T("图鉴 · 点位查漏") + " · " + S.map.name;
      var h2 = '<div class="gm-afilter"><select id="glAtlasLayer"><option value="all">' + esc(T("全部图层")) + "</option>" +
        layers().map(function (l) { return '<option value="' + esc(l.id) + '"' + (S.atlasLayer === l.id ? " selected" : "") + ">" + esc(l.name) + " (" + l.markers.length + ")</option>"; }).join("") +
        '</select><label><input type="checkbox" id="glAtlasOnly"' + (S.atlasOnly ? " checked" : "") + ">" + esc(T("只看未收集")) + "</label></div>";
      var rows = [];
      layers().forEach(function (l) {
        if (S.atlasLayer !== "all" && S.atlasLayer !== l.id) return;
        for (var i = 0; i < l.markers.length; i++) {
          var m = l.markers[i], k = mkey(l.id, i), d = !!S.done[k];
          if (S.atlasOnly && d) continue;
          rows.push('<button class="gm-arow' + (d ? " done" : "") + '" data-glatlas="' + esc(k) + '" style="--c:' + esc(l.color) + '" type="button">' +
            '<i class="gl-gi" style="--c:' + esc(l.color) + '">' + esc(l.glyph) + "</i><span class=\"txt\"><b>" + esc(m[2] || (l.name + " #" + (i + 1))) + "</b><small>" +
            esc(descFirst(m[3]) || l.name) + '</small></span><span class="chk">' + (d ? "✓" : "") + "</span></button>");
        }
      });
      h2 += rows.length ? rows.join("") : '<div class="gm-empty">' + esc(T("没有符合条件的点位")) + "</div>";
      body.innerHTML = h2;
      return;
    }
  }

  /* ---------------- 打开 / 切换子图 ---------------- */
  function hideOthers() {
    ["settings", "cloudPanel", "drawer", "sheet", "ratePanel", "wikiView", "libSheet"].forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("open");
    });
    if (window.Delta && window.Delta.close) try { window.Delta.close(); } catch (e) { /* 忽略 */ }
    if (window.GtaMap && window.GtaMap.close) try { window.GtaMap.close(); } catch (e) { /* 忽略 */ }
    if (window.GenshinMap && window.GenshinMap.close) try { window.GenshinMap.close(); } catch (e) { /* 忽略 */ }
    if (window.StarRailMap && window.StarRailMap.close) try { window.StarRailMap.close(); } catch (e) { /* 忽略 */ }
  }
  function clearTemp() {
    closePanel();
    S.sel = null; S.q = ""; S.atlasLayer = "all"; S.atlasOnly = false;
    var qi = $("glSearch");
    if (qi) qi.value = "";
  }
  function setMap(mid, keepQuery) {
    var m = findMap(mid);
    if (!m) return;
    S.mid = m.id; S.map = m;
    if (!keepQuery) clearTemp();
    S.iw = 1024;
    S.ih = Math.round(1024 * (m.h || 1) / (m.w || 1));
    var inner = $("glInner");
    if (inner) { inner.style.width = S.iw + "px"; inner.style.height = S.ih + "px"; }
    var img = $("glImg");
    if (img) img.src = m.img;
    var sub = $("glSub");
    if (sub) sub.textContent = [S.group.name, m.name, "单机剧情点位"].join(" · ");
    layers().forEach(function (l) { ensureLayer(l.id); });
    renderMaps(); renderChips(); renderMarkers(); showDetail(null);
    requestAnimationFrame(fitView);
  }
  function open(gid) {
    var v = $("gtaLegacyView");
    var g = findGroup(gid) || groups()[0];
    if (!v || !g) return;
    hideOthers();
    if (!S.inited) init();
    if (S.gid !== g.id) {
      S.gid = g.id; S.group = g; S.mid = "";
      loadState();
      var lst = sessionStorage.getItem("gta.legacy.map.last." + g.id);
      if (lst && findMap(lst)) S.mid = lst;
    }
    if (!S.mid) S.mid = g.maps[0].id;
    S.group = g;
    v.classList.add("open");
    var t1 = $("glTitle"); if (t1) t1.textContent = g.name + " · 本地地图";
    setMap(S.mid, true);
  }
  function close() {
    var v = $("gtaLegacyView");
    if (v) v.classList.remove("open");
    closePanel();
    S.sel = null;
    if (S.gid && S.mid) try { sessionStorage.setItem("gta.legacy.map.last." + S.gid, S.mid); } catch (e) { /* 忽略 */ }
  }
  function isOpen() {
    var v = $("gtaLegacyView");
    return !!(v && v.classList.contains("open"));
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    if (S.inited) return;
    S.inited = true;
    if (!groups().length) return;
    loadState();

    var back = $("glBack");
    if (back) back.addEventListener("click", close);

    var maps = $("glMaps");
    if (maps) maps.addEventListener("click", function (e) {
      var b = e.target.closest("[data-glmap]");
      if (!b) return;
      setMap(b.getAttribute("data-glmap"));
    });

    var chips = $("glLayers");
    if (chips) chips.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gllayer]");
      if (!b) return;
      var k = lkey(b.getAttribute("data-gllayer"));
      S.layers[k] = !S.layers[k];
      saveState();
      renderChips(); renderMarkers();
    });

    var search = $("glSearch");
    if (search) search.addEventListener("input", function () {
      S.q = search.value; S.sel = null;
      renderMarkers(); showDetail(null);
    });

    var zin = $("glZoomIn");
    if (zin) zin.addEventListener("click", function () { zoomAt(1.3); });
    var zout = $("glZoomOut");
    if (zout) zout.addEventListener("click", function () { zoomAt(1 / 1.3); });
    var rst = $("glReset");
    if (rst) rst.addEventListener("click", function () { fitView(); S.sel = null; renderMarkers(); showDetail(null); });

    var pbtn = $("glProgressBtn");
    if (pbtn) pbtn.addEventListener("click", function () { S.panel === "progress" ? closePanel() : openPanel("progress"); });
    var abtn = $("glAtlasBtn");
    if (abtn) abtn.addEventListener("click", function () { S.panel === "atlas" ? closePanel() : openPanel("atlas"); });
    var pclose = $("glPanelClose");
    if (pclose) pclose.addEventListener("click", closePanel);

    var panel = $("glPanel");
    if (panel) {
      panel.addEventListener("click", function (e) {
        var c = e.target.closest('[data-glact2="reset"]');
        if (c) {
          if (window.confirm(T("确认清空本机保存的当前子图进度？"))) {
            var pfx = S.map.id + ":";
            Object.keys(S.done).forEach(function (k) { if (k.indexOf(pfx) === 0) delete S.done[k]; });
            saveState(); renderMarkers(); showDetail(S.sel); renderPanel();
          }
          return;
        }
        var row = e.target.closest("[data-glatlas]");
        if (row) locate(row.getAttribute("data-glatlas"));
      });
      panel.addEventListener("change", function (e) {
        if (e.target && e.target.id === "glAtlasLayer") { S.atlasLayer = e.target.value; renderPanel(); }
        if (e.target && e.target.id === "glAtlasOnly") { S.atlasOnly = e.target.checked; renderPanel(); }
      });
    }

    var markers = $("glMarkers");
    if (markers) markers.addEventListener("click", function (e) {
      var b = e.target.closest("[data-glm]");
      if (!b) return;
      e.stopPropagation();
      locate(b.getAttribute("data-glm"));
    });

    var detail = $("glDetail");
    if (detail) detail.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gact]");
      if (!b) return;
      var act = b.getAttribute("data-gact");
      if (act === "toggle") toggleDone(S.sel);
      else if (act === "prev") stepMarker(-1);
      else if (act === "next") stepMarker(1);
      else if (act === "close") { S.sel = null; renderMarkers(); showDetail(null); }
    });

    /* 拖拽 / 滚轮 / 双指缩放 */
    var stage = $("glStage");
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

    /* 深链：?gtamap=<gta1|gta2|gta3|gtavc|gtasa|gta4>[&glpanel=progress|atlas][&glmap=<子图id>] */
    try {
      var qs = new URLSearchParams(location.search);
      var gm = qs.get("gtamap");
      if (gm && gm !== "1" && findGroup(gm)) {
        setTimeout(function () {
          open(gm);
          var sm = qs.get("glmap");
          if (sm && findMap(sm)) setMap(sm);
          var gp = qs.get("glpanel");
          if (gp === "progress" || gp === "atlas") openPanel(gp);
        }, 80);
      }
    } catch (e) { /* 忽略 */ }
  }

  window.GtaLegacyMap = {
    open: open, close: close, isOpen: isOpen, locate: locate,
    progress: function () { return { done: doneCount(), total: totalCount() }; }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
