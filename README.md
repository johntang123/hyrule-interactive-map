# 海拉鲁互动地图 · Hyrule Interactive Map

《塞尔达传说：旷野之息》与《王国之泪》的**离线互动地图**。纯前端实现，无构建步骤；手机浏览器添加到桌面即为 PWA，另附 Android WebView 壳工程可自行编译 APK。

当前版本 **v5.31**：简体中文 / English 双语、三种云存档位置（含自建服务器一键部署）、14 类要素 2900+ 点位。

> 本项目与任天堂无关，不含任何官方授权。游戏地图贴图、要素图标与点位数据版权归各自权利人，仅用于个人游玩辅助与前端技术交流。
>
> 本公开仓库的**源码**不含底图与要素图标；完整可用的安装包（内含地图素材）在 [Releases](https://github.com/johntang123/hyrule-interactive-map/releases) 下载。

## 下载

| 文件 | 大小 | 适用 | 直接链接 |
| --- | --- | --- | --- |
| **HyruleMap-v5.31.apk** | 8.1 MB | Android 7.0+ | [下载](https://github.com/johntang123/hyrule-interactive-map/releases/download/v5.31/HyruleMap-v5.31.apk) |

> 安装包存放在 **Releases**，不在仓库文件树中——GitHub 对二进制文件一律走 Release，避免污染提交历史。
> 发布页：<https://github.com/johntang123/hyrule-interactive-map/releases/tag/v5.31>

## 版权与免责声明

**本应用为非官方粉丝作品**，与任天堂株式会社（Nintendo Co., Ltd.）无任何隶属、授权或背书关系。

| 内容 | 权利归属与使用边界 |
| --- | --- |
| 地图底图、要素图标及其它美术素材 | 《塞尔达传说》系列相关权利归任天堂所有；仅用于个人游玩辅助展示，不得商用、不得再分发 |
| 点位与文本数据 | 整理自 QuestFern、游侠网互动地图（`zelda.ali213.net`）、`botw-object-map` 等公开来源；汇编权利归原整理者，引用不构成授权 |
| 程序代码 | MIT 许可，可自由使用、修改、商用 |

- 本应用永久免费，不含内购、广告、赞助或任何形式的商业变现。
- **请勿将本应用或其中的地图素材用于商业目的、二次分发，或任何需要权利担保的场合。**
- 权利人如认为本应用内容侵犯其权利，请通过仓库 Issue 或提交者邮箱联系，核实后立即下架，不作争辩。
- **下载、安装或使用本应用，即表示你已知悉：它不含任何官方授权，使用风险自负。**

## 功能

- **双游戏分页**：顶栏「旷野 / 王泪」切换，进度各自独立存储。
- **14 类要素、2900+ 点位**：本体神庙 120、DLC 神庙 16、瞭望塔 15、任务 138、神兽 4、驿站 15、村庄 16、大妖精 5、研究所 2、回忆 23、宝箱 1315、怪物 254、营火 112、呀哈哈 900。
- **本体与 DLC 分层**：两个独立图层、独立开关、独立达成率；未通关为琥珀／深紫，通关转蓝。
- **完成态可视化**：所有图层区分已勾选与未勾选，颜色与不透明度同步变化。
- **达成率**：14 类分项统计，点击进度环查看。
- **路线指引**：可选出发点（塔 / 驿站），输出八方位、方位角、直线距离。
- **查漏**：按塔区显示 `已通关 / 总数`，支持「只显示未发现」过滤。
- **多语言**：简体中文 / English，跟随系统或手动切换；点位名称按语言显示官方英文名。
- **攻略跳转**：中文且在中国大陆 → B 站检索；其它语言或地区 → YouTube 检索；支持绑定专属视频。
- **云存档**：WorkBuddy 云 / 自建 SQLite / 自定义服务器三选一，可随时切换。
- **自建一键部署**：面板内生成安装命令，脚本自动装 nginx 与 Python、注册系统服务、配置证书。
- **离线**：Service Worker 全量缓存，断网可用；APK 内资源随包分发。

## 快速开始

```bash
# 任意静态服务器即可（需自行补齐 data/basemap.jpg 与 data/icons/）
python -m http.server 8080
```

浏览器打开 `http://localhost:8080`。Service Worker 仅在 HTTPS 或 localhost 生效。

## 目录结构

```
.
├── index.html              界面与样式
├── app.js                  引擎：相机、手势、渲染、图标、进度、视频跳转
├── i18n.js                 多语言：文案查表、点位名映射、攻略源判定
├── cloud-config.js         WorkBuddy 云公开配置
├── cloud-sync.js           WorkBuddy 云：登录、拉取/上传、冲突裁决
├── cloud-self.js           自建云：存储位置切换、口令同步、部署向导
├── feedback.js             问题与建议提交
├── sw.js                   Service Worker 离线缓存
├── manifest.webmanifest    PWA 清单
├── deploy/
│   └── install.sh          自建云一键安装脚本（内联服务端源码）
├── data/
│   ├── markers.js          坐标与文本数据
│   ├── i18n-names.js       175 条官方英文名（神庙／塔／驿站／村庄）
│   ├── basemap.jpg         ── 不包含，需自备 4800×4000 底图
│   ├── totk-*.jpg          ── 不包含，王泪三层底图
│   └── icons/              ── 不包含，要素图标
└── android/                Android WebView 壳工程 + build.sh（不打包素材）
```

## 多语言

文案按「中文原文 → 译文」查表替换；脚本渲染出的节点由 `MutationObserver` 补译。切换语言整页重载，避免局部刷新造成半中半英。

| 项 | 说明 |
| --- | --- |
| 语言 | 简体中文 / English，可跟随系统；存 `localStorage.hyrule.lang` |
| URL 覆盖 | `?lang=zh` / `?lang=en` 临时强制 |
| 点位名 | 中文用数据集译名，英文用 `data/i18n-names.js` 官方名（137 神庙 + 15 塔 + 23 驿站村庄） |
| 攻略源 | `语言 ≠ zh` 或 `时区不在中国大陆` → YouTube，否则 B 站 |

**已知限制**：怪物名、呀哈哈提示、任务名与任务描述只有中文数据源，英文模式下这些字段仍显示中文；界面文案与神庙／塔／驿站名称已全部英文化。

## 云存档

三处存储位置，云图标进入「云存储」面板切换，设置页另有一行「存储位置」直达。切换只改变云端去向，本机进度不受影响；旧存档不会自动迁移，需在新位置重新上传。

| 位置 | 鉴权 | 说明 |
| --- | --- | --- |
| 自建 SQLite | 同步口令 | 默认。无需账号，口令经 PBKDF2 派生为存档键 |
| WorkBuddy 云 | 账号登录 / 邮箱验证码 | 沿用原账号体系；发布域（HTTPS）默认此项 |
| 自定义 | 同步口令 | 指向任意实现本协议的服务器 |

### 自建服务端协议

`POST` + JSON，均允许跨域：

| 接口 | 入参 | 出参 |
| --- | --- | --- |
| `/api/sync/ping` | — | `{ok, service:"hyrule-sync", ver}` |
| `/api/sync/status` | `{pass}` | `{ok, exists, ver, updated, size, count}` |
| `/api/sync/pull` | `{pass}` | `{ok, exists, data, ver, updated}` |
| `/api/sync/push` | `{pass, data, baseVer}` | `{ok, ver}` 或 `409 {conflict:true, ver, updated}` |

口令以 `PBKDF2-SHA256(pass, "hyrule-sync-v1", 120000)` 派生 64 位十六进制键，数据库不保存口令，也没有可逆等价物。`push` 用 `baseVer` 做乐观锁，版本不符返回 409，客户端确认后才覆盖。

服务端为 `deploy/install.sh` 内联的 Python 标准库实现（`ThreadingHTTPServer` + `sqlite3` WAL），单文件、无第三方依赖，默认仅监听 `127.0.0.1:18711`，由 nginx `location ^~ /api/sync` 反代。

### 一键部署

在已部署本站点的机器上直接执行：

```bash
bash deploy/install.sh --scheme https --port 18443 --domain sync.example.com --letsencrypt
```

| 参数 | 作用 |
| --- | --- |
| `--scheme http\|https` | 对外协议，默认 http |
| `--port N` | 对外端口，默认 18080 / 18443 |
| `--domain D` `--email E` | 证书 CN 与 Let's Encrypt 邮箱 |
| `--letsencrypt` / `--self-signed` | 证书来源；无证书时默认自签 |
| `--cert` `--key` | 使用已有证书 |
| `--name` `--internal-port` `--install-dir` `--data-dir` | 多实例并存 |
| `--uninstall` `--purge` | 卸载 / 连数据一起删 |

脚本幂等：重复执行覆盖配置，不影响同机其它站点；安装完自动轮询 `/api/sync/ping` 自检。

App 的「云存储 → 自定义 → 一键部署」会生成一条等价命令，形如：

```bash
ssh -p 22 root@你的主机 "curl -fsSL http://<你的站点>/deploy/install.sh | sudo bash -s -- --scheme https --port 18443"
```

**必须说明的限制**：浏览器与 WebView 无法发起 SSH 连接，因此「在 App 内点一下就装好」在技术上不成立。本实现是生成命令、由你在自己的终端执行一次；密码不经过任何服务器——填入密码仅用于拼出本地 `sshpass` 命令，留空则由 `ssh` 交互询问。

### 冲突处理

WorkBuddy 云在登录或重开页面时**只比对，不自动写入**：

| 情形 | 行为 |
| --- | --- |
| 云端无记录 | 上传本机存档 |
| 本机为空、云端有内容 | 取回云端 |
| 两侧一致 | 不做操作 |
| 两侧都有且不同 | 停下来让用户选，列出两份进度 |

未做选择前本地改动不上传；被替换的一份留底到 `map.backups`（最多 3 份），可随时恢复。自建云由版本号判定，收到 409 后弹确认框。

### WorkBuddy 云配置

`cloud-config.js` 三个值来自云服务 `publicConfig`：`endpoint`、`oauthRelayBaseUrl`、`publishableKey`。这些属于可公开的前端配置，`publishableKey` 只标识应用、不带权限；服务端按 **Origin 精确匹配**校验，数据隔离由数据库 RLS 完成。

数据表 `map_saves`：`owner_id`（`DEFAULT auth.uid()`）、`done`、`names`、`links`（JSONB）、`updated_at`。RLS 四条策略均以 `owner_id = auth.uid()` 约束，前端不发送 `owner_id`。

自建部署若要复用同一后端，可为 `/.cloud/` 配置反代并把 `Origin` 改写为发布域，再把主机填入 `proxyHosts`；邮箱验证码不依赖 WebCrypto，HTTP 环境可用。

## 数据与素材的授权边界

本仓库分三类内容，授权状态各不相同，**不可一概而论**。

| 内容 | 本仓库 | 来源 | 授权状态 |
| --- | --- | --- | --- |
| 代码（`index.html`、`app.js`、`i18n.js`、`cloud-*.js`、`sw.js`、`deploy/`、`android/`） | 包含 | 原创 | MIT，可自由使用、修改、商用 |
| **点位数据（`data/markers.js`、`data/i18n-names.js`）** | **包含** | QuestFern、游侠网互动地图、objmap | **非授权内容，见下节** |
| 底图 `data/basemap.jpg`、`data/totk-*.jpg` | 不包含 | 游戏地图贴图 | 版权归任天堂 |
| 要素图标 `data/icons/` | 不包含 | 游侠网互动地图（游戏内造型） | 版权归原整理者 |

### 关于 `data/markers.js` 的重点说明

这是本项目的核心数据，也是**授权状态最需要看清**的一部分。请在使用前读完本节。

**它是什么。** 约 2900 条点位记录，每条包含归一化坐标与展示用文本：本体神庙 120 座（编号、名称、试炼名、塔区、世界坐标）、DLC 16 座、瞭望塔 15、任务 138、神兽 4、驿站 15、村庄 16、大妖精 5、研究所 2、回忆 23、宝箱 1315、怪物 254、营火 112、呀哈哈 900。

**它从哪来。** 神庙相关字段取自 `questfern.com` 公开数据；其余要素的坐标与文本由 `zelda.ali213.net` 互动地图接口换算整理（缩放 2、旋转 90° 后与底图对齐）；英文名取自 `MrCheeze/botw-object-map`，按坐标最近邻匹配（阈值 0.012 归一化单位）。换算与清洗脚本未随仓库分发。

**它不是什么。** 它不是任天堂发布的官方数据，未获得任天堂、QuestFern 或游侠网的任何授权或背书。这些整理者对数据的汇编享有权利，本仓库引用它们**不构成授权**。

**你可以做什么。** 个人游玩时查询点位、在本地运行本项目、基于本仓库代码做技术学习与二次开发。

**请不要做什么。** 不要将 `markers.js` 单独抽出用于商业产品或付费服务；不要再分发为「官方数据」或暗示获得授权；不要用于任何需要数据权利担保的场合。

**为什么仍然公开。** 点位坐标属于事实性数据，相对于地图贴图与美术图标，其版权保护强度与侵权风险明显更低；同时它是本项目可用性的前提。这是有意识的取舍，不是疏忽。

**权利主张与下架。** 若权利人认为本仓库的数据或素材侵犯其权利，请通过仓库 Issue 联系。核实后将立即移除相关内容，不做争辩。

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
| 自建站点 | 同源 `POST /api/feedback` | `<站点>/var/www/<feedback>` 目录 |
| 安卓壳 | `POST <自建站点>/api/feedback`（壳内放开混合内容） | 同上 |
| 发布域 | 云数据库 `feedback` 表 | 云端 |

接收端为 Python 3 标准库实现，systemd 常驻，仅监听 `127.0.0.1`，nginx 以 `location ^~ /api/feedback` 反代，已配置 CORS 与 64 KB 上限。站点根目录与反馈目录分离，清理站点不会误删反馈。

## Android

`android/` 是完整的 WebView 壳源码与构建脚本，不依赖 Android Studio：

```bash
export KS_PASS="你的签名口令"
export KS_DNAME="CN=..., O=..., C=CN"
bash build.sh   # aapt2 → javac → d8 → zipalign → apksigner
```

需要 build-tools 34、platform-34、JDK 17，下载地址与目录约定见 `android/README.md`。APK 成品见 Releases。

壳层处理的六个问题：

1. **Origin 必须是发布域名**：WebView origin 设为发布域，`shouldInterceptRequest` 把资源映射到 `assets/www/`，仅 `.cloud/` 放行真实网络；既满足服务端 Origin 校验，`crypto.subtle` 也因 https 可用。
2. **`window.open` 在 WebView 中无效**：注入 JS 桥，交给系统浏览器或哔哩哔哩客户端。
3. **登录页必须留在 WebView 内**：`www.workbuddy.cn` 不能踢到外部浏览器，否则回跳拿不到会话。
4. **返回键不退历史**：`onBackPressed` 只调用 `window.__shellBack()`，逐层关闭详情卡、图鉴、云面板、设置；无层可关时才「再按一次退出」，并在 `onPageFinished` 执行 `clearHistory()`。
5. **安全退出**：调用 `NativeBridge.exitApp()`，退出前执行 `window.__flushSave()` 跳过 200ms 防抖直接落盘。
6. **视频走原生深链**：`NativeBridge.openVideo(url)` 依次尝试 `bilibili://`（指定包名）→ 换包名 → 不指定包名 → `https://`（指定包名）→ 浏览器；搜索页走 `bilibili://search?keyword=`，`b23.tv` 短链先跟随 302 再解析。

`sw.js` 在 APK 内被拦截返回 404——资源随包分发，Service Worker 只会导致升级后仍显示旧缓存。

## 数据来源

| 内容 | 来源 |
| --- | --- |
| 底图 | 游戏地图贴图（`MrCheeze/botw-object-map`），降采样至 4800×4000 |
| 神庙名称 / 试炼 / 塔区 / 坐标 | `questfern.com` 公开数据 |
| 驿站 / 村庄 / 宝箱 / 怪物 / 任务 / 回忆 | `zelda.ali213.net` 互动地图接口 |
| 神庙 / 塔 / 驿站 / 村庄英文名 | `MrCheeze/botw-object-map`（最近邻匹配） |
| 要素图标 | 同上（游戏内造型） |

坐标换算、聚合与清洗脚本未随仓库分发，`data/markers.js` 为最终产物。

## 王国之泪

顶栏「旷野 / 王泪」分页切换，`?game=totk` 进入，进度独立存储。

| 项 | 内容 |
| --- | --- |
| 点位 | 152 座神庙：地表 120、天空 32 |
| 数据来源 | `questfern.com/data/shrines/totk/zh.json`，平面坐标与游戏地图标记比对，误差 < 1.5 世界单位 |
| 投影 | 与旷野之息同式，`z` 为高度 |
| 配色 | 地表未通关琥珀 / 通关青绿；天空未通关蓝 / 通关浅蓝 |

**三层底图**：ground、depths、sky 各 4800×4000，按当前层自动切换，本仓库不包含。

## 已知限制

- 官方从未公开「神庙编号 → 名称 → 坐标」逐座对应表；DLC 16 座的点位与名称可能互换，详情页提供「名称校正」。
- 路线指引是**静态方位**，不是实时导航：网页无法读取游戏内角色实时坐标。
- 底图为风格化游戏贴图降采样，非官方测绘成果。
- **英文模式下数据正文仍为中文**（怪物名、呀哈哈提示、任务描述），英文数据源不存在。
- 发布域为 HTTPS，浏览器会拦截对 HTTP 自建服务器的请求；该域默认使用 WorkBuddy 云，自建云请用 APK 或自建站点。
- 自签证书会被浏览器拒绝，跨设备使用 HTTPS 自建云需自有域名 + Let's Encrypt。
- 地图在竖屏按宽度铺满，上下余量归入顶栏与进度条区域；不提供「铺满屏幕」模式，否则会裁掉约一半地图宽度。
- 仓库源码不含底图与图标；直接部署源码会显示空白底图与缺图标记，请使用 Releases 的安装包。

## 版本与下载

安装包在 [Releases](https://github.com/johntang123/hyrule-interactive-map/releases) 页面提供，含地图底图与要素图标（随包分发）。目前提供 **v5.31**（`versionCode` 29）；更早版本已下架，不再提供下载。项目累计发布 29 个版本（v5.3 – v5.31），签名一致，可覆盖升级。

**下载即表示你接受上文的版权与免责声明**：本应用为非官方粉丝作品，地图素材版权归任天堂所有，仅限个人游玩使用；请勿转售、二次打包分发或用于任何商业场合。权利人提出异议时，将立即移除 Releases 与本仓库内的相关资源。

| 版本 | versionCode | 要点 |
| --- | --- | --- |
| 5.31 | 29 | 云存储与设置面板改为自适应宽度，不再全屏 |
| 5.30 | 28 | 设置页新增「版权与免责」专章；文案英文化 |
| 5.29 | 27 | 自定义存储一键部署（HTTP/HTTPS）；新增 `/api/sync/ping` |
| 5.28 | 26 | 竖屏不再顶部悬空，地图在顶栏与底栏之间居中 |
| 5.27 | 25 | 存储位置可随时切换，设置页新增入口 |
| 5.26 | 24 | 云存档迁至自建 SQLite，新增存储位置选择 |
| 5.25 | 23 | 多语言（简体中文 / English），攻略源按语言与地区切换 |
| 5.24 | 22 | 神兽图标改用席卡纹样实拍矢量化素材 |
| 5.23 | 21 | 神兽图标改为兽体造型，尺寸 32 → 38 |
| 5.22 | 20 | 全部图层区分完成 / 未完成状态 |

更早版本（5.3–5.21）见提交历史，要点为：云同步、本体/DLC 分层、王泪分页与全量点位、三层底图、原生视频深链、安全退出等。

## 许可

代码部分（`index.html`、`app.js`、`i18n.js`、`cloud-config.js`、`cloud-sync.js`、`cloud-self.js`、`feedback.js`、`sw.js`、`deploy/`、`android/`）采用 MIT 许可，见 `LICENSE`。

**数据与图像素材不在 MIT 范围内**，版权归任天堂及 QuestFern、游侠网等整理者所有。仓库中包含的点位数据仅用于个人游玩辅助；如需商业使用或再分发，请自行取得授权。收到权利人通知将立即移除相关内容。
