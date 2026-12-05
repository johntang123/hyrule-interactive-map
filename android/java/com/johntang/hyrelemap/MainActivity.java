package com.johntang.hyrelemap;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.ValueCallback;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {

    /* 以真实发布域名作为 WebView 的 origin：
       1) https 属于安全上下文，WebCrypto 可用（云服务 OAuth 的 PKCE 依赖它）
       2) 服务端按 Origin 精确匹配，必须与该域名一致
       页面资源仍从 assets 读取，仅 /.cloud/ 走真实网络 */
    private static final String HOST = "https://hyrule-map.app.workbuddy.host";
    private static final int BG = 0xFF05090E;

    private WebView web;
    private long lastBack = 0;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(BG));
        if (Build.VERSION.SDK_INT >= 21) {
            getWindow().setStatusBarColor(BG);
            getWindow().setNavigationBarColor(BG);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);

        web = new WebView(this);
        web.setBackgroundColor(BG);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        if (Build.VERSION.SDK_INT >= 21) {
            web.setNestedScrollingEnabled(false);
        }
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "NativeBridge");

        web.loadUrl(HOST + "/index.html");
    }

    /** 把 https://hyrule.local/* 映射到 assets/www/* */
    private class LocalClient extends WebViewClient {

        private final Map<String, String> MIME = new HashMap<String, String>();

        LocalClient() {
            MIME.put("html", "text/html");
            MIME.put("htm", "text/html");
            MIME.put("js", "application/javascript");
            MIME.put("mjs", "application/javascript");
            MIME.put("css", "text/css");
            MIME.put("json", "application/json");
            MIME.put("webmanifest", "application/manifest+json");
            MIME.put("png", "image/png");
            MIME.put("jpg", "image/jpeg");
            MIME.put("jpeg", "image/jpeg");
            MIME.put("webp", "image/webp");
            MIME.put("gif", "image/gif");
            MIME.put("svg", "image/svg+xml");
            MIME.put("ico", "image/x-icon");
            MIME.put("txt", "text/plain");
            MIME.put("woff", "font/woff");
            MIME.put("woff2", "font/woff2");
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if (uri == null) return null;
            String url = uri.toString();
            if (!url.startsWith(HOST)) return null;

            String path = url.substring(HOST.length());
            int cut = path.indexOf('?');
            if (cut < 0) cut = path.indexOf('#');
            if (cut >= 0) path = path.substring(0, cut);
            if (path.length() == 0 || path.equals("/")) path = "/index.html";
            if (path.startsWith("/")) path = path.substring(1);
            if (path.contains("..")) return null;
            /* 云服务接口不拦截，交给真实网络（同源请求，服务端据此校验 Origin） */
            if (path.startsWith(".cloud/")) return null;
            if (path.equals("sw.js")) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                        new HashMap<String, String>(), null);
            }

            try {
                InputStream is = getAssets().open("www/" + path);
                String type = "application/octet-stream";
                if (path.lastIndexOf('.') > 0) {
                    String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase();
                    if (MIME.containsKey(ext)) type = MIME.get(ext);
                }
                String enc = null;
                if (type.startsWith("text/") || type.contains("javascript") || type.contains("json") || type.contains("xml")) {
                    enc = "utf-8";
                }
                return new WebResourceResponse(type, enc, is);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                        new HashMap<String, String>(), null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return openOutside(url);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            if (req == null || req.getUrl() == null) return false;
            return openOutside(req.getUrl().toString());
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            /* 本站页面不保留历史：任何回退都可能把状态带回旧时刻 */
            if (url != null && url.startsWith(HOST)) {
                view.clearHistory();
            }
            /* 替换 window.open：WebView 无多窗口，改为交给系统浏览器 / 哔哩哔哩客户端 */
            view.evaluateJavascript(
                    "(function(){try{window.open=function(u){try{NativeBridge.open(String(u));}catch(e){}return null;};" +
                    "if(navigator.serviceWorker&&navigator.serviceWorker.register){navigator.serviceWorker.register=function(){return Promise.reject();};}}catch(e){}})();",
                    null);
        }
    }

    private static final String AUTH_HOST = "www.workbuddy.cn";

    private boolean openOutside(String url) {
        if (url == null) return false;
        if (url.startsWith(HOST)) return false;
        /* WorkBuddy 登录/授权页必须留在 WebView 内，否则回跳会落到系统浏览器，会话拿不到 */
        if (url.contains("//" + AUTH_HOST)) return false;
        if (url.startsWith("bilibili://")) { openBiliOrWeb(url); return true; }
        openSmart(url);
        return true;
    }

    /* ---------------- 哔哩哔哩深链 ---------------- */

    private static final String BILI_PKG = "tv.danmaku.bili";      /* 哔哩哔哩主客户端 */
    private static final String BILI_HD  = "tv.danmaku.bilibilihd"; /* 哔哩哔哩 HD */
    private static final Pattern RE_BV  = Pattern.compile("(?i)(BV[0-9A-Za-z]{10})");
    private static final Pattern RE_AV  = Pattern.compile("(?i)(?:/video/|^av|bilibili://video/)(?:av)?(\\d{3,})");

    private static boolean isBili(String url) {
        if (url == null) return false;
        String u = url.toLowerCase();
        return u.startsWith("bilibili://")
                || u.contains("bilibili.com")
                || u.contains("b23.tv");
    }

    /* 从链接里取视频号：BV 优先，其次 av 号 */
    private static String videoId(String url) {
        if (url == null) return null;
        Matcher m = RE_BV.matcher(url);
        if (m.find()) return m.group(1);
        Matcher a = RE_AV.matcher(url);
        if (a.find()) return "av" + a.group(1);
        return null;
    }

    private static String queryParam(String url, String key) {
        try {
            Uri u = Uri.parse(url);
            String v = u.getQueryParameter(key);
            if (v != null && v.length() > 0) return v;
        } catch (Exception ignored) {
        }
        return null;
    }

    private Intent intentFor(String data, String pkg) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(data));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (pkg != null) i.setPackage(pkg);
        return i;
    }

    /* 依次尝试候选 Intent，第一个能解析的就启动；全部失败回退系统浏览器 */
    private void tryIntents(List<Intent> list, String fallback) {
        for (Intent i : list) {
            /* 直接 startActivity + 捕获异常：Android 11+ 的包可见性会让 resolveActivity 误报 null */
            try {
                startActivity(i);
                return;
            } catch (android.content.ActivityNotFoundException e) {
                /* 该候选无人受理，试下一个 */
            } catch (Exception ignored) {
            }
        }
        openUrl(fallback);
    }

    private void openSmart(String url) {
        if (url == null) return;
        if (!isBili(url)) { openUrl(url); return; }
        openBiliOrWeb(url);
    }

    private void openBiliOrWeb(final String url) {
        if (url == null) return;
        /* b23.tv 短链需要先解析出真实地址，放到子线程，避免阻塞 UI */
        if (url.toLowerCase().contains("b23.tv")) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    final String real = resolveRedirect(url);
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() { launchBili(real, url); }
                    });
                }
            }).start();
            return;
        }
        launchBili(url, url);
    }

    private void launchBili(String target, String fallback) {
        String vid = videoId(target);
        String kw = queryParam(target, "keyword");
        List<Intent> cands = new ArrayList<Intent>();

        if (vid != null) {
            /* 官方深链：bilibili://video/{BV 或 av}，社区与官方小程序文档一致用法 */
            String deep = "bilibili://video/" + vid;
            cands.add(intentFor(deep, BILI_PKG));
            cands.add(intentFor(deep, BILI_HD));
            cands.add(intentFor(deep, null));
        } else if (kw != null) {
            String deep = "bilibili://search?keyword=" + Uri.encode(kw);
            cands.add(intentFor(deep, BILI_PKG));
            cands.add(intentFor(deep, BILI_HD));
            cands.add(intentFor(deep, null));
        }

        if (target.startsWith("http")) {
            /* 指定包名的 https 交给 App 处理，可避免落到系统浏览器 */
            cands.add(intentFor(target, BILI_PKG));
            cands.add(intentFor(target, BILI_HD));
            cands.add(intentFor(target, null));
        } else {
            cands.add(intentFor("https://www.bilibili.com", null));
        }

        tryIntents(cands, fallback.startsWith("http") ? fallback : "https://www.bilibili.com");
    }

    /* 跟随重定向取最终地址，超时 3 秒；失败则原样返回 */
    private String resolveRedirect(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(3000);
            c.setReadTimeout(3000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36");
            c.getResponseCode();
            String u = c.getURL().toString();
            return (u == null || u.length() == 0) ? url : u;
        } catch (Exception e) {
            return url;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private void openUrl(String url) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception ignored) {
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void open(String url) {
            openSmart(url);
        }

        /* 页面显式声明「这是 B 站内容」：优先走 App 深链，失败再回退浏览器 */
        @JavascriptInterface
        public void openVideo(String url) {
            openBiliOrWeb(url == null ? "" : url);
        }

        /* 应用内「安全退出」：页面已先行落盘，这里只负责结束 Activity */
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    finishAndRemoveTask();
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            finish();
            return;
        }
        /* 先让页面关闭详情卡 / 抽屉等界面层；不调用 goBack——
           回退历史会把页面退回旧状态（例如分享链接、登录页），进而造成存档污染。 */
        web.evaluateJavascript(
                "(function(){try{return window.__shellBack?window.__shellBack():false}catch(e){return false}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (value != null && value.contains("true")) return;
                        confirmExit();
                    }
                });
    }

    /* 双击退出：底部提示一次，2 秒内再按才真的结束 */
    private void confirmExit() {
        long now = SystemClock.uptimeMillis();
        if (now - lastBack < 2000) {
            if (web != null) {
                web.evaluateJavascript("try{window.__flushSave&&window.__flushSave()}catch(e){}", null);
            }
            finishAndRemoveTask();
            return;
        }
        lastBack = now;
        android.widget.Toast.makeText(this, "再按一次退出应用", android.widget.Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.setWebViewClient(null);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration cfg) {
        super.onConfigurationChanged(cfg);
    }
}
