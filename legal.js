/* 版权与免责声明 —— 独立模块，带完整性校验
 *
 * 为什么要单独成文件：
 *   1. 声明不能被 i18n 查表、动态渲染或任何业务脚本顺手改掉；
 *   2. 文本与哈希成对生成（构建时由 tools/sign-legal.py 写入 EXPECT），
 *      运行期发现文本被改就显式告警，而不是静默变成一个残缺的声明。
 *
 * 能力边界（必须说清）：
 *   这是完整性校验，不是加密。它挡得住"运行期改 DOM 隐藏声明"和"手改文本忘了改哈希"，
 *   挡不住重打包——重打包会改 dex 里的 EXPECT，也会换签名。真正的锚点是 APK 签名，
 *   而签名一致性与发布渠道不由前端决定。
 */
(function () {
  "use strict";

  /* 文案：键顺序即序列化顺序，改动文本必须重跑签名脚本 */
  var T = {
    zh: {
      title: "版权与免责",
      intro: "本应用为非官方粉丝作品，与任天堂株式会社无任何隶属、授权或背书关系。",
      items: [
        "地图底图、要素图标及其它美术素材：《塞尔达传说》系列相关权利归任天堂所有，本应用仅作个人游玩辅助展示。",
        "点位与文本数据：整理自 QuestFern、游侠网互动地图（zelda.ali213.net）、botw-object-map 等公开来源，汇编权利归原整理者。",
        "程序代码：MIT 许可。",
        "本应用完全免费，不含内购、广告与任何商业用途；请勿将本应用或其素材用于商业目的或再分发。",
        "若权利人认为本应用内容侵犯其权利，请联系删除，我们将立即下架，不作争辩。"
      ],
      warn: "使用本应用即表示你已知悉：它不含任何官方授权，使用风险自负。",
      bad: "声明校验失败：本地文本与发布版本不一致，本应用可能被修改过。"
    },
    en: {
      title: "Copyright & disclaimer",
      intro: "This is an unofficial fan project, with no affiliation, license or endorsement from Nintendo Co., Ltd.",
      items: [
        "Map imagery, marker icons and other art assets: rights in The Legend of Zelda series belong to Nintendo; they are shown here only as a personal play aid.",
        "Marker and text data: compiled from public sources such as QuestFern, Ali213's interactive map (zelda.ali213.net) and botw-object-map; compilation rights belong to their compilers.",
        "Application code: MIT license.",
        "This app is completely free, with no purchases, ads or commercial use; do not use it or its assets commercially or redistribute them.",
        "If a rights holder believes this app infringes, contact us for removal; we will take it down immediately without argument."
      ],
      warn: "Using this app means you understand it carries no official license and you accept the risk.",
      bad: "Integrity check failed: the local text differs from the released build."
    }
  };

  /* 由 tools/sign-legal.py 写入；勿手改 */
  var EXPECT = "984d92640ba94ed71f264379e8e2e06489ef202e56ccf884946eb0cccec4d12c";

  /* 稳定序列化：键序固定，避免对象属性顺序影响哈希 */
  function canon() {
    var out = [];
    ["zh", "en"].forEach(function (lang) {
      var t = T[lang];
      out.push(t.title, t.intro);
      t.items.forEach(function (x) { out.push(x); });
      out.push(t.warn, t.bad);
    });
    return out.join(" :: ");
  }

  function sha256Hex(str) {
    if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.digest)) return Promise.resolve("");
    var buf = new TextEncoder().encode(str);
    return window.crypto.subtle.digest("SHA-256", buf).then(function (h) {
      var b = new Uint8Array(h), s = "";
      for (var i = 0; i < b.length; i++) s += ("0" + b[i].toString(16)).slice(-2);
      return s;
    }).catch(function () { return ""; });
  }

  function lang() {
    try {
      if (window.I18N && typeof window.I18N.lang === "function") return window.I18N.lang();
      var v = (new URLSearchParams(location.search)).get("lang") || localStorage.getItem("hyrule.lang");
      return v === "en" ? "en" : "zh";
    } catch (e) { return "zh"; }
  }

  function render(ok) {
    var box = document.getElementById("legalBox");
    if (!box) return;
    var t = T[lang()] || T.zh;
    var html = '<div class="sec"><h3>' + t.title + "</h3>" +
      '<div class="item" style="display:block"><div class="is" style="line-height:1.8">' +
      "<b>" + t.intro + "</b><br>" +
      t.items.map(function (x) { return x; }).join("<br>") + "<br>" +
      '<span style="color:var(--amber)">' + t.warn + "</span>" +
      "</div></div>";

    if (ok === false) {
      html += '<div class="item" style="display:block;border:1px solid rgba(255,107,138,.5)">' +
        '<div class="is" style="color:#ff6b8a;line-height:1.7">' + t.bad + "</div></div>";
    }
    html += "</div>";
    box.innerHTML = html;
  }

  function verify() {
    var c = canon();
    return sha256Hex(c).then(function (h) {
      var localOk = (h && h === EXPECT);
      var b = (typeof window.NativeBridge !== "undefined") ? window.NativeBridge : null;
      if (b && typeof b.legalVerify === "function") {
        var nativeOk = false;
        try { nativeOk = !!b.legalVerify(c); } catch (e) { nativeOk = false; }
        /* 原生常量是真正的锚点；网页版无原生时才只看本地哈希 */
        return localOk && nativeOk;
      }
      return localOk;
    });
  }

  function boot() {
    render(null);
    verify().then(function (ok) {
      if (!ok) {
        render(false);
        if (window.console) console.warn("[legal] 声明校验失败");
      }
    });
  }

  window.LEGAL = { render: function () { boot(); }, verify: verify, text: function () { return T[lang()] || T.zh; } };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
