/* 云同步：WorkBuddy 账号登录 + 进度云端保存
 * 依赖 window.MAP（app.js 暴露的快照/回填接口）与 cloud-config.js 的公开配置。
 * 仅在配置的发布域名下启用；其他环境（自建服务器、APK 内的虚拟域名）会隐藏入口，
 * 因为服务端按 Origin 精确匹配，跨域调用一律被拒。
 */
(function () {
  "use strict";

  var CFG = window.CLOUD_CONFIG || {};
  var TABLE = "map_saves";
  var LSK_LAST_LOCAL = "map.lastLocal";
  var LSK_LAST_SYNC = "map.lastSync";

  var S = {
    cloud: null,
    session: null,
    available: false,
    reason: "",
    busy: false,
    timer: 0
  };

  function byId(id) { return document.getElementById(id); }
  function toast(m) { if (typeof window.__toast === "function") window.__toast(m); }

  function fmtTime(t) {
    if (!t) return "—";
    var d = t instanceof Date ? t : new Date(t);
    if (isNaN(d.getTime())) return "—";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  /* 官方域直接用发布域名；自建部署走同源反代；其余环境不可用 */
  function endpointFor() {
    if (!CFG.endpoint) return null;
    if (location.host === CFG.appOrigin) return CFG.endpoint;
    var list = CFG.proxyHosts || [];
    if (list.indexOf(location.host) >= 0) return location.origin;
    return null;
  }

  /* 安卓壳内：WebView 注入了 NativeBridge。此处 WorkBuddy OAuth 会跳转官方登录页，
     该页面要求账号有企业归属，且回跳后容易停在外部页面，因此只保留邮箱验证码。 */
  function inNativeShell() {
    return typeof window.NativeBridge !== "undefined";
  }

  function hostAllowed() {
    return !!endpointFor();
  }

  /* ---------------- 状态渲染 ---------------- */

  function render(msg) {
    var box = byId("cloudBody");
    if (!box) return;

    var user = S.session && S.session.user ? S.session.user : null;
    var last = localStorage.getItem(LSK_LAST_SYNC);
    var head =
      '<div class="sec"><h3>云同步</h3>' +
      '<div class="item" style="display:block"><div class="is" style="line-height:1.75">' +
      "勾选进度、名称校正与绑定视频保存在云端，换设备登录同一账号即可取回。" +
      "未登录时仍按本地保存，功能不受影响。</div></div></div>";

    if (!S.available) {
      box.innerHTML = head +
        '<div class="sec"><h3>当前环境不可用</h3>' +
        '<div class="item" style="display:block"><div class="is" style="line-height:1.75">' +
        "云同步需要发布域名 <code>" + (CFG.appOrigin || "—") +
        "</code>，或已配置同源反代的自建地址。" +
        "<br>当前访问的是 <code>" + location.host + "</code>，既非发布域名，也不在反代白名单内。" +
        "<br>请使用本地的导出/导入或同步码。" +
        (S.reason ? "<br><br>原因：" + S.reason : "") +
        "</div></div></div>";
      return;
    }

    if (!user) {
      var official = location.host === CFG.appOrigin && !inNativeShell();
      var loginSec = '<div class="sec"><h3>登录</h3>' +
        '<div class="item" style="display:block"><div class="is" style="line-height:1.75">' +
        (official
          ? "使用 WorkBuddy 账号登录后开启云端保存，无需额外注册。"
          : (inNativeShell()
              ? "应用内请使用邮箱验证码登录；WorkBuddy 账号登录需在浏览器中完成，且要求账号已加入组织。"
              : "当前为自建部署，WorkBuddy 账号登录仅限发布地址；此处使用邮箱验证码登录同一账号体系。")) +
        "</div></div>";

      var wbBtn = official
        ? '<div style="padding:4px 0 8px"><button class="btn btn-primary" style="width:100%;height:40px" ' +
          'onclick="__cloudSignIn()">使用 WorkBuddy 登录</button></div>'
        : "";

      var emailForm =
        '<div class="item" style="display:block">' +
        '<div style="display:flex;margin-top:2px">' +
        '<input id="cloudEmail" type="email" inputmode="email" placeholder="邮箱地址" autocomplete="email" ' +
        'style="flex:1;min-width:0;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.14);' +
        'background:rgba(255,255,255,.05);color:inherit;padding:0 11px;font-size:13px;outline:none">' +
        '<button class="btn btn-ghost" style="flex:0 0 auto;min-width:0;width:98px;height:38px;margin-left:8px;font-size:12px" ' +
        'onclick="__cloudSendCode()">发验证码</button>' +
        "</div>" +
        '<div id="cloudCodeRow" style="display:none;margin-top:8px">' +
        '<input id="cloudCode" type="text" inputmode="numeric" placeholder="邮箱收到的验证码" autocomplete="one-time-code" ' +
        'style="flex:1;min-width:0;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.14);' +
        'background:rgba(255,255,255,.05);color:inherit;padding:0 11px;font-size:13px;outline:none">' +
        '<button class="btn btn-primary" style="flex:0 0 auto;min-width:0;width:80px;height:38px;margin-left:8px;font-size:12px" ' +
        'onclick="__cloudVerifyCode()">登录</button>' +
        "</div>" +
        '<div id="cloudEmailMsg" class="mini" style="text-align:left;padding:8px 2px 2px;line-height:1.7">' +
        (official ? "也可使用邮箱验证码登录。" : "") +
        "</div></div></div>";

      box.innerHTML = head + loginSec + wbBtn + emailForm +
        '<div class="mini" style="text-align:left;padding:2px 4px 10px;line-height:1.7">' +
        (msg || "") + "</div>";
      return;
    }

    var name = user.name || user.email || "已登录用户";
    box.innerHTML = head +
      '<div class="sec"><h3>账号</h3>' +
      '<div class="item"><div class="it"><div class="in">' + name + "</div>" +
      '<div class="is">上次同步：' + fmtTime(last) + "</div></div></div>" +
      '<div class="item"><div class="it"><div class="in">自动同步</div>' +
      '<div class="is">勾选变化后约 3 秒上传，页面重新打开时自动对齐</div></div></div>' +
      '<div class="acts" style="margin-top:10px">' +
      '<button class="btn btn-primary" onclick="__cloudPush()">立即上传</button>' +
      '<button class="btn btn-ghost" onclick="__cloudPull()">从云端恢复</button>' +
      "</div>" +
      '<div class="acts" style="margin-top:8px">' +
      '<button class="btn btn-ghost" onclick="__cloudSignOut()">退出登录</button>' +
      "</div>" +
      '<div class="mini" style="text-align:left;padding:10px 4px;line-height:1.7">' +
      (msg || "「从云端恢复」会用云端记录覆盖当前设备，请确认后再执行。") +
      "</div></div>";
  }

  /* ---------------- 数据读写 ---------------- */

  async function pull() {
    var r = await S.cloud.database.from(TABLE).select("done,names,links,updated_at").maybeSingle();
    if (r.error) throw r.error;
    return r.data;
  }

  async function push(silent) {
    if (!S.session) return false;
    var snap = window.MAP && window.MAP.snapshot ? window.MAP.snapshot() : null;
    if (!snap) return false;

    S.busy = true;
    var name = S.session.user && S.session.user.name ? S.session.user.name : null;
    var r = await S.cloud.database.from(TABLE).upsert({
      done: snap.done || {},
      names: snap.names || {},
      links: snap.links || {},
      owner_name: name,
      updated_at: new Date().toISOString()
    }, { onConflict: "owner_id" }).select();

    S.busy = false;

    if (r.error) {
      if (!silent) toast("上传失败：" + r.error.message);
      return false;
    }
    localStorage.setItem(LSK_LAST_SYNC, new Date().toISOString());
    if (!silent) { toast("已上传到云端"); render(); }
    return true;
  }

  async function applyRemote(remote) {
    if (!window.MAP || !window.MAP.applyRemote) return;
    window.MAP.applyRemote(remote);
    localStorage.setItem(LSK_LAST_SYNC, new Date().toISOString());
  }

  async function initialSync() {
    try {
      var remote = await pull();
      var localTs = +(localStorage.getItem(LSK_LAST_LOCAL) || 0);
      if (!remote) { await push(true); render(); return; }
      var rt = new Date(remote.updated_at).getTime();
      if (rt > localTs) { await applyRemote(remote); toast("已从云端恢复进度"); }
      else { await push(true); }
      render();
    } catch (e) {
      render("同步失败：" + (e && e.message ? e.message : "未知错误"));
    }
  }

  /* ---------------- 登录 ---------------- */

  async function handleCallback() {
    var url = new URL(location.href);
    if (!url.searchParams.has("code") && !url.searchParams.has("error")) return;
    var provider = url.searchParams.get("provider");
    if (provider !== "workbuddy") return;
    var fn = S.cloud.auth.handleWorkBuddyCallback;
    if (typeof fn !== "function") { toast("SDK 缺少回调处理能力，请刷新重试"); return; }
    var res = await fn.call(S.cloud.auth);
    if (res.error) { toast("登录失败：" + res.error.message); return; }
    if (res.data) {
      ["code", "state", "provider"].forEach(function (k) { url.searchParams.delete(k); });
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }

  async function refreshSession() {
    var r = await S.cloud.auth.getSession();
    S.session = r.error ? null : r.data;
  }

  window.__cloudSignIn = async function () {
    if (!S.available) return;
    var back = new URL(location.href);
    ["code", "state", "provider"].forEach(function (k) { back.searchParams.delete(k); });
    var r = await S.cloud.auth.signInWithOAuth({
      provider: "workbuddy",
      redirectTo: back.toString()
    });
    if (r.error) { render("登录失败：" + r.error.message); return; }
    location.assign(r.data.url);
  };

  window.__cloudSignOut = async function () {
    try { await S.cloud.auth.signOut(); } catch (e) { /* 忽略 */ }
    S.session = null;
    render("已退出登录，进度仍保存在本机。");
  };

  window.__cloudPush = async function () {
    var ok = await push(false);
    if (!ok) toast("上传失败，请检查网络后重试");
  };

  window.__cloudPull = async function () {
    try {
      var remote = await pull();
      if (!remote) { toast("云端暂无记录"); return; }
      await applyRemote(remote);
      toast("已用云端记录覆盖本机");
      render();
    } catch (e) { toast("读取失败：" + (e && e.message ? e.message : "未知错误")); }
  };

  /* ---------------- 邮箱验证码（自建部署可用，不依赖 OAuth 回跳） ---------------- */

  function setEmailMsg(t) {
    var el = byId("cloudEmailMsg");
    if (el) el.textContent = t;
  }

  window.__cloudSendCode = async function () {
    var el = byId("cloudEmail");
    var email = el ? el.value.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setEmailMsg("请输入有效的邮箱地址"); return; }
    setEmailMsg("发送中…");
    var r = await S.cloud.auth.signInWithOtp({ email: email });
    if (r.error) { setEmailMsg("发送失败：" + r.error.message); return; }
    S.challenge = r.data;
    var row = byId("cloudCodeRow");
    if (row) row.style.display = "flex";
    setEmailMsg("验证码已发送，请查收邮箱（若未收到请检查垃圾箱）");
  };

  window.__cloudVerifyCode = async function () {
    var el = byId("cloudCode");
    var code = el ? el.value.trim() : "";
    if (!code) { setEmailMsg("请输入收到的验证码"); return; }
    if (!S.challenge || !S.challenge.verify) { setEmailMsg("验证码已失效，请重新发送"); return; }
    setEmailMsg("验证中…");
    var r = await S.challenge.verify({ token: code });
    if (r.error) { setEmailMsg("验证失败：" + r.error.message); return; }
    S.challenge = null;
    await refreshSession();
    render();
    if (S.session) await initialSync();
    toast("已登录");
  };

  /* 本地变更 → 防抖上传 */
  function onLocalChange() {
    if (!S.available || !S.session) return;
    clearTimeout(S.timer);
    S.timer = setTimeout(function () { push(true); }, 3000);
  }

  /* ---------------- 启动 ---------------- */

  function bindUI() {
    var btn = byId("btnCloud");
    var panel = byId("cloudPanel");
    var close = byId("btnCloseCloud");
    if (btn && panel) {
      btn.addEventListener("click", function () { render(); panel.classList.add("open"); });
    }
    if (close && panel) {
      close.addEventListener("click", function () { panel.classList.remove("open"); });
    }
  }

  async function boot() {
    bindUI();
    if (!hostAllowed()) {
      S.available = false;
      S.reason = "";
      render();
      return;
    }
    if (typeof WorkBuddyCloud === "undefined" || !WorkBuddyCloud.createWorkBuddyCloud) {
      S.available = false;
      S.reason = "SDK 未加载（网络受限或 CDN 不可达）";
      render();
      return;
    }
    try {
      S.cloud = WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: endpointFor(),
        oauthRelayBaseUrl: CFG.oauthRelayBaseUrl,
        publishableKey: CFG.publishableKey
      });
      S.available = true;
    } catch (e) {
      S.available = false;
      S.reason = "初始化失败：" + (e && e.message ? e.message : "");
      render();
      return;
    }

    await handleCallback();
    await refreshSession();
    render();
    if (S.session) await initialSync();
  }

  window.CloudSync = { onLocalChange: onLocalChange, boot: boot, render: render };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { boot(); });
  } else {
    boot();
  }
})();
