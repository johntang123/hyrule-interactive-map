/* 侠盗猎车手V（单机版）本地交互地图
 * 功能对齐塞尔达地图：本地底图缩放平移、图层开关、点位详情、达成率面板、图鉴查漏、搜索、本地进度。
 * 数据：data/gta5-map.js（window.GTA5MAP）与 data/gta5map/map.jpg（6144px）。
 * 仅收录单机剧情模式内容，不含 GTA Online。
 */
(function () {
  "use strict";

  var KEY = "gta5.map.v1";
  var BASE = 4096;
  var S = { open: false, s: 1, tx: 0, ty: 0, layers: {}, done: {}, sel: null, q: "", panel: "", atlasOnly: false, atlasLayer: "all", inited: false };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function esc(t) {
    return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function D() { return window.GTA5MAP || { layers: [] }; }
  function layers() { return D().layers || []; }

  function markerKey(lid, i) { return lid + ":" + i; }
  function parseKey(k) { var p = String(k).split(":"); return { lid: p[0], i: Number(p[1]) }; }
  function findMarker(k) {
    var p = parseKey(k), arr = layers();
    for (var a = 0; a < arr.length; a++) {
      if (arr[a].id === p.lid) return { layer: arr[a], i: p.i, m: arr[a].markers[p.i] };
    }
    return null;
  }
  function totalCount() {
    return layers().reduce(function (n, l) { return n + l.markers.length; }, 0);
  }
  function doneCount() {
    var n = 0, k;
    for (k in S.done) if (S.done[k]) n++;
    return n;
  }
  function layerDone(lid) {
    var arr = layers(), l = null;
    for (var a = 0; a < arr.length; a++) if (arr[a].id === lid) l = arr[a];
    if (!l) return 0;
    var n = 0;
    for (var i = 0; i < l.markers.length; i++) if (S.done[markerKey(lid, i)]) n++;
    return n;
  }

  function loadState() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "{}");
      S.done = raw && typeof raw === "object" && raw.done ? raw.done : {};
      if (raw && raw.layers && typeof raw.layers === "object") S.layers = raw.layers;
    } catch (e) { S.done = {}; }
    layers().forEach(function (l) {
      if (typeof S.layers[l.id] !== "boolean") S.layers[l.id] = true;
    });
  }
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify({ done: S.done, layers: S.layers })); } catch (e) { /* 忽略 */ }
  }

  /* ---------------- 视图变换 ---------------- */
  function applyView() {
    var inner = $("gtaInner");
    if (inner) inner.style.transform = "translate(" + S.tx + "px," + S.ty + "px) scale(" + S.s + ")";
    /* 图标随缩放由 8px 平滑增至 22px，避免全景拥挤与放大后看不清 */
    var factor = S.s / (S.fit || S.s);
    var vsize = Math.max(8, Math.min(22, 8 + 14 * Math.min(1, Math.max(0, (factor - 1) / 2.4))));
    var mk = $("gtaMarkers");
    if (mk) mk.style.setProperty("--inv", ((vsize / 21) / S.s).toFixed(4));
    syncPlaces();
  }
  function fitView() {
    var st = $("gtaStage");
    if (!st) return;
    var w = st.clientWidth || 620, h = st.clientHeight || 460;
    S.s = Math.min(w, h) / BASE;
    S.fit = S.s;
    S.tx = (w - BASE * S.s) / 2;
    S.ty = (h - BASE * S.s) / 2;
    applyView();
  }
  function zoomAt(f, cx, cy) {
    var st = $("gtaStage");
    if (!st) return;
    var w = st.clientWidth, h = st.clientHeight;
    if (cx == null) cx = w / 2;
    if (cy == null) cy = h / 2;
    var ns = Math.max(0.10, Math.min(2.4, S.s * f));
    if (ns === S.s) return;
    var k = ns / S.s;
    S.tx = cx - (cx - S.tx) * k;
    S.ty = cy - (cy - S.ty) * k;
    S.s = ns;
    applyView();
  }
  function locate(k) {
    var f = findMarker(k), st = $("gtaStage");
    if (!f || !st) return;
    var lid = f.layer.id;
    if (!S.layers[lid]) { S.layers[lid] = true; saveState(); renderChips(); }
    var w = st.clientWidth, h = st.clientHeight;
    var fit = Math.min(w, h) / BASE;
    var ns = Math.max(S.s, Math.min(2.2, fit * 3.2));
    S.s = ns;
    S.tx = w / 2 - (f.m[0] / 100) * BASE * ns;
    S.ty = h / 2 - (f.m[1] / 100) * BASE * ns;
    S.sel = k;
    applyView();
    renderMarkers();
    showDetail(k);
    closePanel();
  }

  /* ---------------- 中文地名标注层 ---------------- */
  function renderPlaces() {
    var box = $("gtaLabels");
    if (!box) return;
    var arr = D().labels || [];
    box.innerHTML = arr.map(function (l) {
      return '<span class="t' + (l[3] || 2) + '" style="left:' + l[0] + '%;top:' + l[1] + '%">' + esc(l[2]) + "</span>";
    }).join("");
  }
  function syncPlaces() {
    var lab = $("gtaLabels");
    if (!lab) return;
    lab.style.fontSize = (10.5 / S.s).toFixed(2) + "px";
    var zf = S.s / (S.fit || S.s);
    if (zf >= 1.22) lab.classList.add("t1on"); else lab.classList.remove("t1on");
    if (zf >= 1.8) lab.classList.add("t2on"); else lab.classList.remove("t2on");
  }

  /* ---------------- 图层 chips ---------------- */
  function renderChips() {
    var box = $("gtaLayers");
    if (!box) return;
    box.innerHTML = layers().map(function (l) {
      return '<button class="gm-chip' + (S.layers[l.id] ? " on" : "") + '" data-lg="' + esc(l.id) + '" style="--c:' + esc(l.color) + '">' +
        '<i><img src="' + esc(l.icon) + '" alt=""></i>' + esc(l.name) + " " + l.markers.length + "</button>";
    }).join("");
  }

  /* ---------------- 点位渲染 ---------------- */
  function visibleMarkers() {
    var q = S.q.trim().toLowerCase(), out = [];
    layers().forEach(function (l) {
      if (!S.layers[l.id]) return;
      for (var i = 0; i < l.markers.length; i++) {
        var m = l.markers[i];
        if (q && (l.name + " " + l.en + " " + m[2] + " " + m[3]).toLowerCase().indexOf(q) < 0) continue;
        out.push({ l: l, i: i, m: m, k: markerKey(l.id, i) });
      }
    });
    return out;
  }
  function renderMarkers() {
    var box = $("gtaMarkers");
    if (!box) return;
    var arr = visibleMarkers(), html = "";
    arr.forEach(function (x) {
      html += '<button class="gmk' + (S.done[x.k] ? " done" : "") + (S.sel === x.k ? " sel" : "") + '" data-mk="' + esc(x.k) + '" ' +
        'style="left:' + x.m[0] + "%;top:" + x.m[1] + "%;--c:" + esc(x.l.color) + '" title="' + esc(x.l.name + " · " + x.m[2]) + '"><img src="' + esc(x.l.icon) + '" alt="" loading="lazy"></button>';
    });
    box.innerHTML = html;
    var stat = $("gtaStat");
    if (stat) stat.textContent = arr.length + " / " + totalCount() + " · " + T("已收集") + " " + doneCount();
    if (S.sel && !visibleMarkers().some(function (x) { return x.k === S.sel; })) { S.sel = null; showDetail(null); }
  }

  /* ---------------- 详情卡 ---------------- */
  function descFirst(desc) {
    return String(desc || "").split("；")[0] || "";
  }
  function showDetail(k) {
    var box = $("gtaDetail");
    if (!box) return;
    if (!k) {
      box.innerHTML = '<span style="color:var(--txt-3);font-size:11px">' + esc(T("点击地图点位查看详情；用上方图层筛选分类，右上角查看进度与图鉴。")) + "</span>";
      return;
    }
    var f = findMarker(k);
    if (!f || !f.m) { box.innerHTML = ""; return; }
    var l = f.layer, m = f.m, isDone = !!S.done[k];
    var title = m[2] || (l.name + " #" + (f.i + 1));
    var desc = m[3] || descFirst(m[3]);
    box.innerHTML = '<div><b class="gt">' + esc(title) + '</b><span class="gcat" style="--c:' + esc(l.color) + '"><img src="' + esc(l.icon) + '" alt=""> ' + esc(l.name) + " " + (f.i + 1) + "/" + l.markers.length + "</span>" +
      "</div>" +
      (desc ? '<div class="gdesc">' + esc(desc) + "</div>" : "") +
      '<div class="gnote">' + esc(l.note || "") + "</div>" +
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
    if (S.panel === "progress") renderPanel();
    if (S.panel === "atlas") renderPanel();
  }

  /* ---------------- 进度 / 图鉴面板 ---------------- */
  function openPanel(mode) {
    S.panel = mode;
    var p = $("gtaPanel");
    if (p) p.classList.add("show");
    renderPanel();
  }
  function closePanel() {
    S.panel = "";
    var p = $("gtaPanel");
    if (p) p.classList.remove("show");
  }
  function groupTitle(g) {
    return { collect: T("收集品"), challenge: T("挑战"), egg: T("探索彩蛋"), activity: T("活动"), facility: T("设施"), property: T("资产") }[g] || T("其他");
  }
  function renderPanel() {
    var title = $("gtaPanelTitle"), body = $("gtaPanelBody");
    if (!title || !body) return;
    if (S.panel === "progress") {
      title.textContent = T("收集进度与达成率");
      var tot = totalCount(), dn = doneCount(), pct = tot ? Math.round(dn / tot * 100) : 0;
      var h = '<div class="gm-ringbox"><div class="gm-ring" style="--p:' + pct + '%"><span>' + pct + '%</span></div>' +
        '<div class="gm-ringtxt"><b>' + T("已收集") + " " + dn + " / " + tot + "</b>" +
        esc(T("进度仅保存在本机，按应用内点位统计，不等于游戏内 100% 完成度。")) + "</div></div>";
      h += layers().map(function (l) {
        var d = layerDone(l.id), n = l.markers.length, pc = n ? Math.round(d / n * 100) : 0;
        return '<div class="gm-progrow"><div class="top"><span><img class="gm-taxi" src="' + esc(l.icon) + '" alt=""> ' + esc(l.name) + '</span><span>' + d + " / " + n + " · " + pc + '%</span></div><div class="gm-bar2"><i style="width:' + pc + "%;--c:" + esc(l.color) + '"></i></div></div>';
      }).join("");
      h += '<div class="gm-pnote">' + esc(T("说明：本页点位仅涵盖《侠盗猎车手V》单机剧情模式；「猴子马赛克」属于增强版新增收集品，原版无此项。飞碟与奇力耶德山谜团属于探索彩蛋，不计入游戏内 100% 完成度。")) + "</div>";
      h += '<button class="gm-btn danger" data-gact2="reset" type="button">' + esc(T("清空本机地图进度")) + "</button>";
      body.innerHTML = h;
      return;
    }
    if (S.panel === "atlas") {
      title.textContent = T("图鉴 · 点位查漏");
      var h2 = '<div class="gm-afilter"><select id="gtaAtlasLayer"><option value="all">' + esc(T("全部图层")) + "</option>" +
        layers().map(function (l) { return '<option value="' + esc(l.id) + '"' + (S.atlasLayer === l.id ? " selected" : "") + ">" + esc(l.name) + " (" + l.markers.length + ")</option>"; }).join("") +
        '</select><label><input type="checkbox" id="gtaAtlasOnly"' + (S.atlasOnly ? " checked" : "") + ">" + esc(T("只看未收集")) + "</label></div>";
      var rows = [];
      layers().forEach(function (l) {
        if (S.atlasLayer !== "all" && S.atlasLayer !== l.id) return;
        for (var i = 0; i < l.markers.length; i++) {
          var m = l.markers[i], k = markerKey(l.id, i), d = !!S.done[k];
          if (S.atlasOnly && d) continue;
          rows.push('<button class="gm-arow' + (d ? " done" : "") + '" data-atlas="' + esc(k) + '" style="--c:' + esc(l.color) + '">' +
            '<i><img src="' + esc(l.icon) + '" alt=""></i><span class="txt"><b>' + esc(l.name + " #" + (i + 1)) + "</b><small>" + esc(descFirst(m[3])) + "</small></span>" +
            '<span class="chk">' + (d ? "✓" : "") + "</span></button>");
        }
      });
      h2 += rows.length ? rows.join("") : '<div class="gm-empty">' + esc(T("没有符合条件的点位")) + "</div>";
      body.innerHTML = h2;
      return;
    }
  }

  /* ---------------- 开关 ---------------- */
  function hideOthers() {
    ["settings", "cloudPanel", "drawer", "sheet", "ratePanel", "wikiView", "libSheet"].forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("open");
    });
    if (window.Delta && window.Delta.close) try { window.Delta.close(); } catch (e) { /* 忽略 */ }
    if (window.GtaLegacyMap && window.GtaLegacyMap.close) try { window.GtaLegacyMap.close(); } catch (e) { /* 忽略 */ }
    if (window.GenshinMap && window.GenshinMap.close) try { window.GenshinMap.close(); } catch (e) { /* 忽略 */ }
    if (window.StarRailMap && window.StarRailMap.close) try { window.StarRailMap.close(); } catch (e) { /* 忽略 */ }
  }
  function open() {
    var v = $("gtaMapView");
    if (!v) return;
    hideOthers();
    if (!S.inited) init();
    S.open = true;
    v.classList.add("open");
    renderChips();
    renderMarkers();
    showDetail(S.sel);
    requestAnimationFrame(fitView);
  }
  function close() {
    var v = $("gtaMapView");
    if (v) v.classList.remove("open");
    S.open = false;
    closePanel();
  }
  function isOpen() {
    var v = $("gtaMapView");
    return !!(v && v.classList.contains("open"));
  }

  /* ---------------- 事件初始化 ---------------- */
  function init() {
    if (S.inited) return;
    S.inited = true;
    var d = D();
    if (!d.layers || !d.layers.length) return;
    loadState();
    renderPlaces();

    var back = $("gtaBack");
    if (back) back.addEventListener("click", close);

    var chips = $("gtaLayers");
    if (chips) chips.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lg]");
      if (!b) return;
      var id = b.getAttribute("data-lg");
      S.layers[id] = !S.layers[id];
      saveState();
      renderChips();
      renderMarkers();
    });

    var search = $("gtaSearch");
    if (search) search.addEventListener("input", function () {
      S.q = search.value;
      S.sel = null;
      renderMarkers();
      showDetail(null);
    });

    var zoomIn = $("gtaZoomIn");
    if (zoomIn) zoomIn.addEventListener("click", function () { zoomAt(1.3); });
    var zoomOut = $("gtaZoomOut");
    if (zoomOut) zoomOut.addEventListener("click", function () { zoomAt(1 / 1.3); });
    var reset = $("gtaReset");
    if (reset) reset.addEventListener("click", function () { fitView(); S.sel = null; renderMarkers(); showDetail(null); });

    var pbtn = $("gtaProgressBtn");
    if (pbtn) pbtn.addEventListener("click", function () { S.panel === "progress" ? closePanel() : openPanel("progress"); });
    var abtn = $("gtaAtlasBtn");
    if (abtn) abtn.addEventListener("click", function () { S.panel === "atlas" ? closePanel() : openPanel("atlas"); });
    var pclose = $("gtaPanelClose");
    if (pclose) pclose.addEventListener("click", closePanel);

    var panel = $("gtaPanel");
    if (panel) {
      panel.addEventListener("click", function (e) {
        var rst = e.target.closest('[data-gact2="reset"]');
        if (rst) {
          if (window.confirm(T("确认清空本机保存的全部 GTA5 地图进度？"))) {
            S.done = {};
            saveState();
            renderMarkers();
            showDetail(S.sel);
            renderPanel();
          }
          return;
        }
        var row = e.target.closest("[data-atlas]");
        if (row) locate(row.getAttribute("data-atlas"));
      });
      panel.addEventListener("change", function (e) {
        if (e.target && e.target.id === "gtaAtlasLayer") { S.atlasLayer = e.target.value; renderPanel(); }
        if (e.target && e.target.id === "gtaAtlasOnly") { S.atlasOnly = e.target.checked; renderPanel(); }
      });
    }

    var markers = $("gtaMarkers");
    if (markers) markers.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mk]");
      if (!b) return;
      e.stopPropagation();
      locate(b.getAttribute("data-mk"));
    });

    var detail = $("gtaDetail");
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
    var stage = $("gtaStage");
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

    /* 深链：?gtamap=1[&gpanel=progress|atlas] */
    try {
      var qs = new URLSearchParams(location.search);
      if (qs.get("gtamap") === "1") {
        setTimeout(function () {
          open();
          var gp = qs.get("gpanel");
          if (gp === "progress" || gp === "atlas") openPanel(gp);
        }, 80);
      }
    } catch (e) { /* 忽略 */ }
  }

  window.GtaMap = { open: open, close: close, isOpen: isOpen, locate: locate, progress: function () { return { done: doneCount(), total: totalCount() }; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
