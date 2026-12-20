/* 在线更新：检查版本、下载 APK、调起系统安装
 * 原生能力由壳工程的 NativeBridge 提供：
 *   appVersion() -> "versionCode|versionName"
 *   checkUpdate(auto) / startUpdate(url, sha256, size) / openInstallPermission()
 * 原生通过 window.__updateState(state) 回传进度与结果。
 * 浏览器环境没有该桥，界面降级为说明 + 下载入口。
 */
(function () {
  "use strict";

  var K_LAST = "map.update.last";

  var S = {
    state: "idle",      /* idle | checking | latest | available | downloading | downloaded | installing | error | need-permission */
    cur: null,          /* {code, name} */
    latest: null,       /* {code, name, url, sha256, size, notes} */
    progress: 0,
    error: "",
    dismissed: false,   /* 本次启动是否已关闭气泡 */
    bubbleError: false  /* 下载/安装阶段出错时，气泡显示重试 */
  };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function toast(m) { if (typeof window.__toast === "function") window.__toast(T(m)); }
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) { /* 忽略 */ }
  }

  /* 自测钩子：浏览器打开 ?updmock=1 时注入假桥，用于验证界面流转，不影响正常使用 */
  (function mockBridge() {
    try {
      if (new URLSearchParams(location.search).get("updmock") !== "1") return;
      if (typeof window.NativeBridge !== "undefined") return;
      var stub = {
        appVersion: function () { return "29|5.31"; },
        openInstallPermission: function () { },
        checkUpdate: function () {
          setTimeout(function () {
            window.__updateState({
              status: "ok", currentCode: 29, currentName: "5.31",
              latestCode: 30, latestName: "5.32", available: true,
              url: "http://example.invalid/mock.apk", sha256: "", size: 8000000
            });
          }, 400);
        },
        startUpdate: function () {
          var pct = 0;
          var timer = setInterval(function () {
            pct = Math.min(100, pct + 20);
            window.__updateState({ status: "downloading", progress: pct });
            if (pct >= 100) { clearInterval(timer); window.__updateState({ status: "need-permission" }); }
          }, 300);
        }
      };
      window.NativeBridge = stub;
    } catch (e) { /* 忽略 */ }
  })();

  function bridge() { return (typeof window.NativeBridge !== "undefined") ? window.NativeBridge : null; }

  /* 下载或安装进行中：禁止再次检查与再次下载，避免重复拉包 */
  function busy() {
    return S.state === "downloading" || S.state === "downloaded" || S.state === "installing";
  }
  function inApp() { var b = bridge(); return !!(b && typeof b.checkUpdate === "function"); }


  /* ---------------- 渲染 ---------------- */

  function verText() {
    var c = S.cur;
    if (!c && inApp()) {
      var parts = String(bridge().appVersion() || "").split("|");
      c = { code: parts[0], name: parts[1] };
    }
    if (!c) return "—";
    return "v" + (c.name || "?") + " · " + (c.code || "?");
  }

  function statusText() {
    switch (S.state) {
      case "checking": return T("正在检查更新…");
      case "latest": return T("已是最新版本。");
      case "available": return T("发现新版本 v") + ((S.latest && S.latest.name) || "") + T("，是否下载并安装由你决定。");
      case "downloading": return T("正在下载更新包：") + S.progress + "%";
      case "downloaded": return T("下载完成，正在调起安装。");
      case "installing": return T("已调起系统安装器，请按提示完成安装。");
      case "need-permission": return T("需要允许「安装未知应用」后才能继续，已为你打开设置页。");
      case "error": return T("更新失败：") + (S.error || T("未知错误"));
      default: return inApp() ? T("每次启动自动检查一次，也可手动检查更新。") : T("网页版无需更新，安装 APK 后可获得自动更新。");
    }
  }

  function render() {
    var box = $("updateBox");
    if (!box) return;
    var app = inApp();
    var latest = S.state === "available" || S.state === "downloading" ||
      S.state === "downloaded" || S.state === "installing" || S.state === "need-permission";

    var html = '<div class="sec"><h3>' + T("版本与更新") + "</h3>" +
      '<div class="item"><div class="it"><div class="in">' + T("当前版本") + "</div>" +
      '<div class="is">' + verText() + "</div></div>" +
      (app ? '<button id="updCheck"' + (S.state === "checking" || busy() ? " disabled" : "") +
        ' style="flex:0 0 86px;width:86px;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.12);' +
        'background:rgba(255,255,255,.06);color:' + (S.state === "checking" || busy() ? "#5d7382" : "#8fa9b8") +
        ';font-size:12px;display:flex;align-items:center;justify-content:center">' +
        (S.state === "checking" ? T("检查中…") : T("检查更新")) + "</button>" : "") +
      "</div>" +
      '<div class="item" style="display:block"><div class="is" id="updStatus" style="line-height:1.7">' + statusText() + "</div>";

    if (S.state === "downloading") {
      html += '<div class="bar" style="margin-top:8px"><i style="width:' + S.progress + '%"></i></div>';
    }
    if (S.state === "available" || S.state === "error") {
      html += '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button class="btn btn-primary" id="updNow" style="flex:1;height:38px">' + T("下载并安装") + "</button></div>";
    }
    if (S.state === "need-permission") {
      html += '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button class="btn btn-ghost" id="updPerm" style="flex:1;height:38px">' + T("打开安装权限设置") + "</button></div>";
    }
    html += "</div>";

    if (app) {
      html += '<div class="item" style="display:block"><div class="is" style="line-height:1.7">' +
        T("每次启动自动检查一次，发现新版本时在底部以气泡提示；下载与安装由你决定。") + "</div></div>";
    } else {
      html += '<div class="item" style="display:block"><div class="is" style="line-height:1.7">' +
        T("在线更新仅在安装版中可用。若你在浏览器中使用，请下载安装包获得自动更新。") + "</div></div>";
    }

    html += "</div>";
    box.innerHTML = html;
    bind();
  }

  function bind() {
    var c = $("updCheck");
    if (c) c.addEventListener("click", function () { check(false); });

    var n = $("updNow");
    if (n) n.addEventListener("click", function () {
      if (!S.latest || !S.latest.url) { check(false); return; }
      download();
    });

    var p = $("updPerm");
    if (p) p.addEventListener("click", function () {
      try { bridge().openInstallPermission(); } catch (e) { /* 忽略 */ }
    });

  }

  /* ---------------- 原生回调 ---------------- */

  window.__updateState = function (s) {
    if (!s || !s.status) return;
    if (s.currentCode || s.currentName) {
      S.cur = { code: String(s.currentCode || ""), name: String(s.currentName || "") };
    }
    switch (s.status) {
      case "busy":
        /* 原生正在下载，忽略本次检查结果 */
        break;
      case "ok":
        if (busy()) break;
        ls(K_LAST, String(Date.now()));
        if (s.available) {
          S.latest = {
            code: String(s.latestCode || ""),
            name: String(s.latestName || ""),
            url: s.url || "",
            sha256: s.sha256 || "",
            size: s.size || 0,
            notes: s.notes || ""
          };
          S.state = "available";
          S.bubbleError = false;
          render();
        } else {
          S.state = "latest";
          S.dismissed = false;
          render();
        }
        break;
      case "downloading":
        S.state = "downloading";
        S.bubbleError = false;
        if (typeof s.progress === "number") S.progress = s.progress | 0;
        render();
        break;
      case "downloaded":
        S.state = "downloaded";
        S.progress = 100;
        render();
        break;
      case "installing":
        S.state = "installing";
        render();
        break;
      case "need-permission":
        S.state = "need-permission";
        render();
        break;
      case "error":
        S.bubbleError = (S.state === "downloading" || S.state === "downloaded" || S.state === "installing");
        S.state = "error";
        S.error = s.error || "";
        render();
        break;
    }
    renderBubble();
  };

  /* ---------------- 动作 ---------------- */

  function check(auto) {
    if (!inApp()) return;
    if (busy() || S.state === "checking") return;
    S.state = "checking";
    S.error = "";
    render();
    try { bridge().checkUpdate(!!auto); } catch (e) {
      S.state = "error";
      S.error = String(e && e.message || e);
      render();
      renderBubble();
    }
  }

  function download() {
    if (!inApp() || !S.latest || !S.latest.url) return;
    if (busy()) return;
    S.state = "downloading";
    S.progress = 0;
    S.bubbleError = false;
    S.dismissed = false;
    render();
    renderBubble();
    try {
      bridge().startUpdate(S.latest.url, S.latest.sha256 || "", S.latest.size || 0);
    } catch (e) {
      S.state = "error";
      S.error = String(e && e.message || e);
      S.bubbleError = true;
      render();
      renderBubble();
    }
  }

  /* ---------------- 底部更新气泡 ---------------- */

  var BUBBLE_ICON = '<svg viewBox="0 0 24 24"><path d="M12 4v11"/><path d="M7.5 11L12 15.5 16.5 11"/><path d="M5 19h14"/></svg>';

  function renderBubble() {
    var el = $("updBubble");
    if (!el) return;
    if (!inApp() || S.dismissed) { el.classList.remove("on"); return; }
    var st = S.state;
    var name = (S.latest && S.latest.name) || "";
    var cur = (S.cur && S.cur.name) || "";
    var html = "";

    if (st === "available" && S.latest) {
      html = '<div class="ubi">' + BUBBLE_ICON + '</div>' +
        '<div class="ubt"><b>' + T("发现新版本 v") + name + '</b>' +
        '<span>' + T("当前 v") + cur + " → v" + name + '</span></div>' +
        '<button class="ubb" data-act="update">' + T("立即更新") + '</button>' +
        '<button class="ubx" data-act="dismiss" aria-label="' + T("稍后") + '">✕</button>';
    } else if (st === "downloading") {
      html = '<div class="ubi">' + BUBBLE_ICON + '</div>' +
        '<div class="ubt"><b>' + T("正在下载更新 v") + name + '</b>' +
        '<span>' + S.progress + '%</span>' +
        '<div class="ubbar"><i style="width:' + S.progress + '%"></i></div></div>';
    } else if (st === "downloaded" || st === "installing") {
      html = '<div class="ubi">' + BUBBLE_ICON + '</div>' +
        '<div class="ubt"><b>' + T("下载完成，正在调起安装…") + '</b>' +
        '<span>v' + name + '</span></div>';
    } else if (st === "need-permission") {
      html = '<div class="ubi">' + BUBBLE_ICON + '</div>' +
        '<div class="ubt"><b>' + T("需要允许安装未知应用") + '</b>' +
        '<span>v' + name + '</span></div>' +
        '<button class="ubb" data-act="perm">' + T("去设置") + '</button>';
    } else if (st === "error" && S.bubbleError) {
      html = '<div class="ubi">' + BUBBLE_ICON + '</div>' +
        '<div class="ubt"><b>' + T("更新失败") + '</b>' +
        '<span>' + (S.error || T("未知错误")) + '</span></div>' +
        '<button class="ubb" data-act="retry">' + T("重试") + '</button>' +
        '<button class="ubx" data-act="dismiss" aria-label="' + T("稍后") + '">✕</button>';
    } else {
      el.classList.remove("on");
      return;
    }

    el.innerHTML = html;
    el.classList.add("on");
    Array.prototype.forEach.call(el.querySelectorAll("[data-act]"), function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-act");
        if (a === "dismiss") { S.dismissed = true; renderBubble(); }
        else if (a === "update") { download(); }
        else if (a === "perm") { try { bridge().openInstallPermission(); } catch (e) { /* 忽略 */ } }
        else if (a === "retry") {
          if (S.latest && S.latest.url) download(); else check(false);
        }
      });
    });
  }

  /* 每次启动自动联网检查一次；发现新版本以底部气泡提示 */
  function boot() {
    render();
    renderBubble();
    if (!inApp()) return;
    setTimeout(function () { check(true); }, 1200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.AppUpdate = { check: check, render: render, renderBubble: renderBubble, inApp: inApp };
})();
