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

  var S = { kind: "all", q: "", open: null };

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
    cover.appendChild(el("div", "gtag", g.plat.indexOf("Switch 2") >= 0 ? "NS2" : "NS"));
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
      box.appendChild(el("div", "libempty", T("没有匹配的作品")));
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

    var go = sheet.querySelector("#libGo");
    if (g.tool) {
      go.textContent = T("进入工具");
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

  function enter(tool) {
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

  function bind() {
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
    sheetOpen: function () { var s = $("libSheet"); return !!(s && s.classList.contains("open")); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
