#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""构建《原神》分层本地地图：米游社观测枢官方地图瓦片（7 个分层）+ 点位数据（精选图层）。

数据来源：米游社观测枢互动地图（webstatic.mihoyo.com/ys/app/interactive-map）公开接口
  - v3 /map/info?id=<map_id>     地图元数据（detail_v2：total_size / origin / map_version）
  - v1 /map/point/list?id=<map_id> 点位（x_pos / y_pos / label_id）
  - v1 /map/label/tree?id=<map_id> 分类树（label_id → 名称）
底图瓦片：https://act-webstatic.mihoyo.com/ys-map-op/map/<id>/<map_version>/<col>_<row>_N<level>.webp
输出：
  - data/genshin/<key>.webp      7 张分层底图
  - data/genshin-map.js          window.GENSHIN_MAPS
用法：python tools/build-genshin-map.py [--skip-images]
原始数据与瓦片缓存于 HyruleMap/tmp/ys-cache/（可用 --no-cache 忽略旧缓存）。
"""
import os, sys, io, json, time, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)                         # app/zelda-botw-tool
ROOT = os.path.dirname(os.path.dirname(APP))        # HyruleMap
CACHE = os.path.join(ROOT, "tmp", "ys-cache")
OUTDIR = os.path.join(APP, "data", "genshin")
OUTJS = os.path.join(APP, "data", "genshin-map.js")
os.makedirs(CACHE, exist_ok=True)
os.makedirs(OUTDIR, exist_ok=True)

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
      "Referer": "https://webstatic.mihoyo.com/"}
API_V3 = "https://waf-api-takumi.mihoyo.com/common/map_user/ys_obc/v3/map/info?map_id=%d&app_sn=ys_obc&lang=zh-cn"
API_PTS = "https://api-takumi.mihoyo.com/common/map_user/ys_obc/v1/map/point/list?map_id=%d&app_sn=ys_obc&lang=zh-cn"
API_TREE = "https://api-takumi.mihoyo.com/common/map_user/ys_obc/v1/map/label/tree?map_id=%d&app_sn=ys_obc&lang=zh-cn"
TILE = "https://act-webstatic.mihoyo.com/ys-map-op/map/%d/%s/%d_%d_N%d.webp"

# key, api id, 中文名, 副标题, 瓦片层级 N（4=最缩略，0=原始），背景色
MAPS = [
    {"id": "teyvat", "api": 2, "name": "提瓦特大地图", "sub": "地表", "level": 2, "bg": (16, 23, 31)},
    {"id": "enkanomiya", "api": 7, "name": "渊下宫", "sub": "地下层", "level": 1, "slices": True, "bg": (18, 24, 31)},
    {"id": "chasm", "api": 9, "name": "层岩巨渊·地下矿区", "sub": "地下层", "level": 1, "slices": True, "bg": (18, 24, 31)},
    {"id": "oldsea", "api": 34, "name": "旧日之海", "sub": "地下层", "level": 1, "slices": True, "bg": (18, 24, 31)},
    {"id": "sacred", "api": 36, "name": "远古圣山", "sub": "分层", "level": 1, "bg": (18, 24, 31)},
    {"id": "temple", "api": 37, "name": "空之神殿", "sub": "分层", "level": 1, "bg": (18, 24, 31)},
    {"id": "frostmoon", "api": 40, "name": "霜月", "sub": "分层", "level": 1, "bg": (18, 24, 31)},
]

# 图层定义：key, 名称, 单字 glyph, 颜色, 对应 label_id 列表, 说明
LAYERS = {
    "teyvat": [
        ("statue", "七天神像", "像", "#ffd166", [2], "全图 64 座七天神像，点亮后解锁区域地图；供奉神瞳可提升体力上限。"),
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "全图 682 个传送锚点，点亮后可用于快速传送。"),
        ("domain", "秘境", "秘", "#c9a7f0", [154], "全图 76 处秘境，是一次性秘境、圣遗物秘境与深境螺旋等的入口。"),
        ("anemo", "风神瞳", "风", "#7fd6c2", [5], "蒙德地区 66 个风神瞳，供奉风神像提升体力上限。"),
        ("geo", "岩神瞳", "岩", "#e0b05c", [6], "璃月地区 131 个岩神瞳，供奉岩神像提升体力上限。"),
        ("electro", "雷神瞳", "雷", "#b49cf0", [194], "稻妻地区 181 个雷神瞳，供奉雷神像提升体力上限。"),
        ("dendro", "草神瞳", "草", "#8fd06f", [403], "须弥地区 271 个草神瞳，供奉草神像提升体力上限。"),
        ("hydro", "水神瞳", "水", "#6fb7f0", [508], "枫丹地区 225 个水神瞳，供奉水神像提升体力上限。"),
        ("pyro", "火神瞳", "火", "#f08a6a", [626], "纳塔地区 249 个火神瞳，供奉火神像提升体力上限。"),
        ("moon", "月神瞳", "月", "#d9c2f0", [694], "挪德卡莱地区 197 个月神瞳，供奉月神像提升体力上限。"),
        ("cryo", "冰神瞳", "冰", "#9fe0f0", [833], "至冬地区 230 个冰神瞳，供奉冰神像提升体力上限。"),
        ("shrine", "地灵龛", "龛", "#ffb05c", [8, 9, 212, 411, 509, 577, 703, 835], "各国地灵龛共 72 座，使用对应钥匙开启可获得原石与圣遗物。"),
        ("sanctum", "地区圣所", "圣", "#ffcf7a", [158, 316, 414, 467, 662, 816], "忍冬之树、神樱、梦之树、甘露池、源火之座、银月之庭等地区供奉地标。"),
        ("agate", "绯红玉髓", "髓", "#f08a8a", [141], "龙脊雪山 80 个绯红玉髓，供奉忍冬之树获取奖励。"),
        ("tablet", "圣章石", "章", "#b4a2e0", [429], "须弥沙漠 108 块圣章石，用于解锁赤王陵与沙漠遗迹。"),
        ("plume", "净光翎", "翎", "#a7f08f", [470], "沉玉谷 36 个净光翎，供奉降灵坛获取奖励。"),
        ("carp", "苍灵鲤", "鲤", "#8fd8ff", [554], "璃月 50 条苍灵鲤，用于供奉与探索奖励。"),
        ("silk", "旋曜玉帛", "帛", "#e58fb0", [356], "全图 145 个旋曜玉帛，可在尘歌壶中用于兑换奖励。"),
        ("cave", "洞口", "洞", "#c9c9c9", [410], "提瓦特各处地下与洞窟入口，便于对照分层地图。"),
    ],
    "enkanomiya": [
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "渊下宫的 24 个传送锚点。"),
        ("key", "键纹", "键", "#c9a7f0", [320, 325, 326, 327, 328], "渊下宫键纹 5 类共 59 处，用于开启各处机关与封印。"),
        ("cave", "洞口", "洞", "#c9c9c9", [410], "渊下宫的出入口与洞口。"),
    ],
    "chasm": [
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "层岩巨渊·地下矿区的 15 个传送锚点。"),
        ("lumen", "流明晶石", "晶", "#7fd6c2", [357], "地下矿区 83 个流明晶石，用于提升流明石触媒等级。"),
    ],
    "oldsea": [
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "旧日之海的 17 个传送锚点。"),
        ("hydro", "水神瞳", "水", "#6fb7f0", [508], "旧日之海的水神瞳 46 个。"),
        ("shrine", "地灵龛", "龛", "#ffb05c", [509], "旧日之海的枫丹地灵龛。"),
        ("silk", "旋曜玉帛", "帛", "#e58fb0", [356], "旧日之海的旋曜玉帛 4 个。"),
    ],
    "sacred": [
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "远古圣山的 19 个传送锚点。"),
        ("pyro", "火神瞳", "火", "#f08a6a", [626], "远古圣山的火神瞳 22 个。"),
        ("cave", "洞口", "洞", "#c9c9c9", [410], "远古圣山的洞口。"),
    ],
    "temple": [
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "空之神殿的 20 个传送锚点。"),
        ("silk", "旋曜玉帛", "帛", "#e58fb0", [356], "空之神殿的旋曜玉帛 4 个。"),
        ("cave", "洞口", "洞", "#c9c9c9", [410], "空之神殿的洞口与出入口。"),
    ],
    "frostmoon": [
        ("waypoint", "传送锚点", "锚", "#8fd8ff", [3], "霜月地区的 33 个传送锚点。"),
        ("moon", "月神瞳", "月", "#d9c2f0", [694], "霜月地区的月神瞳 74 个。"),
        ("pearl", "古月源珠", "珠", "#e58fb0", [682], "霜月地区 180 个古月源珠。"),
        ("moonforce", "古月力", "力", "#f0c674", [798], "霜月地区 97 处古月力。"),
        ("tear", "凝月泪滴", "泪", "#8fd8ff", [818], "霜月地区 74 个凝月泪滴。"),
        ("gather", "挪德卡莱聚所", "聚", "#ffd166", [693], "霜月地区的挪德卡莱聚所。"),
    ],
}


def get(url, timeout=60, binary=False):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
        return data if binary else data.decode("utf-8")


def cached(name, fn):
    p = os.path.join(CACHE, name)
    if os.path.exists(p) and os.path.getsize(p) > 2:
        return json.load(io.open(p, encoding="utf-8"))
    last = None
    for i in range(4):
        try:
            d = json.loads(fn())
            json.dump(d, io.open(p, "w", encoding="utf-8"), ensure_ascii=False)
            return d
        except Exception as e:
            last = e
            time.sleep(1.5)
    raise last


def map_info(mid):
    return cached("info_%d.json" % mid, lambda: get(API_V3 % mid))["data"]["info"]


def map_points(mid):
    return cached("points_%d.json" % mid, lambda: get(API_PTS % mid, timeout=120))["data"]["point_list"]


def map_names(mid):
    d = cached("tree_%d.json" % mid, lambda: get(API_TREE % mid))
    nm = {}
    for c in d.get("data", {}).get("tree", []):
        nm[c["id"]] = c["name"]
        for k in c.get("children", []):
            nm[k["id"]] = k["name"]
            for g in k.get("children", []):
                nm[g["id"]] = g["name"]
    return nm


def fetch_tile(mid, ver, level, col, row):
    dst = os.path.join(CACHE, "tiles_%d" % mid, "%d_%d_N%d.webp" % (col, row, level))
    if os.path.exists(dst):
        return dst
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    url = TILE % (mid, ver, col, row, level)
    for i in range(3):
        try:
            raw = get(url, timeout=40, binary=True)
            if raw[:4] == b"RIFF":
                io.open(dst, "wb").write(raw)
                return dst
            # 非图片（404 文本等）视为空白
            io.open(dst, "wb").write(b"")
            return dst
        except Exception:
            if i == 2:
                return ""
            time.sleep(1.0)
    return ""


def fetch_slice(mid, url, idx):
    dst = os.path.join(CACHE, "slices_%d_%d.img" % (mid, idx))
    if os.path.exists(dst) and os.path.getsize(dst) > 1000:
        return dst
    for i in range(3):
        try:
            raw = get(url, timeout=120, binary=True)
            if len(raw) > 1000:
                io.open(dst, "wb").write(raw)
                return dst
        except Exception:
            time.sleep(1.5)
    return ""


def compose(m, info, skip_images=False):
    v2 = info.get("detail_v2") or {}
    tw, th = v2["total_size"]
    ver = v2["map_version"]
    level = m["level"]
    out = os.path.join(OUTDIR, m["id"] + ".webp")
    pad = v2.get("padding") or [0, 0]
    orig = v2.get("original_map_size") or [tw, th]
    if m.get("slices"):
        # 旧版整图切片：一张或多张（4096 级），直接拼接
        det = json.loads(info.get("detail") or "{}")
        sl = det.get("slices") or []
        rows, cols = len(sl), (len(sl[0]) if sl else 0)
        sc = 1.0
    else:
        cols = tw // 256 // (2 ** level)
        rows = th // 256 // (2 ** level)
        sc = 1.0 / (2 ** level)
    if skip_images and os.path.exists(out):
        return out, (cols * 256, rows * 256)
    # 只在内容区域裁掉多余的透明/底色留白
    crop = (int(round(pad[0] * sc)), int(round(pad[1] * sc)),
            int(round((pad[0] + orig[0]) * sc)), int(round((pad[1] + orig[1]) * sc)))
    tasks = [(c, r) for r in range(rows) for c in range(cols)]
    with cf.ThreadPoolExecutor(max_workers=20) as ex:
        list(ex.map(lambda cr: fetch_tile(m["api"], ver, level, cr[0], cr[1]), tasks))
    if m.get("slices"):
        W, H = tw, th
        bg = Image.new("RGB", (W, H), m["bg"])
        idx = 0
        for r in range(rows):
            for c in range(cols):
                url = sl[r][c]["url"]
                p = fetch_slice(m["api"], url, idx)
                idx += 1
                if not p:
                    continue
                try:
                    im = Image.open(p); im.load(); im = im.convert("RGB")
                    tw_, th_ = W // cols, H // rows
                    if im.size != (tw_, th_):
                        im = im.resize((tw_, th_))
                    bg.paste(im, (c * tw_, r * th_))
                except Exception:
                    continue
        bg = bg.crop(crop)
        bg.save(out, "WEBP", quality=82, method=6)
        print("image %-12s %dx%d  %.2f MB (slices)" % (m["id"], bg.width, bg.height, os.path.getsize(out) / 1048576.0), flush=True)
        return out, (bg.width, bg.height)
    W, H = cols * 256, rows * 256
    bg = Image.new("RGB", (W, H), m["bg"])
    for r in range(rows):
        for c in range(cols):
            p = os.path.join(CACHE, "tiles_%d" % m["api"], "%d_%d_N%d.webp" % (c, r, level))
            if not p or not os.path.exists(p) or os.path.getsize(p) < 100:
                continue
            try:
                im = Image.open(p)
                im.load()
            except Exception:
                continue
            if im.mode == "RGBA":
                tile = Image.new("RGB", im.size, m["bg"])
                tile.paste(im, mask=im.split()[3])
            else:
                tile = im.convert("RGB")
            if tile.size != (256, 256):
                tile = tile.resize((256, 256))
            bg.paste(tile, (c * 256, r * 256))
    bg = bg.crop(crop)
    bg.save(out, "WEBP", quality=82, method=6)
    print("image %-12s %dx%d  %.2f MB" % (m["id"], bg.width, bg.height, os.path.getsize(out) / 1048576.0), flush=True)
    return out, (bg.width, bg.height)


B = 180


def build_data():
    maps = []
    total = 0
    for m in MAPS:
        info = map_info(m["api"])
        v2 = info["detail_v2"]
        tw, th = v2["total_size"]
        ox, oy = v2["origin"]
        pts = map_points(m["api"])
        nm = map_names(m["api"])
        by_lid = {}
        for p in pts:
            by_lid.setdefault(p["label_id"], []).append(p)
        pad = v2.get("padding") or [0, 0]
        orig = v2.get("original_map_size") or [tw, th]
        layers = []
        for lid, name, glyph, color, ids, note in LAYERS[m["id"]]:
            markers = []
            for i in ids:
                for p in by_lid.get(i, []):
                    x = (ox + p["x_pos"] - pad[0]) / orig[0] * 100.0
                    y = (oy + p["y_pos"] - pad[1]) / orig[1] * 100.0
                    if not (0 <= x <= 100 and 0 <= y <= 100):
                        continue
                    title = nm.get(i) or name
                    markers.append([round(x, 2), round(y, 2), title])
            if markers:
                layers.append({"id": lid, "name": name, "glyph": glyph, "color": color, "note": note, "markers": markers})
                total += len(markers)
        maps.append({"id": m["id"], "api": m["api"], "name": m["name"], "sub": m["sub"],
                     "img": "data/genshin/" + m["id"] + ".webp",
                     "w": orig[0], "h": orig[1], "layers": layers})
        print("data  %-12s %d layers %5d pts" % (m["id"], len(layers), sum(len(l["markers"]) for l in layers)), flush=True)
    out = {"source": "米游社观测枢互动地图（webstatic.mihoyo.com）官方分层地图瓦片与点位，社区工具仅供个人游玩辅助；数据时点 2026-12",
           "note": "共 7 个分层：提瓦特大地图（地表）与渊下宫、层岩巨渊·地下矿区、旧日之海、远古圣山、空之神殿、霜月 6 张分层地图；点位为精选收集/传送/地标图层。",
           "total": total, "maps": maps}
    js = "/* 《原神》分层本地地图数据（由 tools/build-genshin-map.py 生成，请勿手改）\n * 7 个分层、%d 个图层、%d 个点位；底图来自米游社观测枢官方地图瓦片。\n */\nwindow.GENSHIN_MAPS = %s;\n" % (
        sum(len(m["layers"]) for m in maps), total, json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    io.open(OUTJS, "w", encoding="utf-8").write(js)
    print("written", OUTJS, os.path.getsize(OUTJS), "maps", len(maps), "layers", sum(len(m["layers"]) for m in maps), "points", total, flush=True)


def main():
    skip_images = "--skip-images" in sys.argv
    for m in MAPS:
        info = map_info(m["api"])
        compose(m, info, skip_images=skip_images)
    build_data()


if __name__ == "__main__":
    main()
