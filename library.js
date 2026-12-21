/* 游戏库：一级页面的渲染与交互
 * 结构：全部游戏 → 选中「有工具」的作品进入二级页面（?game=xxx）；
 *       无工具作品展开说明，不跳转。
 * 与 app.js 的分工：本模块只管库层，不碰地图；返回栈由 app.js 的 __shellBack 调用 goBack()。
 */
(function () {
  "use strict";

  var KIND = {
    all: "全部",
    main: "正传",
    remake: "重制",
    spin: "衍生",
    classic: "经典库"
  };

  var S = { cat: "all", kind: "all", q: "", open: null };
  var CATS = { all: "全部", single: "单机", online: "网游", console: "主机" };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function coverSrc(id, ext) {
    return "data/covers/" + id + "." + (ext || "webp");
  }

  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }

  function list() {
    var all = window.GAMES || [];
    var q = S.q.trim().toLowerCase();
    return all.filter(function (g) {
      if (S.cat !== "all" && (g.cat || "console") !== S.cat) return false;
      if (S.kind !== "all" && g.kind !== S.kind) return false;
      if (!q) return true;
      return (g.zh + " " + g.en + " " + g.note).toLowerCase().indexOf(q) >= 0;
    });
  }

  function card(g) {
    var has = !!g.tool;
    var c = el("article", "gcard" + (has ? " has" : ""));
    c.setAttribute("data-id", g.id);

    var cover = el("div", "gcover");
    cover.style.background = "linear-gradient(150deg," + g.accent + "33," + g.accent + "0d 55%,rgba(0,0,0,0))";
    cover.style.borderColor = g.accent + "44";
    cover.appendChild(el("div", "gmark", '<span>' + g.zh.replace(/^塞尔达传说\s*/, "").slice(0, 1) + "</span>"));
    /* 官方封面：加载成功则盖住占位块，失败或缺失时保留占位 */
    var img = el("img", "gcoverimg");
    img.alt = "";
    img.loading = "lazy";
    img.src = coverSrc(g.id, "webp");
    /* 先试 webp，再试 jpg，都没有就回退占位块 */
    img.onerror = function () {
      if (img.dataset.fallback !== "jpg") {
        img.dataset.fallback = "jpg";
        img.src = "data/covers/" + g.id + ".jpg";
      } else {
        img.remove();
      }
    };
    cover.appendChild(img);
    var platTag = g.tag || (g.plat.indexOf("Switch 2") >= 0 ? "NS2" : (g.cat === "online" ? "PC" : "NS"));
    cover.appendChild(el("div", "gtag", platTag));
    c.appendChild(cover);

    var body = el("div", "gbody");
    body.appendChild(el("div", "gname", g.zh));
    body.appendChild(el("div", "gen", g.en));
    body.appendChild(el("div", "gmeta",
      '<span class="gyear">' + g.year + "</span>" +
      '<span class="gdot">·</span>' +
      '<span class="gnote">' + g.note + "</span>"));
    if (!has) body.appendChild(el("div", "gen", T("暂无工具")));
    c.appendChild(body);
    return c;
  }

  function render() {
    var box = $("libList");
    if (!box) return;
    box.innerHTML = "";

    var arr = list();
    if (!arr.length) {
      var emptyTxt = (!S.q.trim() && S.cat === "single") ? "该分类暂无作品，后续版本扩充" : "没有匹配的作品";
      box.appendChild(el("div", "libempty", T(emptyTxt)));
      return;
    }
    arr.forEach(function (g) { box.appendChild(card(g)); });

    var cnt = $("libCount");
    if (cnt) cnt.textContent = arr.length + " / " + (window.GAMES || []).length;
  }

  function open(g) {
    S.open = g;
    var sheet = $("libSheet");
    if (!sheet) return;
    sheet.querySelector(".ls-name").textContent = g.zh;
    sheet.querySelector(".ls-en").textContent = g.en;
    sheet.querySelector(".ls-meta").textContent = g.year + " · " + g.plat;
    sheet.querySelector(".ls-note").textContent = g.note;

    var cimg = sheet.querySelector("#lsCover img");
    if (cimg) {
      cimg.dataset.fallback = "";
      cimg.src = coverSrc(g.id, "webp");
      cimg.parentNode.style.display = "";
      cimg.onerror = function () {
        if (cimg.dataset.fallback !== "jpg") {
          cimg.dataset.fallback = "jpg";
          cimg.src = "data/covers/" + g.id + ".jpg";
        } else {
          cimg.parentNode.style.display = "none";
        }
      };
    }

    var wb = sheet.querySelector("#libWiki");
    if (wb) wb.onclick = function () { openWiki(g); };

    var go = sheet.querySelector("#libGo");
    if (g.tool) {
      go.textContent = T(g.tool === "delta" ? "进入专区" : "进入工具");
      go.classList.add("show");
      go.onclick = function () { enter(g.tool); };
      sheet.querySelector(".ls-hint").textContent = "";
    } else {
      go.classList.remove("show");
      go.onclick = null;
      sheet.querySelector(".ls-hint").textContent = T("本应用暂未提供该作的地图工具，仅收录于游戏库。");
    }
    sheet.classList.add("open");
  }

  function closeSheet() {
    var s = $("libSheet");
    if (s) s.classList.remove("open");
    S.open = null;
  }

  /* ---------------- 作品 Wiki ---------------- */

  function esc(t) {
    return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* 将 p / ul / table 统一成段落数组 */
  function paras(v) {
    if (!v) return [];
    return typeof v === "string" ? [v] : v;
  }

  function ulHtml(arr) {
    if (!arr || !arr.length) return "";
    return '<ul class="wul">' + arr.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  }

  function tableHtml(rows) {
    if (!rows || !rows.length) return "";
    var head = rows[0], body = rows.slice(1);
    return '<div class="wtbl"><table><thead><tr>' +
      head.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      body.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>";
      }).join("") +
      "</tbody></table></div>";
  }

  function secBody(sec) {
    var h = "";
    paras(sec.p).forEach(function (x) { h += "<p>" + esc(x) + "</p>"; });
    h += ulHtml(sec.ul);
    h += tableHtml(sec.table);
    if (sec.sub) {
      sec.sub.forEach(function (sub) {
        h += '<div class="wsub"><h4>' + esc(sub.h) + "</h4>";
        paras(sub.p).forEach(function (x) { h += "<p>" + esc(x) + "</p>"; });
        h += ulHtml(sub.ul);
        h += tableHtml(sub.table);
        h += "</div>";
      });
    }
    return h;
  }

  function openWiki(g) {
    var w = (window.WIKI || {})[g.id];
    var view = $("wikiView");
    if (!view) return;
    closeSheet();
    $("wikiName").textContent = g.zh;
    $("wikiEn").textContent = g.en + (w ? " · " + w.tag : "");

    var html = "";
    html += '<div class="wcover" id="wCover"><img alt=""></div>';

    if (!w) {
      html += '<p class="wlead">' + esc(T("本作暂无 Wiki 条目。")) + "</p>";
    } else {
      html += '<div class="wtagline">' + esc(w.tag) + "</div>";
      paras(w.lead).forEach(function (p) { html += '<p class="wlead">' + esc(p) + "</p>"; });
      html += '<div class="wfacts">' + (w.facts || []).map(function (f) {
        return '<div class="wfact"><span>' + esc(f[0]) + "</span><b>" + esc(f[1]) + "</b></div>";
      }).join("") + "</div>";

      var secs = w.sections || [];
      if (secs.length > 2) {
        html += '<div class="wtoc"><span>' + esc(T("目录")) + "</span>" +
          secs.map(function (sec, i) {
            return '<button data-jump="wsec' + i + '">' + esc(sec.h) + "</button>";
          }).join("") + "</div>";
      }
      secs.forEach(function (sec, i) {
        html += '<div class="wsec" id="wsec' + i + '"><h3>' + esc(sec.h) + "</h3>" + secBody(sec) + "</div>";
      });
      if (w.tips && w.tips.length) {
        html += '<div class="wtips"><h3>' + esc(T("上手要点")) + "</h3><ul>" +
          w.tips.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
      }
    }
    if (g.tool) {
      html += '<button class="wgo show" id="wGo">' + esc(T(g.tool === "delta" ? "进入专区" : "进入工具")) + "</button>";
    }
    var body = $("wikiBody");
    body.innerHTML = html;
    body.scrollTop = 0;

    Array.prototype.forEach.call(body.querySelectorAll("[data-jump]"), function (b) {
      b.addEventListener("click", function () {
        var t = $(b.getAttribute("data-jump"));
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    /* 封面：优先 webp，再 jpg，都没有就隐藏区块 */
    var cw = $("wCover"), ci = cw && cw.querySelector("img");
    if (ci) {
      ci.dataset.fallback = "";
      ci.src = coverSrc(g.id, "webp");
      ci.onerror = function () {
        if (ci.dataset.fallback !== "jpg") {
          ci.dataset.fallback = "jpg";
          ci.src = "data/covers/" + g.id + ".jpg";
        } else {
          cw.classList.add("none");
        }
      };
    }
    var go2 = $("wGo");
    if (go2) go2.onclick = function () { closeWiki(); enter(g.tool); };

    view.classList.add("open");
    view.dataset.game = g.id;
  }

  function closeWiki() {
    var v = $("wikiView");
    if (v) v.classList.remove("open");
  }

  function wikiOpen() {
    var v = $("wikiView");
    return !!(v && v.classList.contains("open"));
  }

  function enter(tool) {
    if (tool === "delta") {
      if (window.Delta) { window.Delta.open(); return; }
    }
    var u = new URL(location.href);
    u.searchParams.set("game", tool);
    location.href = u.toString();
  }

  /* 显示 / 隐藏库层 */
  function show() {
    var lib = $("library");
    if (lib) lib.classList.add("open");
  }

  function hide() {
    var lib = $("library");
    if (lib) lib.classList.remove("open");
    closeSheet();
  }

  function visible() {
    var lib = $("library");
    return !!(lib && lib.classList.contains("open"));
  }

  /* 一级分类切换：网络/单机隐藏二级类型；主机与全部显示原类型筛选 */
  function refreshTabs() {
    var cats = $("libCats");
    if (cats) {
      Array.prototype.forEach.call(cats.querySelectorAll("[data-c]"), function (x) {
        x.classList.toggle("on", x.getAttribute("data-c") === S.cat);
      });
    }
    var showSub = (S.cat === "all" || S.cat === "console");
    var sub = $("libTabs");
    if (sub) sub.style.display = showSub ? "" : "none";
    if (!showSub) S.kind = "all";
    if (sub) {
      Array.prototype.forEach.call(sub.querySelectorAll("[data-k]"), function (x) {
        x.classList.toggle("on", x.getAttribute("data-k") === S.kind);
      });
    }
  }

  function bind() {
    var cats = $("libCats");
    if (cats) {
      cats.addEventListener("click", function (e) {
        var b = e.target.closest("[data-c]");
        if (!b) return;
        S.cat = b.getAttribute("data-c");
        refreshTabs();
        render();
      });
    }

    var tabs = $("libTabs");
    if (tabs) {
      tabs.addEventListener("click", function (e) {
        var b = e.target.closest("[data-k]");
        if (!b) return;
        S.kind = b.getAttribute("data-k");
        Array.prototype.forEach.call(tabs.querySelectorAll("[data-k]"), function (x) {
          x.classList.toggle("on", x === b);
        });
        render();
      });
    }

    var q = $("libSearch");
    if (q) {
      q.addEventListener("input", function () { S.q = q.value; render(); });
    }

    var listBox = $("libList");
    if (listBox) {
      listBox.addEventListener("click", function (e) {
        var c = e.target.closest(".gcard");
        if (!c) return;
        var g = (window.GAMES || []).filter(function (x) { return x.id === c.getAttribute("data-id"); })[0];
        if (g) open(g);
      });
    }

    var close = $("libSheetClose");
    if (close) close.addEventListener("click", closeSheet);

    var wback = $("wikiBack");
    if (wback) wback.addEventListener("click", closeWiki);

    var mask = $("libSheet");
    if (mask) {
      mask.addEventListener("click", function (e) {
        if (e.target === mask) closeSheet();
      });
    }

    /* 库页顶部返回按钮：若来自地图页则返回地图 */
    var back = $("libBack");
    if (back) {
      back.addEventListener("click", function () {
        var g = back.getAttribute("data-to");
        if (g) enter(g);
      });
    }
  }

  function boot() {
    refreshTabs();
    render();
    bind();
    /* 无 game 参数即为一级页面：直接展示游戏库 */
    var g = null;
    try { g = new URLSearchParams(location.search).get("game"); } catch (e) { /* 忽略 */ }
    if (!g) show();
  }

  window.Library = {
    show: show,
    hide: hide,
    visible: visible,
    render: render,
    closeSheet: closeSheet,
    sheetOpen: function () { var s = $("libSheet"); return !!(s && s.classList.contains("open")); },
    openWiki: openWiki,
    closeWiki: closeWiki,
    wikiOpen: wikiOpen
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
