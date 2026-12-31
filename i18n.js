/* 个人游戏助手 · 多语言模块
 * 设计要点：
 *  1. 语言只存 localStorage（key: hyrule.lang），值为 zh / en / auto；
 *  2. 切换语言直接整页重载，避免局部重渲染遗漏，动态文案统一走 t()；
 *  3. 静态文案按「中文原文 → 译文」查表，遍历文本节点替换，不改 HTML 结构；
 *  4. 点位名称：中文用数据自带的译名，其它语言查 data/i18n-names.js 的官方英文名；
 *  5. 视频跳转：非中文语言 或 非中国大陆区域 → YouTube 搜索，否则 B 站搜索。
 */
(function () {
  "use strict";

  var LANG_KEY = "hyrule.lang";          /* auto | zh | en */
  var CN_TZ = ["Asia/Shanghai", "Asia/Chongqing", "Asia/Harbin", "Asia/Urumqi", "PRC"];

  var DICT = {
    /* ---------- 顶栏 / 通用 ---------- */
    "个人游戏助手": "Personal Game Assistant",
    "旷野": "Breath of the Wild",
    "王泪": "Tears of the Kingdom",
    "云同步": "Cloud Sync",
    "搜索": "Search",
    "设置": "Settings",
    "关闭": "Close",
    "放大": "Zoom in",
    "缩小": "Zoom out",
    "复位": "Reset view",
    "查看达成率": "Completion",
    "反馈": "Feedback",
    "图鉴": "Codex",
    "出发": "Go",
    "全部": "All",
    "英文名": "English name",
    "游戏坐标": "In-game coords",
    "挑战": "Shrine quest",
    "类别": "Category",
    "序号": "No.",
    "塔区": "Region",
    "编号": "No.",
    "地区": "Area",
    "检索词：": "Search keywords: ",
    "要求": "Requirement",
    "同点位": "Same spot",
    "挑战·": "Quest · ",
    "同一点位另有：": "Also at this spot:",
    "例：": "e.g. ",
    "自动跟随系统语言；切换后页面会重新载入。非中文语言或非中国大陆区域时，攻略跳转使用 YouTube。": "Follows your system language by default. Switching reloads the page. Outside Chinese or outside mainland China, guides open on YouTube.",
    "云存储": "Cloud storage",
    "存储位置": "Storage location",
    "阿里云": "Aliyun (self-hosted)",
    "WorkBuddy 云": "WorkBuddy Cloud",
    "自定义": "Custom",
    "阿里云为自建 SQLite 存储，无需账号；WorkBuddy 云沿用原有账号体系；自定义可指向自建实例。": "Aliyun uses a self-hosted SQLite store with no account; WorkBuddy Cloud keeps the existing account system; Custom can point at your own instance.",
    "服务器地址": "Server address",
    "需实现 /api/sync/status、/pull、/push 三个接口，格式见自建服务端脚本。": "The server must implement /api/sync/status, /pull and /push.; see the self-hosted server script.",
    "同步口令": "Sync passphrase",
    "口令用于区分云端存档，至少 6 位。换设备输入同一口令即可取回；口令丢失无法找回。": "The passphrase identifies your cloud save (6+ characters). Enter the same one on another device to restore it; it cannot be recovered.",
    "保存": "Save",
    "上传到云": "Upload",
    "从云下载": "Download",
    "自动同步": "Auto sync",
    "本机改动后 6 秒内自动上传；打开面板时自动比对版本": "Uploads within 6 seconds of a local change; compares versions when opened.",
    "云端存档：": "Cloud save: ",
    "云端暂无该口令的存档。": "No cloud save for this passphrase yet.",
    "尚未设置口令，设置后才能上传或下载。": "Set a passphrase before uploading or downloading.",
    "正在查询云端状态…": "Checking cloud status…",
    "状态查询失败：": "Status check failed: ",
    "上传失败：": "Upload failed: ",
    "下载失败：": "Download failed: ",
    "已上传": "Uploaded",
    "已从云端下载": "Downloaded from cloud",
    "云端暂无存档": "No cloud save yet",
    "口令至少 6 位": "Passphrase must be at least 6 characters",
    "口令已保存": "Passphrase saved",
    "项": "items",
    "请先设置同步口令": "Set a sync passphrase first",
    "请先填写服务器地址": "Enter a server address first",
    "当前页面为 HTTPS，浏览器会拦截对 HTTP 服务器的请求；请改用 APK 或访问自建站点": "This page is HTTPS, so the browser blocks requests to an HTTP server. Use the APK or open the self-hosted site.",
    "云端存档已被其它设备更新（": "The cloud save was updated by another device (",
    "打开 WorkBuddy 云同步": "Open WorkBuddy Cloud sync",
    "沿用原有账号体系：登录后自动上传，换设备登录同一账号即可取回。": "Uses the existing account system: uploads after sign-in, and restores on another device with the same account.",
    "存储位置可随时切换；切换只改变云端去向，本机进度不受影响。已上传的旧存档不会自动迁移，需在新位置重新上传。": "You can switch storage at any time. Switching only changes where the cloud copy goes; local progress is untouched. Existing cloud saves are not migrated, so upload again in the new location.",
    "更换": "Change",
    "检测连通": "Test connection",
    "一键部署": "Deploy",
    "收起部署": "Hide deploy",
    "一键部署自建服务": "One-click self-hosted deployment",
    "填写服务器信息后生成一条安装命令。命令在本机终端执行，不经过任何第三方；SSH 密码不会上传。": "Fill in the server details to generate one install command. It runs in your own terminal and never passes through a third party; the SSH password is not uploaded.",
    "服务器地址（IP 或域名）": "Server address (IP or domain)",
    "SSH 用户名": "SSH user",
    "SSH 端口": "SSH port",
    "SSH 密码（可选，留空则执行时输入）": "SSH password (optional; blank means you type it when running)",
    "对外协议": "Public protocol",
    "对外端口": "Public port",
    "域名（HTTPS 建议填写）": "Domain (recommended for HTTPS)",
    "申请 Let's Encrypt 免费证书": "Request a free Let's Encrypt certificate",
    "需域名已解析到该服务器、80 端口可达；失败自动退回自签证书": "The domain must already resolve to this server and port 80 must be reachable; falls back to a self-signed certificate.",
    "生成安装命令": "Generate install command",
    "复制命令": "Copy command",
    "部署后检测": "Test after deploy",
    "在电脑终端执行命令（Windows 用 PowerShell，macOS / Linux 用终端）。脚本会自动安装 nginx 与 Python、注册系统服务、放行端口并自检。": "Run the command in a desktop terminal (PowerShell on Windows, Terminal on macOS / Linux). The script installs nginx and Python, registers a system service, opens the port and runs a self-check.",
    "请填写服务器地址": "Enter the server address",
    "请填写 SSH 用户名": "Enter the SSH user",
    "命令已生成": "Command generated",
    "命令已复制": "Command copied",
    "复制失败，请长按选择": "Copy failed; long-press to select",
    "地址已填入": "Address filled in",
    "正在检测…": "Testing…",
    "接口正常，可作为云存储地址": "Endpoint OK, usable as cloud storage",
    "已连通，但返回内容不是本服务；请确认地址指向安装脚本所在站点": "Reachable, but the response is not this service; check the address",
    "无法访问：": "Cannot reach: ",
    "常见原因：未部署、端口未放行、HTTPS 页面访问 HTTP 地址被浏览器拦截。": "Common causes: not deployed, port blocked, or an HTTPS page calling an HTTP address (blocked by the browser).",
    "攻略通过 YouTube 搜索打开；APP 优先模式仅对 B 站生效": "Guides open as a YouTube search. The app-first option applies to Bilibili only.",
    "神庙挑战": "Shrine quest",
    "起点": "Start",
    "委托者": "Given by",

    /* ---------- 图层名 ---------- */
    "本体神庙": "Shrines",
    "DLC 神庙": "DLC Shrines",
    "瞭望塔": "Sheikah Towers",
    "任务": "Quests",
    "神兽": "Divine Beasts",
    "回忆": "Memories",
    "驿站": "Stables",
    "村庄": "Villages",
    "大妖精": "Great Fairies",
    "研究所": "Tech Labs",
    "宝箱": "Chests",
    "怪物": "Monsters",
    "营火": "Campfires",
    "呀哈哈": "Koroks",
    "树根": "Lightroots",
    "洞穴": "Caves",
    "井": "Wells",
    "设施": "Devices",
    "装备": "Equipment",

    /* ---------- 详情卡 ---------- */
    "名称校正": "Rename",
    "B 站看攻略": "Guide on Bilibili",
    "YouTube 看攻略": "Guide on YouTube",
    "标记完成": "Mark done",
    "已完成": "Done",
    "定位居中": "Center on map",
    "路线指引": "Route hint",
    "绑定视频": "Bind video",
    "播放已绑定视频": "Play bound video",
    "分享此点": "Share this point",
    "以地图正北为基准的直线方位；游戏内坐标可直接对照游戏地图左上角。": "Bearing and straight-line distance, north-up. In-game coordinates match the top-left corner of the in-game map.",
    "坐标": "Coordinates",
    "类型": "Type",
    "本体神庙 · ": "Shrine · ",
    "英杰们的诗篇 · DLC 神庙 · ": "Champions' Ballad · DLC Shrine · ",
    "特殊神庙 · ": "Special Shrine · ",
    "和风": "Fair weather",

    /* ---------- 图鉴 ---------- */
    "图鉴 · 查漏": "Codex · Checklist",
    "搜索神庙 / 地标 / 区域": "Search shrines, landmarks, regions",
    "全图呀哈哈": "All Koroks",
    "神庙已通关": "shrines completed",
    "本体": "Base",
    "DLC": "DLC",
    "未分区": "Ungrouped",

    /* ---------- 达成率 ---------- */
    "达成率": "Completion rate",
    "达成率按已勾选条目实时计算，含 14 类要素（本体神庙与 DLC 神庙分列）。": "Live completion based on checked entries across 14 categories (base and DLC shrines counted separately).",
    "宝箱、怪物、营火等为可选统计项，未勾选不影响神庙与呀哈哈的完成度。": "Chests, monsters and campfires are optional and do not affect shrine or Korok completion.",
    "进度保存在本机，可通过设置页导出备份或同步码迁移。": "Progress is stored on this device. Use Settings to export a backup or migrate with a sync code.",

    /* ---------- 设置 ---------- */
    "底图": "Basemap",
    "底图来源": "Basemap source",
    "游戏原版海拉鲁地形图（4800×4000），11 类要素与图标均按像素对齐；也可载入自备图片": "Official Hyrule terrain map (4800×4000); all 11 marker layers are pixel-aligned. You may load your own image.",
    "当前：": "Current: ",
    "游戏原版地图": "Official map",
    "载入图片": "Load image",
    "视频跳转": "Video links",
    "打开方式": "Open with",
    "APP 优先会尝试唤起哔哩哔哩客户端，失败自动回落浏览器": "App first tries the Bilibili app, then falls back to the browser.",
    "浏览器": "Browser",
    "APP 优先": "App first",
    "搜索词模板": "Search template",
    "显示": "Display",
    "只显示未发现": "Only undiscovered",
    "隐藏已勾选的标记，只留待查项，效果同游戏内「未发现」": "Hide checked markers and keep only pending ones, like \"undiscovered\" in game.",
    "数据": "Data",
    "同步码": "Sync code",
    "生成一段短码，在另一台设备粘贴即可还原全部勾选": "Generate a short code and paste it on another device to restore all progress.",
    "生成": "Generate",
    "输入同步码": "Enter sync code",
    "粘贴他机的同步码覆盖当前进度": "Paste a code from another device to overwrite current progress.",
    "输入": "Apply code",
    "进度备份": "Backup",
    "导出为 JSON，可在其他设备导入（含名称校正与绑定视频）": "Export as JSON and import elsewhere, including renames and bound videos.",
    "导出": "Export",
    "导入进度": "Import progress",
    "覆盖当前勾选与绑定视频": "Overwrite current checks and bound videos.",
    "导入": "Import",
    "清空进度": "Clear progress",
    "不可撤销": "Irreversible",
    "清空": "Clear",
    "应用": "App",
    "退出应用": "Quit app",
    "先写入本机存档再退出，避免系统回收进程丢失最后一次勾选": "Writes local save before quitting so the last check is not lost.",
    "安全退出": "Safe exit",
    "语言": "Language",
    "跟随系统": "System",
    "简体中文": "简体中文",
    "English": "English",
    "问题与建议": "Questions & Feedback",
    "提交问题或改进意见，附带运行环境信息": "Report a problem or suggest an improvement, with runtime details attached.",
    "提交内容连同运行环境（游戏、版本、设备、屏幕、已标记数量）一并发送，用于定位问题。请勿填写账号、密码等敏感信息。": "Your message is sent together with runtime details (game, version, device, screen, checked count) to help reproduce the issue. Never include passwords or account data.",
    "问题": "Problem",
    "建议": "Suggestion",
    "其他": "Other",
    "提交": "Submit",
    "描述遇到的问题或改进建议：在哪一步、看到什么、期望是什么": "Describe the problem or suggestion: what you did, what you saw, what you expected.",
    "联系方式（选填，便于回复）": "Contact (optional)",

    /* ---------- 数据说明 ---------- */
    "版本与更新": "Version & updates",
    "游戏库": "Game library",
    "搜索作品": "Search titles",
    "正传": "Mainline",
    "重制": "Remake",
    "衍生": "Spin-off",
    "经典库": "Classics",
    "进入工具": "Open tool",
    "暂无工具": "No tool yet",
    "没有匹配的作品": "No matching titles",
    "本应用暂未提供该作的地图工具，可查看百科与任务攻略。": "No map tool for this title yet; view the wiki and quest guide instead.",
    "确认清空本机保存的当前子图进度？": "Clear saved progress for the current map on this device?",
    "进度仅保存在本机，按当前子图与应用内点位统计，不等于游戏内 100% 完成度。": "Progress is stored on this device for the current map only; it is not the in-game 100% completion.",
    "进度仅保存在本机，按应用内点位统计，不等于游戏内 100% 完成度。": "Progress is stored on this device only and counted from in-app markers; it is not the in-game 100% completion.",
    "说明：本页点位仅涵盖《侠盗猎车手V》单机剧情模式；「猴子马赛克」属于增强版新增收集品，原版无此项。飞碟与奇力耶德山谜团属于探索彩蛋，不计入游戏内 100% 完成度。": "Notes: markers cover GTA V story mode only; Monkey Mosaics are an Enhanced-edition collectible; UFOs and the Mount Chiliad mystery are exploration Easter eggs not counted toward 100% completion.",
    "点击地图点位查看详情；上方切换分层与图层，右上角查看进度与图鉴。": "Tap a marker for details; switch layer maps and marker layers above; progress and atlas are at top right.",
    "进度仅保存在本机，按当前分层与应用内点位统计，不等于游戏内完成度。": "Progress is stored on this device for the current layer map and counted from in-app markers; it is not the in-game completion.",
    "点位与底图来自米游社观测枢官方互动地图（公开数据），仅作个人游玩辅助；版本更新后点位可能变化，请以游戏内为准。": "Map tiles and markers come from the official HoYoLAB Observatory interactive map (public data) for personal reference only; markers may change after game updates.",
    "确认清空本机保存的当前分层进度？": "Clear saved progress for the current layer map on this device?",
    "清空本机地图进度": "Clear saved map progress",
    "收集进度与达成率": "Collection progress",
    "图鉴 · 点位查漏": "Atlas · Checklist",
    "全部图层": "All layers",
    "只看未收集": "Uncollected only",
    "没有符合条件的点位": "No matching markers",
    "已收集": "Collected",
    "点位来自 gta.wiki 各代 GTA 地图资料（社区整理），仅供个人游玩参考；不同版本点位与完成度口径可能不同，以游戏内与官方信息为准。": "Points come from gta.wiki GTA map data (community-compiled) for personal reference only; point sets and completion criteria vary by version, follow the game and official info.",
    "查看 Wiki": "View wiki",
    "百科": "Wiki",
    "任务攻略": "Quest guide",
    "主线": "Main",
    "支线": "Side",
    "随机": "Random",
    "随机任务": "Random events",
    "主线任务": "Main quests",
    "支线任务": "Side quests",
    "搜索任务 / 章节 / 奖励": "Search quests / chapters / rewards",
    "没有匹配的任务": "No matching quests",
    "本作暂无任务攻略。": "No quest guide for this title yet.",
    "提示": "Tip",
    "进度": "Progress",
    "图鉴": "Atlas",
    "已收集": "Collected",
    "标记为已收集": "Mark collected",
    "取消已收集": "Unmark",
    "上一处": "Previous",
    "下一处": "Next",
    "打开地图": "Open map",
    "收集进度与达成率": "Collection progress",
    "图鉴 · 点位查漏": "Atlas · Missing checklist",
    "全部图层": "All layers",
    "只看未收集": "Uncollected only",
    "没有符合条件的点位": "No matching markers",
    "清空本机地图进度": "Clear local map progress",
    "目录": "Contents",
    "进入专区": "Open hub",
    "该分类暂无作品，后续版本扩充": "No titles in this category yet; more will be added.",
    "单机": "Single-player",
    "网游": "Online",
    "主机": "Console",
    "地图": "Maps",
    "大红收藏室": "Red loot hall",
    "枪械": "Weapons",
    "特殊收集品": "Special collectibles",
    "彩蛋任务": "Easter-egg quests",
    "概览": "Overview",
    "大红馆": "Red Loot Hall",
    "武器库": "Armory",
    "任务": "Quests",
    "收集品": "Collectibles",
    "活动": "Events",
    "攻略": "Guides",
    "当前赛季": "Current season",
    "查看官方公告": "Official announcements",
    "官方渠道与账号功能": "Official channels & account tools",
    "官方小程序": "Official mini program",
    "打开": "Open",
    "官方入口": "Official links",
    "起": "onwards",
    "活动时间与规则以游戏内公告为准；已结束活动仅作记录。": "Event times and rules follow in-game notices; ended events are archived only.",
    "攻略要点整理自官方公告；完整攻略、改枪码与任务线路以官方小程序攻略站与游戏内为准。": "Guide highlights are compiled from official notices; full guides and weapon codes live in the official mini program and in-game.",
    "赛季任务": "Season quests",
    "任务线、彩蛋链与限时行动": "Quest lines, easter eggs & limited ops",
    "活动日历": "Event calendar",
    "S12 活动与开放时间": "S12 events and schedule",
    "地图工具": "Map tool",
    "烽火地带 / 全面战场": "Operations / Warfare",
    "红色收藏品图鉴": "Red collectible catalog",
    "枪械口径与定位": "Calibers and roles",
    "攻略百科": "Guides & wiki",
    "新兵手册与官方入口": "Recruit handbook & official links",
    "查看当前分类": "Search this category",
    "本地地图工具 · 烽火地带（离线可用）": "Local map tool · Operations (offline)",
    "个点位": "points",
    "离线地图": "offline map",
    "条件": "Condition",
    "点位": "Point",
    "区域快速定位": "Jump to area",
    "没有匹配的内容": "Nothing matches",
    "搜索当前分类": "Search this category",
    "难度": "Difficulty",
    "前置": "Requires",
    "奖励": "Reward",
    "占用": "Size",
    "格": "cells",
    "来源": "Source",
    "首领": "Boss",
    "打开官方交互地图": "Open official interactive map",
    "最大": "Max",
    "本作暂无 Wiki 条目。": "No wiki entry for this title yet.",
    "上手要点": "Getting started",
    "立即更新": "Update now",
    "稍后": "Later",
    "正在下载更新 v": "Downloading v",
    "当前 v": "Current v",
    "去设置": "Open settings",
    "更新失败": "Update failed",
    "重试": "Retry",
    "下载完成，正在调起安装…": "Download complete, opening installer…",
    "需要允许安装未知应用": "Allow installing unknown apps",
    "每次启动自动检查一次，发现新版本时在底部以气泡提示；下载与安装由你决定。": "Checked once on every launch; new versions are shown in a bottom bubble. Downloading and installing is up to you.",
    "每次启动自动检查一次，也可手动检查更新。": "Checked once on every launch; you can also check manually.",

    "，可在设置中更新": " — open Settings to update.",
    "当前版本": "Current version",
    "检查更新": "Check for updates",
    "检查中…": "Checking…",
    "正在检查更新…": "Checking for updates…",
    "已是最新版本。": "You are on the latest version.",
    "发现新版本 v": "New version v",
    "，是否下载并安装由你决定。": " is available — downloading and installing is up to you.",
    "下载并安装": "Download & install",
    "正在下载更新包：": "Downloading update: ",
    "下载完成，正在调起安装。": "Download complete, launching installer.",
    "已调起系统安装器，请按提示完成安装。": "The system installer is open; follow the prompts.",
    "需要允许「安装未知应用」后才能继续，已为你打开设置页。": "Allow \"install unknown apps\" to continue; the settings page has been opened.",
    "打开安装权限设置": "Open install permission",
    "更新失败：": "Update failed: ",
    "未知错误": "unknown error",
    "可手动检查，或在下方开启自动更新。": "Check manually, or enable auto update below.",
    "网页版无需更新，安装 APK 后可获得自动更新。": "The web version needs no updates; install the APK for auto updates.",
    "自动检查更新": "Auto check for updates",
    "启动后静默检查；发现新版本仅提示，下载与安装由你决定": "Checks silently after launch; if a new version exists it only notifies you — you decide whether to download and install.",
    "在线更新仅在安装版中可用。若你在浏览器中使用，请下载安装包获得自动更新。": "Online updates work only in the installed app. In a browser, download the APK to get auto updates.",
    "本应用为非官方粉丝作品": "This is an unofficial fan project",
    "，与任天堂株式会社无任何隶属、授权或背书关系。": ", with no affiliation, license or endorsement from Nintendo Co., Ltd.",
    "地图底图、要素图标及其它美术素材：《塞尔达传说》系列相关权利归任天堂所有，本应用仅作个人游玩辅助展示。": "Map imagery, marker icons and other art assets: rights in The Legend of Zelda series belong to Nintendo; they are shown here only as a personal play aid.",
    "点位与文本数据：整理自 QuestFern、游侠网互动地图（zelda.ali213.net）、botw-object-map 等公开来源，汇编权利归原整理者。": "Marker and text data: compiled from public sources such as QuestFern, Ali213's interactive map (zelda.ali213.net) and botw-object-map; compilation rights belong to their compilers.",
    "程序代码：MIT 许可。": "Application code: MIT license.",
    "本应用完全免费，不含内购、广告与任何商业用途；请勿将本应用或其素材用于商业目的或再分发。": "This app is completely free, with no purchases, ads or commercial use; do not use it or its assets commercially or redistribute them.",
    "若权利人认为本应用内容侵犯其权利，请联系删除，我们将立即下架，不作争辩。": "If a rights holder believes this app infringes, contact us for removal; we will take it down immediately without argument.",
    "使用本应用即表示你已知悉：它不含任何官方授权，使用风险自负。": "Using this app means you understand it carries no official license and you accept the risk.",
    "数据说明": "About the data",
    "底图：游戏原版海拉鲁地形图，4800×4000，标记与像素严格对齐。": "Basemap: the official Hyrule terrain map at 4800×4000, markers pixel-aligned.",
    "神庙 136 处，本体与 DLC 分为两个图层独立开关：本体 120 座（琥珀／完成转蓝），DLC 16 座（深紫／完成转亮紫），各自独立达成率。名称、试炼、塔区、坐标取自 QuestFern 官方数据。": "136 shrines in two independent layers: 120 base (amber, turns blue when done) and 16 DLC (violet, turns blue when done), each with its own completion. Names, trials, regions and coordinates come from QuestFern.",
    "其它 11 类要素与全部图标：取自游侠网塞尔达互动地图（zelda.ali213.net），坐标已换算对齐。": "The other 11 categories and all icons come from the Ali213 Zelda interactive map (zelda.ali213.net); coordinates have been re-projected.",
    "呀哈哈 900 颗均为游戏实体坐标，每颗附所在地区与解谜方法。": "All 900 Koroks use in-game coordinates, each with its region and puzzle hint.",
    "任务 138 处（主线 20 / 神庙任务 42 / 支线 89），同一点位的多个任务已合并，详情卡列出全部；地图上以圆形徽章标注：金为主线、青为神庙任务、浅蓝为支线。": "138 quest points (20 main / 42 shrine / 89 side). Multiple quests at one spot are merged and listed in the detail card; on the map, gold = main, teal = shrine, light blue = side.",
    "达成率按 14 类要素分别统计，点击左下角进度环查看。": "Completion is tracked across 14 categories; tap the progress ring at the bottom left.",
    "路线指引给出以地图正北为基准的方位与直线距离；因网页无法读取游戏内角色实时位置，无法做到逐步导航。": "Route hints give a north-up bearing and straight-line distance. The page cannot read your in-game position, so turn-by-turn navigation is not possible.",
    "数据与图标版权归任天堂及各自整理者，仅供个人游玩辅助。": "Data and icons are copyrighted by Nintendo and their respective compilers, provided for personal play aid only.",
    "本地进度较多，建议导出备份": "Local progress is large; consider exporting a backup",
    "底图加载失败：请检查 data/basemap.jpg": "Failed to load the basemap: check data/basemap.jpg",
    "视图已复位": "View reset",
    "链接已复制，可直接分享": "Link copied",
    "已取消绑定": "Binding removed",
    "已绑定该条目的专属视频": "Video bound to this entry",
    "当前环境不支持退出": "Exit is not supported here",
    "底图已载入": "Basemap loaded",
    "同步码无效或长度不足": "Invalid or too-short sync code",
    "进度已导出": "Progress exported",
    "进度已导入": "Progress imported",
    "文件格式不正确": "Wrong file format",
    "进度已清空": "Progress cleared",
    "链接中的点位已不存在": "That point no longer exists",
    "双指缩放 · 拖动平移 · 点击标记查看详情": "Pinch to zoom · drag to pan · tap a marker for details",
    "已复制": "Copied",
    "分享码": "Share code",

    /* ---------- 区域名 ---------- */
    "海布拉": "Hebra",
    "塔邦挞": "Tabantha",
    "格鲁德": "Gerudo",
    "格鲁德沙漠": "Gerudo Desert",
    "格鲁德高地": "Gerudo Highlands",
    "荒野": "Wasteland",
    "海拉鲁丘陵": "Ridgeland",
    "海拉鲁大森林": "Great Hyrule Forest",
    "中央海拉鲁": "Central Hyrule",
    "初始台地": "Great Plateau",
    "海利亚湖": "Lake Hylia",
    "拉聂尔": "Lanayru",
    "双子山": "Dueling Peaks",
    "奥尔汀": "Eldin",
    "费罗尼": "Faron",
    "哈特诺": "Hateno",
    "阿卡莱": "Akkala",
    "海拉鲁": "Hyrule",

    /* ---------- 王泪专有 ---------- */
    "地上": "Surface",
    "地下": "Depths",
    "天空": "Sky",
    "龙之泪": "Dragon's Tears",
    "大妖精泉": "Great Fairy Fountain",
    "聚落": "Settlement",

    /* ---------- 其它 ---------- */
    "点位": "Marker",
    "地标": "Landmark",
    "无匹配结果": "No matches",
    "试炼": "Trial",
    "主线任务": "Main quest",
    "神庙任务": "Shrine quest",
    "支线任务": "Side quest",
    "神庙": "Shrine",
    "名称": "Name",
    "已标记完成": "Marked done",
    "已取消完成": "Unmarked",
    "已提交": "Submitted",
    "。感谢反馈。": " Thanks for the feedback.",
    "提交成功": "Submitted",
    "提交中…": "Submitting…",
    "请至少填写 4 个字，便于定位问题。": "Please write at least 4 characters so we can locate the issue.",
    "当前环境未提供提交通道": "No submission channel available here",
    "提交失败：": "Submission failed: ",
    "网络异常": "network error",
    "。内容已保留，可稍后重试，或复制内容另存。": ". Your text is kept; retry later or copy it elsewhere.",
    "语音": "Voice",
  };

  /* 带拼接后缀的动态文案：单独维护，避免整句查表失败 */
  var PREFIX = {
    "同步码已复制，共 ": "Sync code copied (",
    "已同步：共 ": "Synced (",
    "已校正为「": "Renamed to \"",
    "搜索 ": "Search: "
  };

  var lang = "zh";
  var names = window.BOTW_NAMES || {};
  var origins = (typeof WeakMap === "function") ? new WeakMap() : null;
  var attrOrigins = (typeof WeakMap === "function") ? new WeakMap() : null;

  function readPref() {
    try { return localStorage.getItem(LANG_KEY) || "auto"; } catch (e) { return "auto"; }
  }

  function detect() {
    var q = new URLSearchParams(location.search).get("lang");
    if (q === "zh" || q === "en") { lang = q; return; }
    var pref = readPref();
    if (pref === "zh" || pref === "en") { lang = pref; return; }
    var nav = (navigator.language || "zh").toLowerCase();
    lang = nav.indexOf("zh") === 0 ? "zh" : "en";
  }

  function t(s) {
    if (!s) return s;
    if (lang === "zh") return s;
    if (Object.prototype.hasOwnProperty.call(DICT, s)) return DICT[s];
    for (var k in PREFIX) {
      if (s.indexOf(k) === 0) return PREFIX[k] + s.slice(k.length) + (k === "已校正为「" ? "\"" : ")");
    }
    return s;
  }

  /* 点位名称：中文用数据集自带译名，其它语言用官方英文名 */
  function nameOf(id, fallback) {
    if (lang === "zh") return fallback || "";
    return names[id] || fallback || "";
  }

  function isMainland() {
    try {
      var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
      return CN_TZ.indexOf(tz) >= 0;
    } catch (e) { return false; }
  }

  /* 视频源：非中文语言或非中国大陆 → YouTube */
  function videoSource() {
    return (lang !== "zh" || !isMainland()) ? "youtube" : "bilibili";
  }

  function guideUrl(term) {
    var q = encodeURIComponent(term || "塞尔达传说 神庙");
    if (videoSource() === "youtube") {
      return "https://www.youtube.com/results?search_query=" + encodeURIComponent(term + " Zelda TotK/BotW guide");
    }
    return "https://search.bilibili.com/all?keyword=" + q;
  }

  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var raw = origins ? origins.get(node) : null;
      if (raw === null || raw === undefined) {
        if (!/[\u4e00-\u9fa5]/.test(node.nodeValue)) return;
        raw = node.nodeValue;
        if (origins) origins.set(node, raw);
      }
      var src = raw.trim();
      var out = t(src);
      var target = (out !== src) ? raw.replace(src, out) : raw;
      if (node.nodeValue !== target) node.nodeValue = target;
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;

    ["placeholder", "title", "aria-label"].forEach(function (a) {
      var v = node.getAttribute && node.getAttribute(a);
      if (!v || !/[\u4e00-\u9fa5]/.test(v)) return;
      var os = attrOrigins ? attrOrigins.get(node) : null;
      if (!os) { os = {}; if (attrOrigins) attrOrigins.set(node, os); }
      if (!(a in os)) os[a] = v;
      var tr = t(os[a]) || os[a];
      if (node.getAttribute(a) !== tr) node.setAttribute(a, tr);
    });

    for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
  }

  function apply() {
    document.documentElement.setAttribute("lang", lang === "zh" ? "zh-CN" : "en");
    walk(document.body);
    var title = document.title;
    if (lang !== "zh" && /[\u4e00-\u9fa5]/.test(title)) {
      document.title = title.replace("个人游戏助手", "Personal Game Assistant")
        .replace("塞尔达传说：旷野之息", "The Legend of Zelda: Breath of the Wild")
        .replace("塞尔达传说：王国之泪", "The Legend of Zelda: Tears of the Kingdom");
    }
  }

  function setLang(next) {
    try { localStorage.setItem(LANG_KEY, next); } catch (e) { /* 忽略 */ }
    location.reload();
  }

  detect();

  window.I18N = {
    t: t,
    lang: function () { return lang; },
    nameOf: nameOf,
    isMainland: isMainland,
    videoSource: videoSource,
    guideUrl: guideUrl,
    setLang: setLang,
    pref: readPref,
    apply: apply,
    source: DICT
  };

  /* 语言选择按钮：data-lang=auto|zh|en */
  function bindLangButtons() {
    var pref = readPref();
    var btns = document.querySelectorAll(".js-lang");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.classList.toggle("on", b.getAttribute("data-lang") === pref);
      b.addEventListener("click", function (e) {
        setLang(e.currentTarget.getAttribute("data-lang"));
      });
    }
  }

  /* app.js 会重建芯片、图鉴、HUD 等节点，因此需要持续观察并补译 */
  var pending = false, busy = false;
  function observe() {
    if (!window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (busy || pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false; busy = true;
        walk(document.body);
        busy = false;
      });
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { apply(); bindLangButtons(); observe(); });
  } else {
    apply(); bindLangButtons(); observe();
  }
})();
