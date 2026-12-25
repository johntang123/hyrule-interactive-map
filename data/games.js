/* 游戏库清单：塞尔达系列（主机）与三角洲行动（网游）等
 * cat 为一级分类：console 主机 / online 网游 / single 单机
 * tool 字段为 null 表示本应用暂无该作工具；botw/totk 对应地图工具，delta 进入三角洲行动专区。
 */
window.GAMES = [
  {
    id: "delta", zh: "三角洲行动", en: "Delta Force",
    year: "2024", date: "2024-09-26", plat: "PC / iOS / Android",
    kind: "online", cat: "online", note: "战术射击 · 烽火地带 / 全面战场", tool: "delta",
    accent: "#5fd28a", tag: "PC"
  },
  {
    id: "gta1", zh: "侠盗猎车手（单机版）", en: "Grand Theft Auto",
    year: "1997", date: "1997-10-21", plat: "PC (MS-DOS / Windows) / PS1 / GBC",
    kind: "main", cat: "single", note: "系列初代 · 俯视犯罪沙盒 · 仅单机剧情", tool: null,
    accent: "#e0b063", tag: "PC"
  },
  {
    id: "gta2", zh: "侠盗猎车手2（单机版）", en: "Grand Theft Auto 2",
    year: "1999", date: "1999-10-22", plat: "PC / PS1 / Dreamcast / GBC",
    kind: "main", cat: "single", note: "未来都市 · 帮派声望 · 仅单机剧情", tool: null,
    accent: "#e07a5f", tag: "PC"
  },
  {
    id: "gta3", zh: "侠盗猎车手III（单机版）", en: "Grand Theft Auto III",
    year: "2001", date: "2001-10-22", plat: "PS2 / PC / Xbox / iOS / Android",
    kind: "main", cat: "single", note: "3D 开放世界开山作 · 仅单机剧情", tool: null,
    accent: "#6fb7e0", tag: "PS2"
  },
  {
    id: "gtavc", zh: "侠盗猎车手：罪恶都市（单机版）", en: "Grand Theft Auto: Vice City",
    year: "2002", date: "2002-10-27", plat: "PS2 / PC / Xbox / iOS / Android",
    kind: "main", cat: "single", note: "1986 罪恶都市 · 仅单机剧情", tool: null,
    accent: "#e58fb0", tag: "PS2"
  },
  {
    id: "gtaadv", zh: "侠盗猎车手Advance（单机版）", en: "Grand Theft Auto: Advance",
    year: "2004", date: "2004-10-26", plat: "Game Boy Advance",
    kind: "spin", cat: "single", note: "掌机外传 · 2000 自由城 · 仅单机剧情", tool: null,
    accent: "#b0a4e0", tag: "GBA"
  },
  {
    id: "gtasa", zh: "侠盗猎车手：圣安地列斯（单机版）", en: "Grand Theft Auto: San Andreas",
    year: "2004", date: "2004-10-26", plat: "PS2 / PC / Xbox / iOS / Android",
    kind: "main", cat: "single", note: "三城一州 · 帮派与人生模拟 · 仅单机剧情", tool: null,
    accent: "#7fc98f", tag: "PS2"
  },
  {
    id: "gtalcs", zh: "侠盗猎车手：自由城故事（单机版）", en: "Grand Theft Auto: Liberty City Stories",
    year: "2005", date: "2005-10-24", plat: "PSP / PS2",
    kind: "spin", cat: "single", note: "掌机外传 · 1998 自由城 · 仅单机剧情", tool: null,
    accent: "#c9a86f", tag: "PSP"
  },
  {
    id: "gtavcs", zh: "侠盗猎车手：罪恶都市传奇（单机版）", en: "Grand Theft Auto: Vice City Stories",
    year: "2006", date: "2006-10-31", plat: "PSP / PS2",
    kind: "spin", cat: "single", note: "掌机外传 · 1984 罪恶都市 · 仅单机剧情", tool: null,
    accent: "#e08fb8", tag: "PSP"
  },
  {
    id: "gta4", zh: "侠盗猎车手IV（单机版）", en: "Grand Theft Auto IV",
    year: "2008", date: "2008-04-29", plat: "PS3 / Xbox 360 / PC",
    kind: "main", cat: "single", note: "HD 时代自由城 · 含 TLAD / TBOGT 单机章节", tool: null,
    accent: "#8fa8c0", tag: "PS3"
  },
  {
    id: "gtacw", zh: "侠盗猎车手：血战唐人街（单机版）", en: "Grand Theft Auto: Chinatown Wars",
    year: "2009", date: "2009-03-17", plat: "Nintendo DS / PSP / iOS / Android",
    kind: "spin", cat: "single", note: "掌机外传 · 俯视自由城 · 仅单机剧情", tool: null,
    accent: "#e0b84f", tag: "NDS"
  },
  {
    id: "gta5", zh: "侠盗猎车手V（单机版）", en: "Grand Theft Auto V",
    year: "2013", date: "2013-09-17", plat: "PC / PS5 / Xbox Series / PS4 / Xbox One / PS3 / Xbox 360",
    kind: "main", cat: "single", note: "仅单机剧情模式 · 本地地图 / 64 条任务攻略", tool: "gta5",
    accent: "#7fc9a0", tag: "PC"
  },
  {
    id: "gta6", zh: "侠盗猎车手VI（单机版）", en: "Grand Theft Auto VI",
    year: "2026", date: "2026-11-19", plat: "PS5 / Xbox Series X|S",
    kind: "main", cat: "single", note: "雷奥奈达州双主角 · 仅单机剧情", tool: null,
    accent: "#e685b5", tag: "PS5"
  },
  {
    id: "botw", zh: "塞尔达传说 旷野之息", en: "Breath of the Wild",
    year: "2017", date: "2017-03-03", plat: "Switch / Switch 2",
    kind: "main", cat: "console", note: "开放世界原点", tool: "botw", accent: "#e0a644"
  },
  {
    id: "totk", zh: "塞尔达传说 王国之泪", en: "Tears of the Kingdom",
    year: "2023", date: "2023-05-12", plat: "Switch / Switch 2",
    kind: "main", cat: "console", note: "三层地形", tool: "totk", accent: "#7fd8a0"
  },
  {
    id: "eow", zh: "塞尔达传说 智慧的再现", en: "Echoes of Wisdom",
    year: "2024", date: "2024-09-26", plat: "Switch",
    kind: "main", cat: "console", note: "首位可操作塞尔达", tool: null, accent: "#c9a7f0"
  },
  {
    id: "oot", zh: "塞尔达传说 时之笛（重制）", en: "Ocarina of Time",
    year: "2026", date: "2026-11-05", plat: "Switch 2",
    kind: "remake", cat: "console", note: "完全重制，独占", tool: null, accent: "#9fd0ff"
  },
  {
    id: "ss", zh: "塞尔达传说 御天之剑 HD", en: "Skyward Sword HD",
    year: "2021", date: "2021-07-16", plat: "Switch",
    kind: "remake", cat: "console", note: "体感与按键双操作", tool: null, accent: "#f3c969"
  },
  {
    id: "la", zh: "塞尔达传说 织梦岛", en: "Link's Awakening",
    year: "2019", date: "2019-09-20", plat: "Switch",
    kind: "remake", cat: "console", note: "黏土风格重制", tool: null, accent: "#8fd6c8"
  },
  {
    id: "aoc", zh: "塞尔达无双 灾厄启示录", en: "Age of Calamity",
    year: "2020", date: "2020-11-20", plat: "Switch",
    kind: "spin", cat: "console", note: "百年前的大灾厄", tool: null, accent: "#f08a72"
  },
  {
    id: "hw", zh: "塞尔达无双 海拉鲁全明星", en: "Hyrule Warriors: Definitive",
    year: "2018", date: "2018-05-18", plat: "Switch",
    kind: "spin", cat: "console", note: "合集豪华版", tool: null, accent: "#e2a0b8"
  },
  {
    id: "aoi", zh: "塞尔达无双 封印战记", en: "Age of Imprisonment",
    year: "2025", date: "2025-11-06", plat: "Switch 2",
    kind: "spin", cat: "console", note: "王国之泪前传，独占", tool: null, accent: "#b48cf0"
  },
  {
    id: "coh", zh: "凯登丝勇闯海拉鲁", en: "Cadence of Hyrule",
    year: "2019", date: "2019-06-13", plat: "Switch",
    kind: "spin", cat: "console", note: "节奏地牢跨界", tool: null, accent: "#8fb8f0"
  },
  {
    id: "loz", zh: "塞尔达传说（初代）", en: "The Legend of Zelda",
    year: "1986", date: "NSO", plat: "NES 经典库",
    kind: "classic", cat: "console", note: "一切的原点", tool: null, accent: "#d9b866"
  },
  {
    id: "zelda2", zh: "林克的冒险", en: "Zelda II: The Adventure of Link",
    year: "1987", date: "NSO", plat: "NES 经典库",
    kind: "classic", cat: "console", note: "横版动作", tool: null, accent: "#c98f6a"
  },
  {
    id: "altp", zh: "众神的三角力量", en: "A Link to the Past",
    year: "1991", date: "NSO", plat: "SNES 经典库",
    kind: "classic", cat: "console", note: "系列公认基石", tool: null, accent: "#8fc98f"
  },
  {
    id: "dx", zh: "织梦岛 DX", en: "Link's Awakening DX",
    year: "1998", date: "NSO", plat: "Game Boy 经典库",
    kind: "classic", cat: "console", note: "GBC 彩色版", tool: null, accent: "#9ad7c4"
  },
  {
    id: "ooa", zh: "不可思议的果实 大地之章", en: "Oracle of Seasons",
    year: "2001", date: "NSO", plat: "Game Boy 经典库",
    kind: "classic", cat: "console", note: "双版本联动", tool: null, accent: "#d4c27a"
  },
  {
    id: "oos", zh: "不可思议的果实 时空之章", en: "Oracle of Ages",
    year: "2001", date: "NSO", plat: "Game Boy 经典库",
    kind: "classic", cat: "console", note: "双版本联动", tool: null, accent: "#c9a2e0"
  },
  {
    id: "oot64", zh: "时之笛（N64 原版）", en: "Ocarina of Time (N64)",
    year: "1998", date: "NSO", plat: "N64 经典库 · 扩充包",
    kind: "classic", cat: "console", note: "3D 塞尔达起点", tool: null, accent: "#9fc4e8"
  },
  {
    id: "mm", zh: "姆吉拉的假面", en: "Majora's Mask",
    year: "2000", date: "NSO", plat: "N64 经典库 · 扩充包",
    kind: "classic", cat: "console", note: "三日循环", tool: null, accent: "#b4a2e0"
  },
  {
    id: "fsa", zh: "众神的三角力量与四支剑", en: "A Link to the Past & Four Swords",
    year: "2003", date: "NSO", plat: "GBA 经典库 · 扩充包",
    kind: "classic", cat: "console", note: "多人合作", tool: null, accent: "#8fc9a8"
  },
  {
    id: "tmc", zh: "不可思议的帽子", en: "The Minish Cap",
    year: "2004", date: "NSO", plat: "GBA 经典库 · 扩充包",
    kind: "classic", cat: "console", note: "缩小冒险", tool: null, accent: "#a8d78f"
  },
  {
    id: "ww", zh: "风之律动", en: "The Wind Waker",
    year: "2002", date: "NSO", plat: "GameCube 经典库 · 仅 Switch 2",
    kind: "classic", cat: "console", note: "GC 原版，非 HD", tool: null, accent: "#7fc9e0"
  }
];
