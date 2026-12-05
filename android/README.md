# Android 打包说明

本目录是 APK 的工程源码与构建脚本，不含工具链（build-tools / platform / JDK），
这些可从命令行安装，避免污染仓库。

## 产物
- 已构建：`../../HyruleMap-v5.3.apk`（2.7 MB）
- 包名 `com.johntang.hyrelemap`，versionCode 1，versionName 5.3
- minSdk 21 / targetSdk 33，签名 v1 + v2 + v3

## 复现构建

需要三样工具，均可从 `dl.google.com` 直接下载（无需 Android Studio）：

| 组件 | 地址 |
| --- | --- |
| build-tools 34 | `https://dl.google.com/android/repository/build-tools_r34-windows.zip` |
| platform 34 | `https://dl.google.com/android/repository/platform-34-ext7_r02.zip` |
| JDK 17 | `https://aka.ms/download-jdk/microsoft-jdk-17-windows-x64.zip` |

目录约定（务必放在**纯英文路径**，aapt2 在中文路径下会报 Illegal byte sequence）：

```
E:/wbapk/
  jdk\                 ← JDK 17
  bt\android-14\       ← build-tools 解压
  plat\android-34\     ← platform 解压，内含 android.jar
  proj\                ← 本目录内容
  build.sh
  merge_dex.py
```

把站点文件复制到 `proj\assets\www\`（index.html、app.js、sw.js、manifest.webmanifest、data\、图标），
然后 `bash build.sh`。

## 实现要点

- 用 `https://hyrule.local` 作为虚拟 origin，通过 `shouldInterceptRequest` 把请求映射到 `assets/www/`。
  这样 localStorage 处于安全上下文，进度能持久化；直接用 `file://` 会因 origin 为 `null` 导致存储受限。
- `window.open` 在 WebView 中无多窗口，由 `onPageFinished` 注入替换为 `NativeBridge.open()`，
  交给系统浏览器或哔哩哔哩客户端。
- `sw.js` 拦截返回 404：资源已随包分发，Service Worker 只会让升级后仍显示旧缓存。
- 保留系统状态栏（未全屏），避免 P50 Pro 的居中挖孔与荣耀 20 Pro 的左上挖孔遮挡顶栏。
- 返回键两次退出，避免误触直接关掉。

## 签名

`hyrule.keystore`（PKCS12，alias `hyrule`，口令 `hyrule2026`）**不在仓库内**，
首次构建会自动生成。请自行备份：换机更新时必须用同一签名，否则无法覆盖安装。
