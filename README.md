# 海拉鲁互动地图 · Hyrule Interactive Map

《塞尔达传说：旷野之息》的**离线互动地图**。纯前端实现，无构建步骤；手机浏览器添加到桌面即为 PWA，另附 Android WebView 壳工程可自行编译 APK。线上版本接入云同步，登录后进度跨设备保存。

> 本项目与任天堂无关，不含任何官方授权。游戏地图贴图、要素图标与点位数据版权归各自权利人，仅用于个人游玩辅助与前端技术交流。

## 功能

- **14 类要素，2900+ 点位**：本体神庙 120、DLC 神庙 16、瞭望塔 15、任务 138、神兽 4、驿站 15、村庄 16、大妖精 5、研究所 2、回忆 23、宝箱 1315、怪物 254、营火 112、呀哈哈 900。
- **本体与 DLC 分层**：两个独立图层、独立开关、独立达成率。本体未通关为琥珀、通关转原蓝；DLC 未通关深紫、通关转亮紫，任何时候都能分清两者。
- **达成率**：14 类分项统计，点击进度环查看。
- **路线指引**：可选出发点（塔 / 驿站），输出八方位、方位角、直线距离，支持中文语音播报。
- **云同步**：登录后把 `done / names / links` 存入云端，换设备自动对齐；未登录时一切照旧，只存本地。
- **查漏**：按塔区显示 `已通关 / 总数`，支持「只显示未发现」过滤。
- **B 站**：按条目语义生成检索词一键跳转，支持绑定专属 BV 号。
- **离线**：Service Worker 全量缓存，断网可用。

## 快速开始

```bash
# 任意静态服务器即可
python -m http.server 8080
```

浏览器打开 `http://localhost:8080`。Service Worker 仅在 HTTPS 或 localhost 生效。

云同步需要 `cloud-config.js` 中的配置有效，详见下文。

## 目录结构

```
.
├── index.html              界面与样式
├── app.js                  引擎：相机、手势、渲染、图标、进度、视频跳转
├── cloud-config.js         云服务公开配置（endpoint / publishableKey / 反代白名单）
├── cloud-sync.js           登录与同步：OAuth、邮箱验证码、拉取/上传、冲突裁决
├── sw.js                   Service Worker 离线缓存
├── manifest.webmanifest    PWA 清单
├── data/
│   ├── markers.js          坐标数据
│   ├── basemap.jpg         地图底图 4800×4000（不随公开仓库分发）
│   └── icons/              要素图标 19 张（不随公开仓库分发）
└── android/                Android WebView 壳工程 + build.sh
```

## 数据与素材的授权边界

本仓库分三类内容，授权状态各不相同，**不可一概而论**。

| 内容 | 公开仓库 | 来源 | 授权状态 |
| --- | --- | --- | --- |
| 代码（`index.html`、`app.js`、`cloud-sync.js`、`cloud-config.js`、`sw.js`、`android/`） | 包含 | 原创 | MIT，可自由使用、修改、商用 |
| **点位数据（`data/markers.js`）** | **包含** | QuestFern（神庙）、游侠网互动地图接口（其余要素） | **非授权内容，见下节** |
| 底图 `data/basemap.jpg` | 不包含 | 游戏地图贴图（`MrCheeze/botw-object-map`） | 版权归任天堂，仅私有仓库保留 |
| 要素图标 `data/icons/` | 不包含 | 游侠网互动地图（游戏内造型） | 版权归原整理者，仅私有仓库保留 |

### 关于 `data/markers.js` 的重点说明

这是本项目的核心数据，也是**授权状态最需要看清**的一部分。请在使用前读完本节。

**它是什么。** 约 2900 条点位记录，每条包含归一化坐标与展示用文本：本体神庙 120 座（编号、名称、试炼名、塔区、世界坐标）、DLC 神庙 16 座、瞭望塔 15、任务 138、神兽 4、驿站 15、村庄 16、大妖精 5、研究所 2、回忆 23、宝箱 1315、怪物 254、营火 112、呀哈哈 900。

**它从哪来。** 神庙相关字段取自 `questfern.com` 的公开数据（`/data/shrines/botw/zh.json`），其标注基于游戏内神庙标记；其余要素的坐标与文本由 `zelda.ali213.net` 互动地图接口换算整理（缩放 2、旋转 90° 后与底图对齐）。换算与清洗脚本未随仓库分发。

**它不是什么。** 它不是任天堂发布的官方数据，未获得任天堂、QuestFern 或游侠网的任何授权或背书。这些整理者对数据的汇编享有权利，本仓库引用它们**不构成授权**。

**你可以做什么。** 个人游玩时查询点位、在本地运行本项目、基于本仓库代码做技术学习与二次开发。

**请不要做什么。** 不要将 `markers.js` 单独抽出用于商业产品或付费服务；不要再分发为「官方数据」或暗示获得授权；不要用于任何需要数据权利担保的场合。

**为什么仍然公开。** 点位坐标属于事实性数据，相对于地图贴图与美术图标，其版权保护强度与侵权风险明显更低；同时它是本项目可用性的前提——没有它，公开仓库只剩一个空壳界面。这是一个有意识的取舍，不是疏忽。

**权利主张与下架。** 若权利人认为本仓库的数据或素材侵犯其权利，请通过仓库 Issue 或提交者邮箱联系。核实后将立即移除相关内容，不做争辩。

## 坐标与投影

世界坐标到归一化坐标：

```
x = (worldX + 6000) / 12000
y = (-worldY + 5000) / 10000
```

`y` 取负是因为游戏世界坐标的 Z 轴指向南方。该式与 4800×4000 底图像素严格对应，可用城堡、火炬等已知地标验证。

## 问题与建议

设置页「问题与建议」或底栏「反馈」打开提交面板，内容与运行环境（游戏、版本、设备、屏幕、已标记数量）一并发送。三个通道按部署形态自动选择：

| 访问形态 | 通道 | 落点 |
| --- | --- | --- |
| 自建站点（`47.96.84.212:18080` / `:18443`） | 同源 `POST /api/feedback` | 服务器目录 `/var/www/hyrule-feedback/data/YYYY-MM-DD/` |
| 安卓壳 | `POST http://47.96.84.212:18080/api/feedback`（壳内放开混合内容） | 同上 |
| 发布域（`hyrule-map.app.workbuddy.host`） | 云数据库 `feedback` 表 | 云端 `public.feedback` |

服务器侧的目录与数据是分开的：站点根目录为 `/var/www/hyrule-map`，反馈落在 `/var/www/hyrule-feedback`，互不干扰，清理站点不会误删反馈。

接收端为 `tools/feedback-server.py`（Python 3 标准库，无第三方依赖），由 systemd 单元 `hyrule-feedback.service` 常驻，仅监听 `127.0.0.1:18710`，nginx 以 `location ^~ /api/feedback` 反代；已配置 CORS 与 64 KB 上限。

## 云服务接入## 云服务接入

`cloud-config.js` 中三个值来自 WorkBuddy 云服务的 `publicConfig`：

```js
endpoint:         "https://<你的应用域名>"
oauthRelayBaseUrl:"https://www.workbuddy.cn/v2/as/genie-baas/oauth"
publishableKey:   "wbpk_<应用ID>_<随机串>"
appOrigin:        "<你的应用域名>"
```

这些属于可公开的前端配置：`publishableKey` 只标识应用、不携带权限，服务端按 **Origin 精确匹配** 做第一道校验，真正的数据隔离由数据库 RLS 完成。

数据表 `map_saves`，每用户一行：

```sql
owner_id    TEXT PRIMARY KEY DEFAULT auth.uid()
owner_name  TEXT
done        JSONB    -- 勾选进度
names       JSONB    -- 名称校正
links       JSONB    -- 绑定视频
updated_at  TIMESTAMPTZ
```

RLS 开启，SELECT / INSERT / UPDATE / DELETE 四条策略全部以 `owner_id = auth.uid()` 约束。前端**不发送 `owner_id`**，由 `DEFAULT auth.uid()` 填充。

### 存档冲突的处理

登录或重新打开页面时**只比对，不自动写入**：

| 情形 | 行为 |
| --- | --- |
| 云端无记录 | 上传本机存档 |
| 本机为空、云端有内容 | 取回云端 |
| 两侧内容一致 | 不做任何操作 |
| 两侧都有内容且不同 | **停下来让用户选**，并列出两份存档的进度（已标记数、按类别前三项、名称校正与绑定视频数、更新时间） |

未做选择前，本地的勾选变化**不会上传**，避免静默覆盖云端。选择后，被替换的一份会自动留底到 `map.backups`（最多 3 份），面板底部「本机备份」可随时恢复，恢复只写本机、不上传。

### 登录方式与部署形态的关系

| 部署形态 | 可用登录 | 原因 |
| --- | --- | --- |
| 应用发布域（如 `xxx.app.workbuddy.host`） | WorkBuddy 账号 OAuth + 邮箱验证码 | OAuth 的 `callback_url` 只接受发布地址 |
| 自建服务器（自有域名/IP） | **邮箱验证码** | 平台拒绝自建地址的 OAuth 回调，邮箱验证码不依赖跳转 |

自建部署若想让云请求命中同一后端，需在站点服务器上为 `/.cloud/` 配置反向代理并把 `Origin` 改写为发布域，再把该主机的 `host:port` 填入 `cloud-config.js` 的 `proxyHosts`：

```nginx
location ^~ /.cloud/ {
    proxy_pass https://<你的应用域名>;
    proxy_set_header Host <你的应用域名>;
    proxy_set_header Origin https://<你的应用域名>;
    proxy_ssl_server_name on;
}
```

邮箱验证码不依赖 WebCrypto，因此 HTTP 环境同样可用；WorkBuddy OAuth 的 PKCE 依赖 `crypto.subtle`，**必须 HTTPS**。

## Android

`android/` 是完整的 WebView 壳源码与构建脚本，不依赖 Android Studio：

```bash
export KS_PASS="你的签名口令"
export KS_DNAME="CN=..., O=..., C=CN"
bash build.sh   # aapt2 → javac → d8 → zipalign → apksigner
```

需要 build-tools 34、platform-34、JDK 17，下载地址与目录约定见 `android/README.md`。

壳层处理了三个必须解决的问题：

1. **Origin 必须是发布域名**：WebView 的 origin 设为应用发布域，`shouldInterceptRequest` 把页面资源映射到 `assets/www/`，仅 `.cloud/` 前缀放行给真实网络。这样既满足服务端 Origin 校验，`crypto.subtle` 也因 https 而可用。
2. **`window.open` 在 WebView 中无效**：注入替换为 JS 桥，交给系统浏览器或哔哩哔哩客户端。
3. **登录页必须留在 WebView 内**：`www.workbuddy.cn` 不能踢到系统浏览器，否则回跳拿不到会话。
4. **返回键不退历史**：`onBackPressed` 只调用页面暴露的 `window.__shellBack()`——先关闭详情卡、图鉴、云面板、设置等界面层；无界面层可关时才是「再按一次退出」。不调用 `goBack()`，并在每次 `onPageFinished` 执行 `clearHistory()`，避免回退把页面带回旧状态（分享链接、登录页）而污染存档。
5. **安全退出**：设置页「应用 → 安全退出」调用 `NativeBridge.exitApp()`，退出前先执行 `window.__flushSave()` 跳过 200ms 防抖直接落盘。
6. **B 站视频走原生深链**：页面不再把 B 站链接交给系统默认处理。`NativeBridge.openVideo(url)` 由原生按以下顺序尝试，全部失败才回退浏览器：
   `bilibili://video/{BV|av}`（指定 `tv.danmaku.bili`）→ 同上换 `tv.danmaku.bilibilihd` → 同上不指定包名 → `https://…`（指定包名）→ 系统浏览器。
   搜索页走 `bilibili://search?keyword=`；`b23.tv` 短链先在子线程跟随 302 取真实地址再解析，超时 3 秒。
   清单声明 `<queries>` 包可见性（Android 11+ 必需），启动采用 `startActivity` + 捕获 `ActivityNotFoundException`，不依赖 `resolveActivity`。

`sw.js` 在 APK 内被拦截返回 404——资源随包分发，Service Worker 只会让升级后仍显示旧缓存。

## 数据来源

| 内容 | 来源 |
| --- | --- |
| 底图 | 游戏地图贴图（`MrCheeze/botw-object-map`），降采样至 4800×4000 |
| 神庙名称 / 试炼 / 塔区 / 坐标 | `questfern.com` 公开数据 |
| 驿站 / 村庄 / 宝箱 / 怪物 / 任务 / 回忆 | `zelda.ali213.net` 互动地图接口 |
| 要素图标 | 同上（游戏内造型） |

坐标换算、聚合与清洗脚本未随仓库分发，`data/markers.js` 为最终产物。

## 王国之泪

顶栏「旷野 / 王泪」分页切换，`?game=totk` 进入，进度独立存储。

| 项 | 内容 |
| --- | --- |
| 点位 | 152 座神庙：地表 120、天空 32 |
| 数据来源 | `questfern.com/data/shrines/totk/zh.json`，平面坐标与游戏地图标记比对，误差 < 1.5 世界单位 |
| 投影 | 与旷野之息同式：`x=(wx+6000)/12000`、`y=(-wy+5000)/10000`，`z` 为高度 |
| 配色 | 地表未通关琥珀 / 通关青绿；天空未通关蓝 / 通关浅蓝 |

**三层底图**：地上、地下、天空各一张 4800×4000 的 JPG，由 `yalincc/totkmap` 离线包内的 z6 瓦片拼接（47×40 张，每张覆盖 256 世界单位），裁切掉 32×240 像素的空白边缘后重采样，与点位坐标严格同投影。三张图**不在本仓库**，见「素材」一节。

## 已知限制

- 官方从未公开「神庙编号 → 名称 → 坐标」的逐座对应表；DLC 16 座的点位与名称可能互换，详情页提供「名称校正」下拉。
- 路线指引是**静态方位**，不是实时导航：网页无法读取游戏内角色实时坐标。
- 底图为风格化的游戏贴图降采样，非官方测绘成果。
- 云同步的 Pull 以 `updated_at` 与本机最后改动时间比较，较新一方覆盖另一方；极端并发下仍可能出现覆盖。

## 版本

| 版本 | 要点 |
| --- | --- |
| 5.13 | 王国之泪三层地形底图（地上／地下／天空），随层切换 |
| 5.12 | 图层细分 13 类，默认收起重类别；新增点位分享 |
| 5.11 | 王泪全量点位 3552 个，三层 11 类 |
| 5.10 | 移除语音播报 |
| 5.9 | 王泪专属图标与层过滤 |
| 5.8 | APK 返回键回退；壳内隐藏 WorkBuddy 登录 |
| 5.7 | 新增王国之泪分页 |
| 5.6 | APK origin 改为发布域 |
| 5.5 | 接入云同步 |
| 5.4 | 本体与 DLC 神庙分层 |
| 5.3 | 任务图层可见化 |

### 安装包不在本仓库发布

APK 打包了游戏地图贴图与要素图标，属于非授权素材。为避免公开分发，本仓库**不提供、也不保留任何 APK 或素材下载**：

- 历史 Release 已全部删除；
- `data/` 仅保留 `markers.js` 与 `totk.js`（坐标数据）；
- 安装包由作者在**私有仓库**另行保存，本仓库不设镜像。

要自行构建 APK：按本文「素材」一节补齐 `data/basemap.jpg`、`data/icons/`、`data/totk-*.jpg`，再执行 `android/build.sh`（需自备 JDK 与 Android SDK 构建工具）。

## 许可

代码部分（`index.html`、`app.js`、`cloud-sync.js`、`cloud-config.js`、`sw.js`、`android/`）采用 MIT 许可，见 `LICENSE`。

**数据与图像素材不在 MIT 范围内**，版权归任天堂及 QuestFern、游侠网等整理者所有。仓库中包含这些素材仅用于个人游玩辅助；如需商业使用或再分发，请自行取得授权。收到权利人通知将立即移除相关内容。
