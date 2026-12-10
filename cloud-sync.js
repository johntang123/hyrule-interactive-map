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
    timer: 0,
    pending: null   /* 首登或换设备时，云端与本机不一致，等待用户选择 */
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

  /* ---------------- 存档概况 ---------------- */

  function countKeys(o) {
    if (!o) return 0;
    return Object.keys(o).filter(function (k) { return o[k]; }).length;
  }

  function summarize(done) {
    if (window.MAP && window.MAP.summarize) return window.MAP.summarize(done || {});
    return { marked: countKeys(done), known: 0, other: 0, total: 0, parts: [] };
  }

  /* 一行式进度描述：已标记 N / 总数 · 神庙 x · 呀哈哈 y … */
  function sumLine(sm, names, links) {
    var bits = [];
    (sm.parts || []).slice(0, 3).forEach(function (p) { bits.push(p.name + " " + p.n); });
    if (sm.other) bits.push("其他 " + sm.other);
    var line = "已标记 " + sm.marked + (sm.total ? " / " + sm.total : "");
    if (bits.length) line += " · " + bits.join(" · ");
    if (names) line += " · 名称校正 " + names;
    if (links) line += " · 绑定视频 " + links;
    return line;
  }

  var LSK_BACKUP = "map.backups";

  /* 覆盖前留底：被替换的一份存入本机，最多保留 3 份 */
  function keepBackup(kind, data) {
    try {
      var list = JSON.parse(localStorage.getItem(LSK_BACKUP) || "[]");
      list.unshift({ kind: kind, at: new Date().toISOString(), data: data || {} });
      localStorage.setItem(LSK_BACKUP, JSON.stringify(list.slice(0, 3)));
    } catch (e) { /* 容量不足则放弃留底 */ }
  }

  function readBackups() {
    try { return JSON.parse(localStorage.getItem(LSK_BACKUP) || "[]"); } catch (e) { return []; }
  }

  function sameSave(a, b) {
    if (!a || !b) return false;
    var ka = Object.keys(a.done || {}).filter(function (k) { return a.done[k]; }).sort().join(",");
    var kb = Object.keys(b.done || {}).filter(function (k) { return b.done[k]; }).sort().join(",");
    if (ka !== kb) return false;
    var na = Object.keys(a.names || {}).sort().join(",");
    var nb = Object.keys(b.names || {}).sort().join(",");
    if (na !== nb) return false;
    var la = Object.keys(a.links || {}).sort().join(",");
    var lb = Object.keys(b.links || {}).sort().join(",");
    return la === lb;
  }

  function backupsHtml() {
    var bs = readBackups();
    if (!bs.length) return "";
    var h = '<div class="sec"><h3>本机备份</h3>' +
      '<div class="item" style="display:block"><div class="is" style="line-height:1.7">' +
      "覆盖操作前自动留底，最多保留 3 份。恢复只写本机，不上传。</div></div>";
    bs.forEach(function (b, i) {
      var sm = summarize((b.data || {}).done);
      h += '<div class="item"><div class="it"><div class="in">' + b.kind + "</div>" +
        '<div class="is">' + sumLine(sm, 0, 0) + " · " + fmtTime(b.at) + "</div></div>" +
        '<button class="btn btn-ghost" style="flex:0 0 auto;min-width:0;height:30px;font-size:11.5px;padding:0 10px" ' +
        'onclick="__cloudRestoreBackup(' + i + ')">恢复</button></div>';
    });
    return h + "</div>";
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

    /* 有未决冲突时，先让用户选存档，不展示会误覆盖的快捷按钮 */
    if (S.pending) {
      var p = S.pending;
      box.innerHTML = head +
        '<div class="sec"><h3>选择存档</h3>' +
        '<div class="item" style="display:block"><div class="is" style="line-height:1.75">' +
        "本机与云端的进度不一致。<b>在你选择之前不会上传任何内容</b>，云端存档不会被自动覆盖。" +
        "</div></div>" +
        '<div class="item"><div class="it"><div class="in">云端存档</div>' +
        '<div class="is">' + sumLine(p.remoteSum, countKeys(p.remote.names), countKeys(p.remote.links)) + "</div>" +
        '<div class="is" style="opacity:.72">更新于 ' + fmtTime(p.remote.updated_at) + "</div></div></div>" +
        '<div class="item"><div class="it"><div class="in">本机存档</div>' +
        '<div class="is">' + sumLine(p.localSum, p.localNames, p.localLinks) + "</div>" +
        '<div class="is" style="opacity:.72">最后修改 ' + fmtTime(p.localTs) + "</div></div></div>" +
        '<div class="acts" style="margin-top:10px">' +
        '<button class="btn btn-primary" onclick="__cloudUseRemote()">使用云端存档</button>' +
        '<button class="btn btn-ghost" onclick="__cloudUseLocal()">使用本机存档</button>' +
        "</div>" +
        '<div class="mini" style="text-align:left;padding:10px 4px;line-height:1.7">' +
        "使用云端：以云端进度覆盖本机。<br>使用本机：以本机进度覆盖云端。<br>" +
        "两种选择都会替换另一方；被替换的一份会自动留在下方「本机备份」。" +
        (msg ? "<br>" + msg : "") +
        "</div>" + backupsHtml() + "</div>";
      return;
    }

    box.innerHTML = head +
      '<div class="sec"><h3>账号</h3>' +
      '<div class="item"><div class="it"><div class="in">' + name + "</div>" +
      '<div class="is">上次同步：' + fmtTime(last) + "</div></div></div>" +
      '<div class="item"><div class="it"><div class="in">自动同步</div>' +
      '<div class="is">勾选变化后约 3 秒上传；重新打开时先比对云端，不一致会让你选择</div></div></div>' +
      '<div class="acts" style="margin-top:10px">' +
      '<button class="btn btn-primary" onclick="__cloudPush()">立即上传本机</button>' +
      '<button class="btn btn-ghost" onclick="__cloudPull()">从云端恢复</button>' +
      "</div>" +
      '<div class="acts" style="margin-top:8px">' +
      '<button class="btn btn-ghost" onclick="__cloudSignOut()">退出登录</button>' +
      "</div>" +
      backupsHtml() +
      '<div class="mini" style="text-align:left;padding:10px 4px;line-height:1.7">' +
      (msg || "「从云端恢复」会用云端记录覆盖当前设备；覆盖前的本机会自动留底。") +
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

  /* 登录或启动后只做比对，不自动写入任何一侧；
     云端为空才上传本机，本机为空才取云端，双方都有内容且不同则交给用户决定。 */
  async function initialSync() {
    try {
      var remote = await pull();
      var local = (window.MAP && window.MAP.snapshot) ? window.MAP.snapshot() : { done: {}, names: {}, links: {} };
      if (!remote) { S.pending = null; await push(true); render(); return; }

      if (sameSave(local, remote)) {
        S.pending = null;
        localStorage.setItem(LSK_LAST_SYNC, new Date().toISOString());
        render();
        return;
      }

      var localN = countKeys(local.done);
      var remoteN = countKeys(remote.done);

      if (!remoteN && localN) { S.pending = null; await push(true); render(); return; }
      if (!localN && remoteN) {
        S.pending = null;
        await applyRemote(remote);
        toast("已从云端恢复进度");
        render();
        return;
      }

      S.pending = {
        remote: remote,
        remoteSum: summarize(remote.done),
        localSum: summarize(local.done),
        localNames: countKeys(local.names),
        localLinks: countKeys(local.links),
        localTs: +(localStorage.getItem(LSK_LAST_LOCAL) || 0)
      };
      render();
      toast("云端与本机存档不一致，请选择使用哪一份");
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

  window.__cloudRestoreBackup = async function (i) {
    var bs = readBackups();
    var b = bs[i];
    if (!b) return;
    await applyRemote(b.data || {});
    toast("已恢复该备份，尚未上传");
    render("已恢复「" + b.kind + "」（" + fmtTime(b.at) + "）。如需同步到云端，点「立即上传本机」。");
  };

  window.__cloudUseRemote = async function () {
    if (!S.pending) return;
    var remote = S.pending.remote;
    var local = window.MAP.snapshot();
    keepBackup("覆盖前的本机存档", { done: local.done, names: local.names, links: local.links });
    S.pending = null;
    try {
      await applyRemote(remote);
      toast("已使用云端存档");
      render("已用云端存档覆盖本机。");
    } catch (e) { toast("写入失败：" + (e && e.message ? e.message : "")); }
  };

  window.__cloudUseLocal = async function () {
    if (!S.pending) return;
    var r = S.pending.remote;
    keepBackup("覆盖前的云端存档", { done: r.done, names: r.names, links: r.links });
    S.pending = null;
    var ok = await push(false);
    render(ok ? "已用本机存档覆盖云端。" : "上传失败，云端未改动，可重试。");
  };

  window.__cloudPush = async function () {
    S.pending = null;
    var ok = await push(false);
    if (!ok) toast("上传失败，请检查网络后重试");
  };

  window.__cloudPull = async function () {
    try {
      var remote = await pull();
      if (!remote) { toast("云端暂无记录"); return; }
      S.pending = null;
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
    /* 尚未选择存档前不动云端，避免静默覆盖 */
    if (S.pending) return;
    clearTimeout(S.timer);
    S.timer = setTimeout(function () { push(true); }, 3000);
  }

  /* ---------------- 启动 ---------------- */

  function bindUI() {
    var btn = byId("btnCloud");
    var panel = byId("cloudPanel");
    var close = byId("btnCloseCloud");
    if (btn && panel) {
      btn.addEventListener("click", function () {
        /* 存储位置为自建云时，交给 cloud-self.js 的面板 */
        if (window.SelfCloud && window.SelfCloud.provider() !== "workbuddy") {
          window.SelfCloud.open();
          return;
        }
        render();
        panel.classList.add("open");
      });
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

  /* 发布域没有自建服务器的同源接口，反馈写入云数据库 feedback 表 */
  async function submitFeedback(p) {
    if (!S.available || !S.cloud) return { ok: false, error: "云服务未就绪（网络受限或域名不符）" };
    var r = await S.cloud.database.from("feedback").insert({
      kind: p.kind || "other",
      body: p.body || "",
      contact: p.contact || "",
      game: p.game || "",
      version: p.version || "",
      env: p.env || {}
    });
    if (r.error) return { ok: false, error: r.error.message };
    return { ok: true };
  }

  window.CloudSync = { onLocalChange: onLocalChange, boot: boot, render: render, submitFeedback: submitFeedback };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { boot(); });
  } else {
    boot();
  }
})();
