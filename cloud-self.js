/* 自建云存档（阿里云 SQLite）与存储位置切换
 * 与 cloud-sync.js（WorkBuddy 官方云）并存，用户可在「云同步」面板里选择存储位置：
 *   阿里云（默认，自建 SQLite）/ WorkBuddy 云 / 自定义服务器
 * 自建云以「同步口令」鉴权：口令经服务端 PBKDF2 派生为存档键，服务端不保存明文。
 */
(function () {
  "use strict";

  var K_PROVIDER = "map.cloud.provider";
  var K_URL = "map.cloud.url";
  var K_PASS = "map.cloud.pass";
  var K_AUTO = "map.cloud.auto";
  var K_VER = "map.cloud.ver";
  var K_LAST = "map.cloud.lastSync";

  var DEFAULT_HOST = "47.96.84.212:18080";
  var OFFICIAL = "http://47.96.84.212:18080";

  var S = { busy: false, status: null, timer: 0, autoTimer: 0, wizard: false, cmd: "" };

  function $(id) { return document.getElementById(id); }
  function T(x) { return window.I18N ? window.I18N.t(x) : x; }
  function toast(m) { if (typeof window.__toast === "function") window.__toast(T(m)); }
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) { /* 忽略 */ }
  }

  function provider() {
    var v = ls(K_PROVIDER);
    if (v) return v;
    /* 发布域为 HTTPS，无法直连 HTTP 自建服务器；该域默认沿用 WorkBuddy 云 */
    return /workbuddy\.host$/.test(location.hostname) ? "workbuddy" : "aliyun";
  }
  function pass() { return ls(K_PASS) || ""; }
  function autoOn() { return ls(K_AUTO) === "1"; }

  /* 自建站点同源优先；其它环境（APK、发布域）指向阿里云地址 */
  function aliyunBase() {
    if (location.hostname === "47.96.84.212") return location.origin;
    return "http://" + DEFAULT_HOST;
  }

  function base() {
    var p = provider();
    if (p === "custom") {
      var u = (ls(K_URL) || "").trim().replace(/\/+$/, "");
      return u || "";
    }
    return aliyunBase();
  }

  function mixedBlocked(b) {
    return location.protocol === "https:" && b.indexOf("http://") === 0;
  }

  function api(name) { return base() + "/api/sync/" + name; }

  async function call(name, body) {
    var b = base();
    if (!b) throw new Error(T("请先填写服务器地址"));
    if (mixedBlocked(b)) {
      throw new Error(T("当前页面为 HTTPS，浏览器会拦截对 HTTP 服务器的请求；请改用 APK 或访问自建站点"));
    }
    var r = await fetch(api(name), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    var d = {};
    try { d = await r.json(); } catch (e) { /* 非 JSON */ }
    if (r.status === 409 && d.conflict) return d;
    if (!r.ok || d.ok === false) throw new Error(d.error || ("HTTP " + r.status));
    return d;
  }

  function fmtTime(t) {
    if (!t) return "—";
    var d = new Date(t * 1000);
    if (isNaN(d.getTime())) return "—";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function sizeText(n) {
    if (!n) return "0 B";
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    return (n / 1048576).toFixed(2) + " MB";
  }

  /* ---------------- 界面 ---------------- */

  function chip(p, label) {
    return '<button class="chip ' + (provider() === p ? "on" : "") + '" data-prov="' + p + '">' + T(label) + "</button>";
  }

  function render(msg) {
    var box = $("scBody");
    if (!box) return;
    var p = provider();
    var hasPass = pass().length >= 6;
    var st = S.status;
    var html = "";

    html += '<div class="sec"><h3>' + T("存储位置") + "</h3>" +
      '<div class="item" style="display:block"><div class="is" style="line-height:1.7">' +
      T("阿里云为自建 SQLite 存储，无需账号；WorkBuddy 云沿用原有账号体系；自定义可指向自建实例。") +
      "</div></div>" +
      '<div style="display:flex;gap:6px;padding:6px 4px 10px;flex-wrap:wrap">' +
      chip("aliyun", "阿里云") + chip("workbuddy", "WorkBuddy 云") + chip("custom", "自定义") +
      "</div></div>";

    if (p === "custom") {
      html += '<div class="sec"><h3>' + T("服务器地址") + "</h3>" +
        '<div class="item" style="display:block">' +
        '<input id="scUrl" type="url" inputmode="url" placeholder="https://sync.example.com" value="' +
        (ls(K_URL) || "").replace(/"/g, "&quot;") + '" ' +
        'style="width:100%;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.14);' +
        'background:rgba(255,255,255,.05);color:inherit;padding:0 11px;font-size:13px;outline:none">' +
        '<div style="display:flex;gap:8px;margin-top:8px">' +
        '<button class="btn btn-ghost" id="scProbe" style="flex:1;height:36px;font-size:12px">' + T("检测连通") + "</button>" +
        '<button class="btn btn-ghost" id="scDeploy" style="flex:1;height:36px;font-size:12px">' + T(S.wizard ? "收起部署" : "一键部署") + "</button>" +
        "</div>" +
        '<div class="mini" id="scProbeMsg" style="text-align:left;padding:8px 2px 0;line-height:1.6"></div>' +
        "</div></div>";
    }

    if (p !== "workbuddy") {
      html += '<div class="sec"><h3>' + T("同步口令") + "</h3>" +
        '<div class="item" style="display:block"><div class="is" style="line-height:1.7">' +
        T("口令用于区分云端存档，至少 6 位。换设备输入同一口令即可取回；口令丢失无法找回。") +
        "</div></div>" +
        '<div class="item" style="display:block">' +
        '<div style="display:flex;margin-top:2px">' +
        '<input id="scPass" type="password" placeholder="' + T("同步口令") + '" value="' +
        pass().replace(/"/g, "&quot;") + '" autocomplete="off" ' +
        'style="flex:1;min-width:0;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.14);' +
        'background:rgba(255,255,255,.05);color:inherit;padding:0 11px;font-size:13px;outline:none">' +
        '<button class="btn btn-ghost" style="flex:0 0 auto;min-width:0;width:86px;height:38px;margin-left:8px;font-size:12px" ' +
        'id="scSavePass">' + T("保存") + "</button>" +
        "</div></div>" +
        '<div class="item" style="display:block;margin-top:6px"><div class="is" id="scStatus" style="line-height:1.8">' +
        statusLine(hasPass) + "</div></div>" +
        '<div class="acts" style="margin-top:8px;display:flex;gap:8px">' +
        '<button class="btn btn-primary" id="scPush" style="flex:1">' + T("上传到云") + "</button>" +
        '<button class="btn btn-ghost" id="scPull" style="flex:1">' + T("从云下载") + "</button>" +
        "</div>" +
        '<div class="item" style="display:flex;align-items:center;justify-content:space-between;margin-top:10px">' +
        '<div class="it"><div class="in">' + T("自动同步") + "</div>" +
        '<div class="is">' + T("本机改动后 6 秒内自动上传；打开面板时自动比对版本") + "</div></div>" +
        '<div class="sw ' + (autoOn() ? "on" : "") + '" id="scAuto"></div>' +
        "</div>" +
        "</div>";
    } else {
      html += '<div class="sec"><h3>' + T("WorkBuddy 云") + "</h3>" +
        '<div class="item" style="display:block"><div class="is" style="line-height:1.75">' +
        T("沿用原有账号体系：登录后自动上传，换设备登录同一账号即可取回。") + "</div></div>" +
        '<div style="padding:4px 0 8px"><button class="btn btn-primary" id="scOpenWb" style="width:100%;height:40px">' +
        T("打开 WorkBuddy 云同步") + "</button></div>" +
        "</div>";
    }

    /* 切换位置的通用说明 */
    html += '<div class="sec"><div class="mini" style="text-align:left;padding:0 4px;line-height:1.7">' +
      T("存储位置可随时切换；切换只改变云端去向，本机进度不受影响。已上传的旧存档不会自动迁移，需在新位置重新上传。") +
      "</div></div>";

    if (S.wizard && p === "custom") html += wizardHtml();

    if (p !== "workbuddy" && mixedBlocked(base())) {
      html += '<div class="sec"><div class="item" style="display:block"><div class="is" style="line-height:1.7;color:#ffb04a">' +
        T("当前页面为 HTTPS，浏览器会拦截对 HTTP 服务器的请求；请改用 APK 或访问自建站点") + "</div></div></div>";
    }

    if (msg) {
      html += '<div class="sec"><div class="mini" style="text-align:left;padding:0 4px;line-height:1.7">' + msg + "</div></div>";
    }

    box.innerHTML = html;
    bind();
    if (p !== "workbuddy" && hasPass) refreshStatus();
  }

  var W = { host: "", user: "root", sshPort: "22", pwd: "", scheme: "https", webPort: "18443", domain: "", le: false };

  function wfield(id, label, val, ph, type) {
    return '<div class="item" style="display:block;margin-top:8px">' +
      '<div class="is" style="margin-bottom:4px">' + T(label) + "</div>" +
      '<input id="' + id + '" type="' + (type || "text") + '" placeholder="' + ph + '" value="' +
      String(val || "").replace(/"/g, "&quot;") + '" ' +
      'style="width:100%;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.14);' +
      'background:rgba(255,255,255,.05);color:inherit;padding:0 11px;font-size:13px;outline:none">' +
      "</div>";
  }

  function wizardHtml() {
    var h = '<div class="sec"><h3>' + T("一键部署自建服务") + "</h3>" +
      '<div class="item" style="display:block"><div class="is" style="line-height:1.7">' +
      T("填写服务器信息后生成一条安装命令。命令在本机终端执行，不经过任何第三方；SSH 密码不会上传。") +
      "</div></div>" +
      wfield("dwHost", "服务器地址（IP 或域名）", W.host, "192.0.2.10 或 sync.example.com") +
      wfield("dwUser", "SSH 用户名", W.user, "root") +
      wfield("dwSshPort", "SSH 端口", W.sshPort, "22") +
      wfield("dwPwd", "SSH 密码（可选，留空则执行时输入）", W.pwd, "可选", "password") +
      '<div class="item" style="display:block;margin-top:10px"><div class="is" style="margin-bottom:4px">' + T("对外协议") + "</div>" +
      '<div class="seg" id="dwScheme" style="display:flex;gap:6px">' +
      '<button data-s="http" class="' + (W.scheme === "http" ? "on" : "") + '">HTTP</button>' +
      '<button data-s="https" class="' + (W.scheme === "https" ? "on" : "") + '">HTTPS</button>' +
      "</div></div>" +
      wfield("dwPort", "对外端口", W.webPort, "18080 / 18443") +
      wfield("dwDomain", "域名（HTTPS 建议填写）", W.domain, "sync.example.com") +
      '<div id="dwCertRow" style="display:' + (W.scheme === "https" ? "flex" : "none") + ';align-items:center;justify-content:space-between;margin-top:10px">' +
      '<div class="it"><div class="in">' + T("申请 Let's Encrypt 免费证书") + "</div>" +
      '<div class="is">' + T("需域名已解析到该服务器、80 端口可达；失败自动退回自签证书") + "</div></div>" +
      '<div class="sw ' + (W.le ? "on" : "") + '" id="dwLe"><i></i></div></div>' +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
      '<button class="btn btn-primary" id="dwGen" style="flex:1;height:38px">' + T("生成安装命令") + "</button>" +
      "</div>" +
      '<div id="dwOut" style="display:' + (S.cmd ? "block" : "none") + ';margin-top:10px">' +
      '<textarea id="dwCmd" readonly style="width:100%;height:112px;border-radius:10px;border:1px solid rgba(255,255,255,.14);' +
      'background:rgba(0,0,0,.35);color:#bfe9ff;font-family:ui-monospace,monospace;font-size:11px;line-height:1.6;padding:9px">' +
      (S.cmd || "").replace(/</g, "&lt;") + "</textarea>" +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
      '<button class="btn btn-ghost" id="dwCopy" style="flex:1;height:36px;font-size:12px">' + T("复制命令") + "</button>" +
      '<button class="btn btn-ghost" id="dwProbe" style="flex:1;height:36px;font-size:12px">' + T("部署后检测") + "</button>" +
      "</div>" +
      '<div class="mini" style="text-align:left;padding:8px 2px 0;line-height:1.7">' +
      T("在电脑终端执行命令（Windows 用 PowerShell，macOS / Linux 用终端）。脚本会自动安装 nginx 与 Python、注册系统服务、放行端口并自检。") +
      "</div></div>" +
      "</div>";
    return h;
  }

  function buildCmd() {
    var host = (W.host || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!host) { toast("请填写服务器地址"); return ""; }
    if (!W.user) { toast("请填写 SSH 用户名"); return ""; }
    var scheme = W.scheme;
    var port = (W.webPort || (scheme === "https" ? "18443" : "18080")).trim();
    var args = "--scheme " + scheme + " --port " + port;
    if (W.domain) args += " --domain " + W.domain;
    if (scheme === "https" && W.le && W.domain) args += " --letsencrypt";
    /* 安装脚本固定从官方站点取，避免用户填的地址本身尚未部署 */
    var script = OFFICIAL + "/deploy/install.sh";
    var inner = "curl -fsSL " + script + " | sudo bash -s -- " + args;
    var ssh = "ssh -p " + (W.sshPort || "22") + " " + W.user + "@" + host + " \"" + inner + "\"";
    if (W.pwd) return "sshpass -p '" + W.pwd.replace(/'/g, "'\\''") + "' " + ssh;
    return ssh;
  }

  function wizardBind() {
    if (!S.wizard) return;
    var g = function (id) { return $(id); };
    ["dwHost:host", "dwUser:user", "dwSshPort:sshPort", "dwPwd:pwd", "dwPort:webPort", "dwDomain:domain"].forEach(function (pair) {
      var pair2 = pair.split(":"), el = g(pair2[0]);
      if (el) el.addEventListener("input", function () { W[pair2[1]] = el.value; });
    });
    var seg = g("dwScheme");
    if (seg) Array.prototype.forEach.call(seg.querySelectorAll("[data-s]"), function (b) {
      b.addEventListener("click", function () {
        W.scheme = b.getAttribute("data-s");
        if (!W.webPort || W.webPort === "18080" || W.webPort === "18443") W.webPort = W.scheme === "https" ? "18443" : "18080";
        render();
      });
    });
    var sw = g("dwLe");
    if (sw) sw.addEventListener("click", function () { W.le = !W.le; sw.classList.toggle("on", W.le); });
    var gen = g("dwGen");
    if (gen) gen.addEventListener("click", function () {
      S.cmd = buildCmd();
      if (!S.cmd) return;
      render();
      toast("命令已生成");
    });
    var cp = g("dwCopy");
    if (cp) cp.addEventListener("click", copyCmd);
    var pb = g("dwProbe");
    if (pb) pb.addEventListener("click", function () {
      var el = $("scUrl");
      if (el && W.host) {
        el.value = W.scheme + "://" + W.host.replace(/^https?:\/\//, "").replace(/\/.*$/, "") + ":" + (W.webPort || "18080");
        ls(K_URL, el.value);
        toast("地址已填入");
      }
      S.wizard = false;
      render();
    });
  }

  function copyCmd() {
    var ta = $("dwCmd");
    if (!ta) return;
    ta.select();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(function () { toast("命令已复制"); },
          function () { document.execCommand("copy"); toast("命令已复制"); });
        return;
      }
      document.execCommand("copy");
      toast("命令已复制");
    } catch (e) { toast("复制失败，请长按选择"); }
  }

  function statusLine(hasPass) {
    if (!hasPass) return T("尚未设置口令，设置后才能上传或下载。");
    var st = S.status;
    if (!st) return T("正在查询云端状态…");
    if (!st.exists) return T("云端暂无该口令的存档。");
    var ver = "v" + st.ver, cnt = (st.count || 0) + " " + T("项");
    return T("云端存档：") + ver + " · " + fmtTime(st.updated) + " · " + cnt + " · " + sizeText(st.size);
  }

  async function refreshStatus() {
    if (!pass()) return;
    try {
      var d = await call("status", { pass: pass() });
      S.status = d;
      var el = $("scStatus");
      if (el) el.textContent = statusLine(true);
    } catch (e) {
      S.status = null;
      var el2 = $("scStatus");
      if (el2) el2.textContent = T("状态查询失败：") + e.message;
    }
  }

  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll("#scBody [data-prov]"), function (b) {
      b.addEventListener("click", function () {
        ls(K_PROVIDER, b.getAttribute("data-prov"));
        S.status = null;
        render();
      });
    });

    var sp = $("scSavePass");
    if (sp) sp.addEventListener("click", function () {
      var v = ($("scPass").value || "").trim();
      if (v.length < 6) { toast("口令至少 6 位"); return; }
      ls(K_PASS, v);
      ls(K_VER, "0");
      S.status = null;
      toast("口令已保存");
      render();
    });

    var probe = $("scProbe");
    if (probe) probe.addEventListener("click", probeServer);

    var urlEl = $("scUrl");
    if (urlEl) urlEl.addEventListener("change", function () {
      ls(K_URL, urlEl.value.trim().replace(/\/+$/, ""));
      S.status = null;
      render();
    });

    var dp = $("scDeploy");
    if (dp) dp.addEventListener("click", function () { S.wizard = !S.wizard; render(); });
    wizardBind();

    var pushBtn = $("scPush");
    if (pushBtn) pushBtn.addEventListener("click", function () { push(false); });

    var pullBtn = $("scPull");
    if (pullBtn) pullBtn.addEventListener("click", function () { pull(false); });

    var wb = $("scOpenWb");
    if (wb) wb.addEventListener("click", openWorkBuddy);

    var auto = $("scAuto");
    if (auto) auto.addEventListener("click", function () {
      var next = autoOn() ? "0" : "1";
      ls(K_AUTO, next);
      auto.classList.toggle("on", next === "1");
      if (next === "1") scheduleAuto(0);
    });
  }

  function probeServer() {
    var msg = $("scProbeMsg");
    var u = (($("scUrl") && $("scUrl").value) || "").trim().replace(/\/+$/, "");
    if (!u) { if (msg) msg.textContent = T("请先填写服务器地址"); return; }
    if (msg) msg.textContent = T("正在检测…");
    fetch(u + "/api/sync/ping", { method: "GET" })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var ok = t.indexOf("hyrule-sync") >= 0;
        if (msg) msg.innerHTML = ok
          ? '<span style="color:#4ce0a8">OK ' + T("接口正常，可作为云存储地址") + "</span>"
          : '<span style="color:#ffb04a">' + T("已连通，但返回内容不是本服务；请确认地址指向安装脚本所在站点") + "</span>";
      })
      .catch(function (e) {
        if (msg) msg.innerHTML = '<span style="color:#ff6b8a">X ' +
          T("无法访问：") + (e && e.message ? e.message : "") + "</span>" +
          '<div style="margin-top:4px">' + T("常见原因：未部署、端口未放行、HTTPS 页面访问 HTTP 地址被浏览器拦截。") + "</div>";
      });
  }

  /* ---------------- 同步动作 ---------------- */

  async function push(overwrite) {
    if (S.busy) return;
    if (pass().length < 6) { toast("请先设置同步口令"); return; }
    S.busy = true;
    var btn = $("scPush");
    if (btn) btn.disabled = true;
    try {
      var snap = window.MAP.snapshot();
      var baseVer = overwrite === true ? -1 : parseInt(ls(K_VER) || "0", 10);
      var d = await call("push", { pass: pass(), data: snap, baseVer: baseVer });
      if (d.conflict) {
        S.busy = false;
        if (btn) btn.disabled = false;
        var ok = window.confirm(T("云端存档已被其它设备更新（") + fmtTime(d.updated) + T("），是否用本机覆盖？"));
        if (ok) return push(true);
        return;
      }
      ls(K_VER, String(d.ver));
      ls(K_LAST, String(Date.now()));
      S.status = { ok: true, exists: true, ver: d.ver, updated: d.updated, size: 0 };
      await refreshStatus();
      toast("已上传");
      renderLast();
    } catch (e) {
      toast((overwrite ? T("上传失败：") : T("上传失败：")) + e.message);
    } finally {
      S.busy = false;
      if (btn) btn.disabled = false;
    }
  }

  async function pull(silent) {
    if (S.busy) return;
    if (pass().length < 6) { toast("请先设置同步口令"); return; }
    S.busy = true;
    var btn = $("scPull");
    if (btn) btn.disabled = true;
    try {
      var d = await call("pull", { pass: pass() });
      if (!d.exists) { toast("云端暂无存档"); return; }
      window.MAP.applyRemote(d.data);
      ls(K_VER, String(d.ver));
      ls(K_LAST, String(Date.now()));
      S.status = { ok: true, exists: true, ver: d.ver, updated: d.updated, size: 0 };
      await refreshStatus();
      if (!silent) toast("已从云端下载");
    } catch (e) {
      toast(T("下载失败：") + e.message);
    } finally {
      S.busy = false;
      if (btn) btn.disabled = false;
    }
  }

  function renderLast() {
    var el = $("scStatus");
    if (el) el.textContent = statusLine(pass().length >= 6);
  }

  function scheduleAuto(delay) {
    if (!autoOn() || pass().length < 6) return;
    clearTimeout(S.autoTimer);
    S.autoTimer = setTimeout(function () { push(false); }, delay === undefined ? 6000 : delay);
  }

  /* ---------------- 打开面板 ---------------- */

  function open() {
    try {
      ["settings", "cloudPanel", "drawer", "sheet", "ratePanel"].forEach(function (id) {
        var el = $(id);
        if (el) el.classList.remove("open");
      });
      render();
      var p = $("selfCloud");
      if (!p) { toast("云存储面板未加载"); return; }
      p.classList.add("open");
      syncSettingsRow();
    } catch (e) {
      toast("云存储面板异常：" + (e && e.message ? e.message : e));
    }
  }

  function openWorkBuddy() {
    var pnl = $("cloudPanel");
    try {
      if (window.CloudSync && typeof window.CloudSync.render === "function") window.CloudSync.render();
    } catch (e) { /* 忽略 */ }
    var self = $("selfCloud");
    if (self) self.classList.remove("open");
    if (pnl) pnl.classList.add("open");
    syncSettingsRow();
  }

  /* 设置页「存储位置」行的文字 */
  function provLabel() {
    var p = provider();
    return p === "workbuddy" ? T("WorkBuddy 云") : (p === "custom" ? T("自定义") : T("阿里云"));
  }

  function syncSettingsRow() {
    var el = $("cloudProvText");
    if (el) el.textContent = provLabel() + (provider() === "custom" && ls(K_URL) ? " · " + ls(K_URL) : "");
  }

  function close() {
    var el = $("selfCloud");
    if (el) el.classList.remove("open");
  }

  /* 云图标入口由 cloud-sync.js 委派到本模块（见 SelfCloud.provider） */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      var c = $("scClose");
      if (c) c.addEventListener("click", close);
      var sp = $("btnCloudProv");
      if (sp) sp.addEventListener("click", open);
      syncSettingsRow();
      /* 本地改动后自动上传 */
      if (window.CloudSync && typeof window.CloudSync.onLocalChange === "function") {
        var orig = window.CloudSync.onLocalChange;
        window.CloudSync.onLocalChange = function () {
          orig.apply(null, arguments);
          if (provider() !== "workbuddy") scheduleAuto();
        };
      }
    });
  } else {
    var c2 = $("scClose");
    if (c2) c2.addEventListener("click", close);
  }

  window.SelfCloud = { open: open, provider: provider, push: function () { return push(false); }, pull: function () { return pull(false); } };

  /* ?cloud=1 直接打开面板，便于排查与分享 */
  try {
    if (new URLSearchParams(location.search).get("cloud") === "1") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", open);
      else open();
    }
  } catch (e) { /* 忽略 */ }
})();
