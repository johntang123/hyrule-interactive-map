/* 三角洲行动专区：地图 / 大红收藏室 / 枪械 / 特殊收集品 / 常驻彩蛋任务
 * 数据来自 data/delta.js（window.DELTA）。全屏层 #deltaView，由游戏库详情或 ?delta=1 打开。
 */
(function () {
  "use strict";

  var TABS = [
    ["home", "概览"],
    ["maps", "地图"],
    ["reds", "大红馆"],
    ["guns", "武器库"],
    ["eggs", "任务"],
    ["collects", "收集品"],
    ["events", "活动"],
    ["guides", "攻略"]
  ];

  var FILTERS = {
    maps: [["all", "全部"], ["烽火地带", "烽火地带"], ["全面战场", "全面战场"]],
    reds: [["all", "全部"], ["顶流", "顶流"], ["重装", "多格重器"], ["精品", "精品"], ["小红", "小红"], ["限定", "限定"]],
    guns: [["all", "全部"], ["突击步枪", "突击步枪"], ["冲锋枪", "冲锋枪"], ["精确射手步枪", "精确射手步枪"], ["狙击步枪", "狙击步枪"], ["轻机枪", "轻机枪"], ["霰弹枪", "霰弹枪"], ["手枪", "手枪"], ["特殊", "特殊"]],
    collects: [],
    eggs: [["all", "全部"], ["常驻", "常驻"], ["赛季", "赛季"], ["收集", "收集"]],
    events: [["all", "全部"], ["进行中", "进行中"], ["已结束", "已结束"]],
    guides: [],
    home: []
  };

  var S = { tab: "maps", filter: "all", q: "", open: false };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function D() { return window.DELTA || {}; }
  function esc(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function dots(n) {
    n = Math.max(1, Math.min(5, n | 0));
    var s = "";
    for (var i = 0; i < 5; i++) s += i < n ? "●" : "○";
    return s;
  }

  function has(txt, q) { return !q || String(txt).toLowerCase().indexOf(q) >= 0; }

  /* ---------------- 各页渲染 ---------------- */

  function mapsHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().maps || []).filter(function (m) {
      if (S.filter !== "all" && m.mode !== S.filter) return false;
      return has([m.name, m.en, m.theme, m.desc, (m.points || []).join(" "), (m.modes || []).join(" ")].join(" "), q);
    });
    var md = MD();
    var html = "";
    if (md.length) {
      html += '<div class="dsechead">' + esc(T("本地地图工具 · 烽火地带（离线可用）")) + "</div>" + '<div class="dmaplaunch">';
      md.forEach(function (m) {
        html += '<button class="dml" data-mapopen="' + esc(m.id) + '"><img src="' + esc(m.img) + '" alt="" loading="lazy"><span><b>' + esc(m.name) + "</b><span>" + m.count + " " + esc(T("个点位")) + "</span></span></button>";
      });
      html += "</div>";
    }
    html += '<div class="dtip">' + esc(T("难度为 1–5 星体感评级，非官方数值；地图与模式随赛季更新。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    arr.forEach(function (m) {
      html += '<article class="dcard">' +
        '<div class="dhead"><b>' + esc(m.name) + '</b><span class="den">' + esc(m.en || "") + "</span>" +
        '<span class="dtag">' + esc(m.mode) + "</span></div>" +
        '<div class="dmeta">' + esc(T("难度")) + " " + dots(m.diff) +
        (m.modes && m.modes.length ? " · " + esc(m.modes.join(" / ")) : "") +
        (m.theme ? " · " + esc(m.theme) : "") +
        (m.boss ? " · " + esc(T("首领")) + " " + esc(m.boss) : "") + "</div>" +
        '<p class="ddesc">' + esc(m.desc) + "</p>" +
        (m.points && m.points.length ? '<ul class="dlist">' + m.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") +
        "</article>";
    });
    return html;
  }

  function redsHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().reds || []).filter(function (r) {
      if (S.filter !== "all" && r.grade !== S.filter) return false;
      return has([r.name, r.cat, r.from, r.note, r.grade].join(" "), q);
    });
    var html = '<div class="dtip">' + esc(T("大红指高价值红色品质收藏品；价格为 2026-12 微光赛季交易行参考区间，随市场波动。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    html += '<div class="dgrid">';
    arr.forEach(function (r) {
      html += '<article class="rcard g-' + esc(r.grade) + '">' +
        '<div class="rhead"><b>' + esc(r.name) + '</b><span class="rgrade">' + esc(r.grade) + "</span></div>" +
        '<div class="rprice">' + esc(r.price) + "</div>" +
        '<div class="rrow"><span>' + esc(T("占用")) + "</span><i>" + esc(r.cells || "—") + " " + esc(T("格")) + "</i></div>" +
        '<div class="rrow"><span>' + esc(T("分类")) + "</span><i>" + esc(r.cat) + "</i></div>" +
        '<div class="rrow"><span>' + esc(T("来源")) + "</span><i>" + esc(r.from) + "</i></div>" +
        '<p class="rdesc">' + esc(r.note) + "</p></article>";
    });
    return html + "</div>";
  }

  function gunsHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().guns || []).filter(function (g) {
      if (S.filter !== "all" && g.cls !== S.filter) return false;
      return has([g.name, g.cls, g.cal, g.note].join(" "), q);
    });
    var html = '<div class="dtip">' + esc(T("共收录 " + (D().guns || []).length + " 把枪械；口径以弹种标识为准，未公开的以「—」表示。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    html += '<div class="gunlist">';
    arr.forEach(function (g) {
      html += '<div class="gunrow"><span class="gcls">' + esc(g.cls) + '</span><b class="gname">' + esc(g.name) +
        '</b><span class="gcal">' + esc(g.cal || "—") + '</span><span class="gnote">' + esc(g.note) + "</span></div>";
    });
    html += "</div>";
    return html;
  }

  function collectsHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().collects || []).filter(function (c) {
      return has([c.name, c.kind, c.where, c.desc, c.status].join(" "), q);
    });
    var html = '<div class="dtip">' + esc(T("特殊收集品与彩蛋道具：多为活动限定或功能道具，部分可带入对局使用。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    html += '<div class="dgrid">';
    arr.forEach(function (c) {
      html += '<article class="dcard">' +
        '<div class="dhead"><b>' + esc(c.name) + '</b><span class="dtag ctag">' + esc(c.kind) + "</span></div>" +
        '<div class="dmeta">' + esc(T("来源")) + "：" + esc(c.where) + "</div>" +
        '<p class="ddesc">' + esc(c.desc) + "</p>" +
        '<div class="dstate">' + esc(c.status) + "</div></article>";
    });
    return html + "</div>";
  }

  function eggsHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().eggs || []).filter(function (e) {
      if (S.filter !== "all" && e.type !== S.filter) return false;
      return has([e.name, e.map, e.pre, (e.steps || []).join(" "), e.reward, e.note].join(" "), q);
    });
    var html = '<div class="dtip">' + esc(T("长弓溪谷彩蛋链（鱼竿 → 口琴 → 火箭 → 逐星者）为常驻内容，据官方口径持续至三周年；其余按赛季标注。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    html += '<div class="dgrid">';
    arr.forEach(function (e) {
      html += '<article class="dcard ecard">' +
        '<div class="dhead"><b>' + esc(e.name) + '</b><span class="dtag">' + esc(e.type) + '</span><span class="den">' + esc(e.map) + "</span></div>" +
        '<div class="dmeta">' + esc(T("前置")) + "：" + esc(e.pre) + "</div>" +
        (e.steps && e.steps.length ? '<ol class="dsteps">' + e.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" : "") +
        '<div class="dreward"><b>' + esc(T("奖励")) + "</b>" + esc(e.reward) + "</div>" +
        (e.note ? '<div class="dstate">' + esc(e.note) + "</div>" : "") +
        "</article>";
    });
    return html + "</div>";
  }

  function homeHtml() {
    var m = D().meta || {};
    var cs = m.currentSeason || {};
    var html = '<div class="dhero">' +
      '<div class="dhero-tag">' + esc(T("当前赛季")) + " · " + esc((cs.code || "S12") + " " + (cs.name || "微光")) + "</div>" +
      '<b class="dhero-title">' + esc(cs.headline || "全新「微光」赛季开启") + "</b>" +
      '<p class="ddesc">' + esc(cs.summary || "") + "</p>" +
      (m.site ? '<a class="dlink" href="' + esc(m.site) + '" target="_blank" rel="noopener">' + esc(T("查看官方公告")) + " ↗</a>" : "") +
      "</div>";
    html += '<div class="qgrid">';
    [["eggs", "赛季任务", "任务线、彩蛋链与限时行动"], ["events", "活动日历", "S12 活动与开放时间"], ["maps", "地图工具", "烽火地带 / 全面战场"], ["reds", "大红馆", "红色收藏品图鉴"], ["guns", "武器库", "枪械口径与定位"], ["guides", "攻略百科", "新兵手册与官方入口"]].forEach(function (x) {
      html += '<button class="qcard" data-go="' + x[0] + '"><b>' + esc(T(x[1])) + "</b><span>" + esc(T(x[2])) + "</span></button>";
    });
    html += "</div>";
    var off = m.official || [];
    if (off.length) {
      html += '<div class="dsechead">' + esc(T("官方渠道与账号功能")) + "</div>";
      off.forEach(function (o) {
        html += '<div class="dcard ocard"><div class="dhead"><b>' + esc(o.name) + "</b>" +
          (o.url ? '<a class="dlink" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(T("打开")) + " ↗</a>" : '<span class="dtag">' + esc(T("官方小程序")) + "</span>") +
          '</div><p class="ddesc">' + esc(o.note) + "</p></div>";
      });
    }
    html += '<div class="dtip">' + esc(T("本专区为离线资料库：赛季、地图、枪械与收藏品信息以官方公告与游戏内为准，已剔除网友杜撰内容（如所谓「深渊之核」大红）。个人战绩、大红馆藏品、周报等账号数据请在微信「三角洲行动」官方小程序绑定后查看。")) + "</div>";
    return html;
  }

  function eventsHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().events || []).filter(function (e) {
      if (S.filter !== "all" && e.status !== S.filter) return false;
      return has([e.name, e.kind, e.desc, e.status, e.start, e.end].join(" "), q);
    });
    var html = '<div class="dtip">' + esc(T("活动时间与规则以游戏内公告为准；已结束活动仅作记录。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    html += '<div class="dgrid">';
    arr.forEach(function (e) {
      html += '<article class="dcard"><div class="dhead"><b>' + esc(e.name) + '</b><span class="dtag">' + esc(e.kind) + '</span><span class="den">' + esc(e.status) + "</span></div>" +
        '<div class="dmeta">' + esc(e.start || "—") + (e.end ? " – " + esc(e.end) : " " + T("起")) + "</div>" +
        '<p class="ddesc">' + esc(e.desc) + "</p></article>";
    });
    return html + "</div>";
  }

  function guidesHtml() {
    var q = S.q.trim().toLowerCase();
    var arr = (D().guides || []).filter(function (g) {
      return has([g.title, g.tag, (g.lines || []).join(" ")].join(" "), q);
    });
    var html = '<div class="dtip">' + esc(T("攻略要点整理自官方公告；完整攻略、改枪码与任务线路以官方小程序攻略站与游戏内为准。")) + "</div>";
    if (!arr.length) { html += '<div class="libempty">' + esc(T("没有匹配的内容")) + "</div>"; return html; }
    html += '<div class="dgrid">';
    arr.forEach(function (g) {
      html += '<article class="dcard"><div class="dhead"><b>' + esc(g.title) + '</b><span class="dtag">' + esc(g.tag) + "</span></div>" +
        '<ul class="dlist">' + (g.lines || []).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></article>";
    });
    html += "</div>";
    var off = (D().meta || {}).official || [];
    if (off.length) {
      html += '<div class="dsechead">' + esc(T("官方入口")) + "</div>";
      off.forEach(function (o) {
        html += '<div class="dcard ocard"><div class="dhead"><b>' + esc(o.name) + "</b>" +
          (o.url ? '<a class="dlink" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(T("打开")) + " ↗</a>" : "") +
          '</div><p class="ddesc">' + esc(o.note) + "</p></div>";
      });
    }
    return html;
  }

  function render() {
    var body = $("deltaBody");
    if (!body) return;
    var m = D().meta || {};
    var nm = $("deltaName"); if (nm) nm.textContent = m.name || "三角洲行动";
    var sb = $("deltaSub");
    if (sb) sb.textContent = (m.en || "Delta Force") + " · " + (m.season || "");

    /* tabs */
    var tabs = $("deltaTabs");
    if (tabs) {
      tabs.innerHTML = TABS.map(function (t) {
        return '<button data-t="' + t[0] + '"' + (S.tab === t[0] ? ' class="on"' : "") + ">" + esc(t[1]) + "</button>";
      }).join("");
    }
    /* 筛选 */
    var fl = FILTERS[S.tab] || [];
    var fbox = $("deltaFilter");
    if (fbox) {
      fbox.style.display = fl.length ? "" : "none";
      fbox.innerHTML = fl.map(function (f) {
        return '<button data-f="' + esc(f[0]) + '"' + (S.filter === f[0] ? ' class="on"' : "") + ">" + esc(f[1]) + "</button>";
      }).join("");
    }
    /* 内容 */
    var html = "";
    if (S.tab === "home") html = homeHtml();
    else if (S.tab === "maps") html = mapsHtml();
    else if (S.tab === "reds") html = redsHtml();
    else if (S.tab === "guns") html = gunsHtml();
    else if (S.tab === "collects") html = collectsHtml();
    else if (S.tab === "eggs") html = eggsHtml();
    else if (S.tab === "events") html = eventsHtml();
    else if (S.tab === "guides") html = guidesHtml();
    body.innerHTML = html;
    body.scrollTop = 0;

    var note = $("deltaNote");
    if (note) note.textContent = (D().meta && D().meta.note) || "";
  }

  /* ---------------- 本地地图查看器 ---------------- */
  var M = { id: null, floor: "", s: 1, tx: 0, ty: 0, filter: "all", q: "", sel: -1, pts: [] };
  var BASE = 1024;

  function MD() { return (window.DELTA_MAPS && window.DELTA_MAPS.maps) || []; }
  function curMap() {
    var arr = MD();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === M.id) return arr[i];
    return null;
  }
  function applyView() {
    var inner = $("dmapInner");
    if (inner) inner.style.transform = "translate(" + M.tx + "px," + M.ty + "px) scale(" + M.s + ")";
  }
  function fitView() {
    var st = $("dmapStage");
    if (!st) return;
    var w = st.clientWidth || 640, h = st.clientHeight || 480;
    M.s = Math.min(w, h) / BASE;
    M.tx = (w - BASE * M.s) / 2;
    M.ty = (h - BASE * M.s) / 2;
    applyView();
  }
  function zoomAt(f, cx, cy) {
    var st = $("dmapStage");
    if (!st) return;
    var w = st.clientWidth, h = st.clientHeight;
    if (cx == null) cx = w / 2;
    if (cy == null) cy = h / 2;
    var ns = Math.max(0.25, Math.min(5, M.s * f));
    if (ns === M.s) return;
    var k = ns / M.s;
    M.tx = cx - (cx - M.tx) * k;
    M.ty = cy - (cy - M.ty) * k;
    M.s = ns;
    applyView();
  }
  function activeFloor() {
    var m = curMap();
    if (!m || !M.floor || !m.floors) return null;
    for (var i = 0; i < m.floors.length; i++) if (m.floors[i].key === M.floor) return m.floors[i];
    return null;
  }
  function drawMarkers() {
    var m = curMap();
    var box = $("dmapMarkers");
    if (!m || !box) return;
    var fl = activeFloor();
    var src = fl ? fl.markers : m.markers;
    var grp = null;
    if (M.filter !== "all") {
      for (var g = 0; g < m.groups.length; g++) if (m.groups[g][0] === M.filter) grp = m.groups[g][1];
    }
    var q = M.q.trim().toLowerCase();
    var html = "", n = 0;
    M.pts = [];
    for (var i = 0; i < src.length; i++) {
      var p = src[i];
      var ic = p[2] || "", nm = p[3] || "", rg = p[4] || "", note = p[5] || "";
      if (grp) {
        var hit = false;
        for (var j = 0; j < grp.length; j++) if (grp[j][1] === ic || grp[j][0] === nm) { hit = true; break; }
        if (!hit) continue;
      }
      if (q && (nm + " " + rg + " " + note + " " + ic).toLowerCase().indexOf(q) < 0) continue;
      var idx = M.pts.length;
      M.pts.push(p);
      html += '<button class="dmk' + (M.sel === idx ? " on" : "") + '" data-mk="' + idx + '" style="left:' + p[0] + "%;top:" + p[1] + '%" title="' + esc(nm) + '">' +
        (ic ? '<img src="data/deltamaps/icons/' + esc(ic) + '.png" alt="" loading="lazy" onerror="this.parentNode.innerHTML=\'<i></i>\'">' : "<i></i>") + "</button>";
      n++;
    }
    box.innerHTML = html;
    var cnt = $("dmapCount");
    if (cnt) cnt.textContent = n + " / " + src.length + " " + T("个点位") + " · " + (fl ? T("楼层") + " " + fl.label + " · " : "") + T("离线地图");
  }
  function showDetail(idx) {
    var m = curMap(), box = $("dmapDetail");
    if (!box) return;
    if (!m || idx < 0 || idx >= M.pts.length) {
      box.innerHTML = '<span class="ddnote">' + esc(T("拖动平移、滚轮或双指缩放；存在楼层的建筑可切换楼层；点选点位查看名称、区域与条件。数据来自官方地图工具，离线随包提供。")) + "</span>";
      return;
    }
    var p = M.pts[idx];
    var tag = "";
    if (m.groups) {
      for (var g = 0; g < m.groups.length && !tag; g++) {
        var ts = m.groups[g][1];
        for (var j = 0; j < ts.length; j++) if (ts[j][1] === p[2] || ts[j][0] === p[3]) { tag = m.groups[g][0]; break; }
      }
    }
    box.innerHTML = "<b>" + esc(p[3] || T("点位")) + "</b>" + (tag ? '<span class="ddtag">' + esc(tag) + "</span>" : "") +
      '<span class="ddnote">' + esc(p[4] || "") + "</span>" + (p[5] ? '<div class="ddnote">' + esc(T("条件")) + "：" + esc(p[5]) + "</div>" : "");
  }
  function loadMap(id) {
    var m = null, arr = MD();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) m = arr[i];
    if (!m) return;
    M.id = id; M.floor = ""; M.filter = "all"; M.q = ""; M.sel = -1;
    var img = $("dmapImg");
    if (img) img.src = m.img;
    var nm = $("dmapName");
    if (nm) nm.textContent = m.name + " · " + m.en;
    var chips = $("dmapMaps");
    if (chips) chips.innerHTML = arr.map(function (x) {
      return '<button data-dmid="' + esc(x.id) + '"' + (x.id === id ? ' class="on"' : "") + ">" + esc(x.name) + "</button>";
    }).join("");
    var fl = $("dmapFilters");
    if (fl) fl.innerHTML = '<button data-dmf="all" class="on">' + esc(T("全部")) + "</button>" + m.groups.map(function (g) {
      return '<button data-dmf="' + esc(g[0]) + '">' + esc(g[0]) + " (" + (g[1].length) + ")</button>";
    }).join("");
    var flb = $("dmapFloors");
    if (flb) {
      if (m.floors && m.floors.length) {
        flb.innerHTML = '<button data-dmfl="" class="on">' + esc(T("主地图")) + "</button>" + m.floors.map(function (f) {
          return '<button data-dmfl="' + esc(f.key) + '">' + esc(f.label) + "</button>";
        }).join("");
      } else {
        flb.innerHTML = "";
      }
    }
    var rg = $("dmapRegion");
    if (rg) {
      rg.innerHTML = '<option value="">' + esc(T("区域快速定位")) + "</option>" + (m.regions || []).map(function (r, i) {
        return '<option value="' + i + '">' + esc(r[0]) + "</option>";
      }).join("");
      rg.value = "";
    }
    var q = $("dmapSearch");
    if (q) q.value = "";
    drawMarkers();
    showDetail(-1);
    requestAnimationFrame(fitView);
  }
  function openMap(id) {
    var v = $("dmapView");
    if (!v) return;
    if (!id) { var arr = MD(); id = arr.length ? arr[0].id : ""; }
    if (!id) return;
    v.classList.add("open");
    loadMap(id);
  }
  function closeMap() {
    var v = $("dmapView");
    if (v) v.classList.remove("open");
    M.sel = -1;
  }

  /* ---------------- 开关 ---------------- */

  function open(tab) {
    var v = $("deltaView");
    if (!v) return;
    ["settings", "cloudPanel", "drawer", "sheet", "ratePanel", "wikiView"].forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("open");
    });
    S.open = true;
    if (tab) { S.tab = tab; S.filter = "all"; S.q = ""; }
    var qi = $("deltaSearch");
    if (qi) qi.value = S.q;
    v.classList.add("open");
    render();
  }

  function close() {
    var v = $("deltaView");
    if (v) v.classList.remove("open");
    S.open = false;
  }

  function isOpen() {
    var v = $("deltaView");
    return !!(v && v.classList.contains("open"));
  }

  function bind() {
    var back = $("deltaBack");
    if (back) back.addEventListener("click", close);

    var tabs = $("deltaTabs");
    if (tabs) {
      tabs.addEventListener("click", function (e) {
        var b = e.target.closest("[data-t]");
        if (!b) return;
        S.tab = b.getAttribute("data-t");
        S.filter = "all";
        S.q = "";
        var qi = $("deltaSearch");
        if (qi) qi.value = "";
        render();
      });
    }

    var dbody = $("deltaBody");
    if (dbody) {
      dbody.addEventListener("click", function (e) {
        var g = e.target.closest("[data-go]");
        if (!g) return;
        S.tab = g.getAttribute("data-go");
        S.filter = "all";
        S.q = "";
        var qi = $("deltaSearch");
        if (qi) qi.value = "";
        render();
      });
    }

    var fl = $("deltaFilter");
    if (fl) {
      fl.addEventListener("click", function (e) {
        var b = e.target.closest("[data-f]");
        if (!b) return;
        S.filter = b.getAttribute("data-f");
        render();
      });
    }

    var q = $("deltaSearch");
    if (q) q.addEventListener("input", function () { S.q = q.value; render(); });

    /* 本地地图查看器事件 */
    var lm = $("deltaLocalMap");
    if (lm) lm.addEventListener("click", function () { openMap(); });
    var db = $("deltaBody");
    if (db) {
      db.addEventListener("click", function (e) {
        var b = e.target.closest("[data-mapopen]");
        if (b) openMap(b.getAttribute("data-mapopen"));
      });
    }
    var mb = $("dmapBack");
    if (mb) mb.addEventListener("click", closeMap);
    var zi = $("dmapZoomIn");
    if (zi) zi.addEventListener("click", function () { zoomAt(1.3); });
    var zo = $("dmapZoomOut");
    if (zo) zo.addEventListener("click", function () { zoomAt(1 / 1.3); });
    var zr = $("dmapReset");
    if (zr) zr.addEventListener("click", function () { fitView(); });
    var mc = $("dmapMaps");
    if (mc) mc.addEventListener("click", function (e) {
      var b = e.target.closest("[data-dmid]");
      if (b) loadMap(b.getAttribute("data-dmid"));
    });
    var mf = $("dmapFilters");
    if (mf) mf.addEventListener("click", function (e) {
      var b = e.target.closest("[data-dmf]");
      if (!b) return;
      M.filter = b.getAttribute("data-dmf"); M.sel = -1;
      var all = mf.querySelectorAll("button");
      for (var i = 0; i < all.length; i++) all[i].classList.toggle("on", all[i] === b);
      drawMarkers(); showDetail(-1);
    });
    var mfl = $("dmapFloors");
    if (mfl) mfl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-dmfl]");
      if (!b) return;
      var key = b.getAttribute("data-dmfl");
      var m = curMap();
      if (!m) return;
      M.floor = key; M.sel = -1;
      var all = mfl.querySelectorAll("button");
      for (var i = 0; i < all.length; i++) all[i].classList.toggle("on", all[i] === b);
      var img = $("dmapImg");
      if (img) {
        if (key) {
          var f = activeFloor();
          img.src = f ? f.img : m.img;
        } else {
          img.src = m.img;
        }
      }
      var rg = $("dmapRegion");
      if (rg) rg.value = "";
      drawMarkers();
      showDetail(-1);
      requestAnimationFrame(fitView);
    });
    var mreg = $("dmapRegion");
    if (mreg) mreg.addEventListener("change", function () {
      var m = curMap(), st = $("dmapStage");
      if (!m || !st || mreg.value === "") return;
      var r = (m.regions || [])[Number(mreg.value)];
      if (!r) return;
      var w = st.clientWidth, h = st.clientHeight;
      M.s = Math.max(M.s, Math.min(1.5, Math.min(w, h) / BASE * 2.2));
      M.tx = w / 2 - (r[1] / 100) * BASE * M.s;
      M.ty = h / 2 - (r[2] / 100) * BASE * M.s;
      applyView();
    });
    var ms = $("dmapSearch");
    if (ms) ms.addEventListener("input", function () { M.q = ms.value; M.sel = -1; drawMarkers(); showDetail(-1); });
    var mkBox = $("dmapMarkers");
    if (mkBox) mkBox.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mk]");
      if (!b) return;
      var idx = Number(b.getAttribute("data-mk"));
      M.sel = idx;
      var all = mkBox.querySelectorAll(".dmk");
      for (var i = 0; i < all.length; i++) all[i].classList.toggle("on", Number(all[i].getAttribute("data-mk")) === idx);
      showDetail(idx);
      e.stopPropagation();
    });

    /* 拖拽 / 滚轮 / 双指缩放 */
    var stage = $("dmapStage");
    if (stage) {
      var ptrs = {}, lastX = 0, lastY = 0, pinchDist = 0, dragMoved = false;
      stage.addEventListener("pointerdown", function (e) {
        if (e.target.closest(".dmk")) return;
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
        lastX = e.clientX; lastY = e.clientY; dragMoved = false;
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
          var d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinchDist > 0) {
            var rect = stage.getBoundingClientRect();
            zoomAt(d / pinchDist, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
          }
          pinchDist = d;
          return;
        }
        if (ids.length === 1) {
          var dx = e.clientX - lastX, dy = e.clientY - lastY;
          if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
          M.tx += dx; M.ty += dy; lastX = e.clientX; lastY = e.clientY;
          applyView();
        }
      });
      function endPtr(e) {
        delete ptrs[e.pointerId];
        var ids = Object.keys(ptrs);
        pinchDist = 0;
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
  }

  function boot() {
    bind();
    var q = null, dm = null;
    try { q = new URLSearchParams(location.search).get("delta"); dm = new URLSearchParams(location.search).get("dmap"); } catch (e) { /* 忽略 */ }
    if (q === "1" || dm) open();
    if (dm) {
      openMap(dm);
      try {
        var fl = new URLSearchParams(location.search).get("floor");
        if (fl) setTimeout(function () { setFloor(fl); }, 60);
      } catch (e) { /* 忽略 */ }
    }
  }

  function setFloor(key) {
    var b = document.querySelector('#dmapFloors [data-dmfl="' + String(key).replace(/"/g, "") + '"]');
    if (b) b.click();
    return !!b;
  }

  window.Delta = { open: open, close: close, isOpen: isOpen, showTab: function (t) { open(t); }, render: render, openMap: openMap, setFloor: setFloor };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
