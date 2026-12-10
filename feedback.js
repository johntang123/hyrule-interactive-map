/* 问题与建议：三个通道
 * 1) 阿里云站点（18080 / 18443）→ 同源 /api/feedback，落盘到 /var/www/hyrule-feedback/data
 * 2) 安卓壳 → http://47.96.84.212:18080/api/feedback（壳内已放开混合内容）
 * 3) 发布域（WorkBuddy 域名）→ 云数据库 feedback 表
 * 提交失败一律保留输入内容，避免用户白写。
 */
(function () {
  "use strict";

  var FB_PORT = 18080;
  var KIND = "bug";
  var KIND_NAME = { bug: "问题", idea: "建议", other: "其他" };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function toast(m) { if (typeof window.__toast === "function") window.__toast(T(m)); }
  function msg(t) { var el = $("fbMsg"); if (el) el.textContent = t; }

  function endpoint() {
    var h = location.hostname;
    if (h === "47.96.84.212") return location.origin + "/api/feedback";
    if (typeof window.NativeBridge !== "undefined") return "http://47.96.84.212:" + FB_PORT + "/api/feedback";
    return null;
  }

  function appVersion() {
    var m = document.querySelector('meta[name="app-version"]');
    return m ? (m.getAttribute("content") || "") : "";
  }

  function game() {
    return new URLSearchParams(location.search).get("game") === "totk" ? "totk" : "botw";
  }

  function envInfo() {
    var out = {
      ua: navigator.userAgent,
      platform: navigator.platform || "",
      lang: navigator.language || "",
      screen: (window.screen ? screen.width + "x" + screen.height : ""),
      view: window.innerWidth + "x" + window.innerHeight,
      native: typeof window.NativeBridge !== "undefined"
    };
    try {
      if (window.MAP && window.MAP.snapshot && window.MAP.summarize) {
        out.marked = window.MAP.summarize(window.MAP.snapshot().done).marked;
      }
    } catch (e) { /* 忽略 */ }
    return out;
  }

  function markKind(k) {
    KIND = k;
    var box = $("fbKind");
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll(".chip"), function (b) {
      b.classList.toggle("on", b.getAttribute("data-k") === k);
    });
  }

  function done(id, viaCloud) {
    $("fbBody").value = "";
    $("fbContact").value = "";
    msg(T("已提交") + (id ? (window.I18N && window.I18N.lang() !== "zh" ? ", ID " : "，编号 ") + id : "") +
      (viaCloud ? (window.I18N && window.I18N.lang() !== "zh" ? " (cloud)" : "（云端）") : "") +
      T("。感谢反馈。"));
    toast("提交成功");
  }

  async function send() {
    var bodyEl = $("fbBody");
    var body = (bodyEl.value || "").trim();
    if (body.length < 4) { msg(T("请至少填写 4 个字，便于定位问题。")); bodyEl.focus(); return; }

    var btn = $("btnFbSend");
    btn.disabled = true;
    msg(T("提交中…"));

    var payload = {
      kind: KIND,
      body: body,
      contact: ($("fbContact").value || "").trim(),
      game: game(),
      version: appVersion(),
      env: envInfo()
    };

    var ep = endpoint();
    try {
      if (ep) {
        var r = await fetch(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        var d = {};
        try { d = await r.json(); } catch (e) { /* 非 JSON */ }
        if (!r.ok || !d.ok) throw new Error(d.error || ("HTTP " + r.status));
        done(d.id, false);
      } else {
        if (!window.CloudSync || !window.CloudSync.submitFeedback) {
          throw new Error(T("当前环境未提供提交通道"));
        }
        var res = await window.CloudSync.submitFeedback(payload);
        if (!res.ok) throw new Error(res.error || "提交失败");
        done("", true);
      }
    } catch (e) {
      msg(T("提交失败：") + (e && e.message ? e.message : T("网络异常")) + T("。内容已保留，可稍后重试，或复制内容另存。"));
    } finally {
      btn.disabled = false;
    }
  }

  function open() {
    msg("");
    /* 设置面板层级更高，先收起，否则反馈面板会被压在下面 */
    var st = $("settings");
    if (st) st.classList.remove("open");
    $("fbPanel").classList.add("open");
  }

  function bind() {
    ["btnFeedback", "btnFeedbackTop"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("click", open);
    });
    var close = $("btnCloseFb");
    if (close) close.addEventListener("click", function () { $("fbPanel").classList.remove("open"); });

    var box = $("fbKind");
    if (box) {
      box.addEventListener("click", function (e) {
        var c = e.target.closest(".chip");
        if (c) markKind(c.getAttribute("data-k"));
      });
    }
    var sendBtn = $("btnFbSend");
    if (sendBtn) sendBtn.addEventListener("click", send);
    markKind(KIND);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();

  window.Feedback = { open: open };
})();
