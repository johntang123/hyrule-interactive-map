/* 在线更新：检查版本、下载 APK、调起系统安装
 * 原生能力由壳工程的 NativeBridge 提供：
 *   appVersion() -> "versionCode|versionName"
 *   checkUpdate(auto) / startUpdate(url, sha256, size) / openInstallPermission()
 * 原生通过 window.__updateState(state) 回传进度与结果。
 * 浏览器环境没有该桥，界面降级为说明 + 下载入口。
 */
(function () {
  "use strict";

  var K_AUTO = "map.update.auto";
  var K_LAST = "map.update.last";

  var S = {
    state: "idle",      /* idle | checking | latest | available | downloading | downloaded | installing | error | need-permission */
    cur: null,          /* {code, name} */
    latest: null,       /* {code, name, url, sha256, size, notes} */
    progress: 0,
    error: ""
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

  function autoOn() { return ls(K_AUTO) !== "0"; }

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
      default: return inApp() ? T("可手动检查，或在下方开启自动更新。") : T("网页版无需更新，安装 APK 后可获得自动更新。");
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
      html += '<div class="item" style="display:flex;align-items:center;justify-content:space-between">' +
        '<div class="it"><div class="in">' + T("自动检查更新") + "</div>" +
        '<div class="is">' + T("启动后静默检查；发现新版本仅提示，下载与安装由你决定") + "</div></div>" +
        '<div class="sw ' + (autoOn() ? "on" : "") + '" id="updAuto"><i></i></div>' +
        "</div>";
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

    var a = $("updAuto");
    if (a) a.addEventListener("click", function () {
      ls(K_AUTO, autoOn() ? "0" : "1");
      a.classList.toggle("on", autoOn());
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
          render();
          /* 自动检查只提示，下载与安装由用户决定 */
          if (s.auto || autoOn()) {
            toast("发现新版本 v" + (S.latest.name || "") + "，可在设置中更新");
          }
        } else {
          S.state = "latest";
          render();
        }
        break;
      case "downloading":
        S.state = "downloading";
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
        S.state = "error";
        S.error = s.error || "";
        render();
        break;
    }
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
    }
  }

  function download() {
    if (!inApp() || !S.latest || !S.latest.url) return;
    if (busy()) return;
    S.state = "downloading";
    S.progress = 0;
    render();
    try {
      bridge().startUpdate(S.latest.url, S.latest.sha256 || "", S.latest.size || 0);
    } catch (e) {
      S.state = "error";
      S.error = String(e && e.message || e);
      render();
    }
  }

  /* 启动后静默检查：自动更新开启时 6 秒后执行 */
  function boot() {
    render();
    if (!inApp() || !autoOn()) return;
    setTimeout(function () { check(true); }, 6000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.AppUpdate = { check: check, render: render, inApp: inApp };
})();
