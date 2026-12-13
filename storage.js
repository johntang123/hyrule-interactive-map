/* 本地数据兜底：把 WebView 的 localStorage 镜像到原生 SharedPreferences。
 *
 * 背景：覆盖安装后 WebView 的数据目录在个别机型/系统上会被清理，
 * 表现为「更新后要重新登录云同步、进度丢失」。localStorage 本身不可靠，
 * 这里做两件事：
 *   1. 启动时若关键键缺失，用原生备份补齐（只补缺失，绝不覆盖新值）；
 *   2. 运行期把业务键（进度、云配置、语言、SDK 会话）定期镜像到原生。
 * 备份存放在应用私有目录，卸载即失效——这是有意的边界：卸载重装不复活凭据。
 */
(function () {
  "use strict";

  var b = (typeof window.NativeBridge !== "undefined") ? window.NativeBridge : null;
  if (!b || typeof b.backupStorage !== "function" || typeof b.restoreStorage !== "function") return;

  /* 需要镜像的键：业务前缀 + SDK 会话（token 常以 *-auth-token 命名） */
  var PREFIX = ["botw.", "totk.", "map.", "hyrule."];
  var SESSION_RE = /auth-token|supabase|wb_session|workbuddy/i;

  function wanted(k) {
    if (!k) return false;
    for (var i = 0; i < PREFIX.length; i++) {
      if (k.indexOf(PREFIX[i]) === 0) return true;
    }
    return SESSION_RE.test(k);
  }

  /* 两处存储分别镜像：localStorage 用 "L:" 前缀，sessionStorage 用 "S:"。
     SDK 若把 token 放 sessionStorage，冷启动会丢；镜像后可恢复。 */
  function collect() {
    var o = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (wanted(k)) o["L:" + k] = localStorage.getItem(k);
      }
    } catch (e) { /* 忽略 */ }
    try {
      for (var j = 0; j < sessionStorage.length; j++) {
        var k2 = sessionStorage.key(j);
        if (wanted(k2)) o["S:" + k2] = sessionStorage.getItem(k2);
      }
    } catch (e) { /* 忽略 */ }
    return o;
  }

  /* ---------------- 启动恢复 ---------------- */

  var restored = 0;
  try {
    var raw = b.restoreStorage();
    if (raw && raw.length > 2) {
      var saved = JSON.parse(raw);
      Object.keys(saved).forEach(function (key) {
        var isSession = key.indexOf("S:") === 0;
        var k = key.slice(2);
        var store = isSession ? sessionStorage : localStorage;
        if (store.getItem(k) === null) {
          store.setItem(k, saved[key]);
          restored++;
        }
      });
    }
  } catch (e) { /* 忽略 */ }
  if (restored > 0 && window.console) {
    console.info("[storage] 已从原生备份恢复 " + restored + " 项");
  }

  /* ---------------- 运行期备份 ---------------- */

  var last = "";
  function flush(force) {
    var s;
    try { s = JSON.stringify(collect()); } catch (e) { return; }
    if (!force && s === last) return;
    last = s;
    try { b.backupStorage(s); } catch (e) { /* 忽略 */ }
  }

  window.__backupLocal = function () { flush(true); };

  setTimeout(function () { flush(true); }, 2500);
  setInterval(flush, 8000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush(true);
  });
  window.addEventListener("pagehide", function () { flush(true); });

  /* 云配置变更后立即落盘：切换存储位置、保存口令等操作都会触发 click */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest("#scSavePass, [data-prov], #btnCloudProv, #updAuto")) {
      setTimeout(function () { flush(true); }, 600);
    }
  }, true);
})();
