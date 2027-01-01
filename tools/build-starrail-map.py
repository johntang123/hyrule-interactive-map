#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""构建《崩坏：星穹铁道》分层本地地图：米游社观测枢官方地图（9 大区域 / 分层子图）+ 点位数据。

数据来源：米游社观测枢官方互动地图（webstatic.mihoyo.com/sr/app/interactive-map）公开接口
  - v1 /map/tree         地图树（大区 → 场景 → 楼层）
  - v1 /map/info         单图元数据（detail：slices / origin / total_size / padding）
  - v1 /map/point/list   点位（x_pos / y_pos / label_id）
  - v1 /map/label/tree   分类树（label_id → 名称）
底图：slices 原图经 OSS 图像处理接口（resize + format,webp）压缩后下载
输出：
  - data/starrail/<map_id>.webp   分层底图
  - data/starrail-map.js          window.STARRAIL_MAPS
用法：python tools/build-starrail-map.py [--skip-images] [--no-cache]
缓存于 HyruleMap/tmp/sr-cache/。
"""
import os, sys, io, re, json, time, urllib.request, concurrent.futures as cf
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
ROOT = os.path.dirname(os.path.dirname(APP))
CACHE = os.path.join(ROOT, "tmp", "sr-cache")
IMGCACHE = os.path.join(ROOT, "tmp", "sr-img")
OUTDIR = os.path.join(APP, "data", "starrail")
OUTJS = os.path.join(APP, "data", "starrail-map.js")
for d in (CACHE, IMGCACHE, OUTDIR):
    os.makedirs(d, exist_ok=True)

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
      "Referer": "https://webstatic.mihoyo.com/"}
AV = "de16a09fca4e0ab89acf69fe0c12514f"
BASE = "https://api-takumi.mihoyo.com/common/srmap/sr_map"
Q = "app_sn=sr_map&lang=zh-cn&app_version=" + AV

# 大区（官方地图树 depth1）与收录的场景（depth2 节点 id）：排除房间 / 立体 / 左右半区等细分图
GROUPS = [
    ("trainset", "星穹列车", [322, 323, 324]),
    ("herta", "空间站「黑塔」", [73, 74, 87, 88, 134]),
    ("jarilo", "雅利洛-VI", [89, 75, 76, 77, 78, 79, 80, 81, 90, 91, 113, 115, 300]),
    ("luofu", "仙舟「罗浮」", [82, 92, 83, 84, 93, 85, 131, 94, 86, 98, 289, 295, 302, 304, 314]),
    ("penacony", "匹诺康尼", [139, 140, 141, 142, 143, 200, 212, 227, 276, 228, 282, 318, 320, 498]),
    ("amphoreus", "翁法罗斯", [494, 330, 333, 376, 462, 413, 449, 432, 463, 427, 344, 349, 377, 430, 415, 433, 478, 374, 447, 479, 496]),
    ("twoparadise", "二相乐园", [503, 504, 505, 681, 680, 841, 764, 1055, 507, 506, 843, 877, 878, 1047, 520]),
    ("millennium", "千星城", [939, 940, 941, 1013, 1102]),
    ("aether", "以太战线", [120, 121, 122, 123]),
]

# 图层：key, 名称, glyph, 颜色, label_id 集合（None=动态由树取）, 说明
LAYERS = [
    ("anchor", "界域定锚", "锚", "#8fd8ff", [24], "传送点，解锁后可在星图间快速传送。"),
    ("shop", "商店", "店", "#ffd166", [50, 49, 385, 840], "商店与特殊商店（含地区兑换商店）。"),
    ("chest_n", "普通战利品", "普", "#c9c9c9", [17, 659, 665], "普通战利品（宝箱），含显性 / 隐性 / 解密分类。"),
    ("chest_r", "丰厚战利品", "丰", "#8fd8ff", [19, 660, 666], "丰厚战利品（宝箱）。"),
    ("chest_v", "贵重战利品", "贵", "#ffd166", [20, 661, 667], "贵重战利品（宝箱），含星琼等稀有奖励。"),
    ("pig", "次元扑满", "扑", "#f08ab0", [41, 662], "次元扑满，击破后掉落星琼。"),
    ("special", "特殊收集", "特", "#e58fb0", [54, 191, 461, 663, 664, 452, 668, 679, 686], "磁流解阈、不世之材、王下一桶、「贼灵」、梦境迷钟、黄金替罪羊、浮脂溯源等特殊收集物。"),
    ("calyx", "裂界挑战", "界", "#c9a7f0", "CALYX", "拟造花萼、凝滞虚影、侵蚀隧洞等副本入口。"),
    ("echo", "历战余响", "响", "#f08a6a", "ECHO", "历战余响（周本）入口。"),
    ("explore", "探索地标", "标", "#a7f08f", [306, 545, 548, 443, 445, 447, 448, 449, 462, 673, 681, 683, 838, 839, 341, 398, 395], "忆泡、地图跳转、入梦池、钟表小子雕像、折纸小鸟、黄金扭蛋机、梦泡酒塔、若虫、奇迹宝珠、博物馆展品、以太战线终端等探索互动点。"),
    ("reading", "阅读物", "读", "#7fd6c2", "READING", "可收集的阅读物（书籍、留言、唱片等）。"),
]


def get(url, timeout=90, binary=False):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    return raw if binary else raw.decode("utf-8")


def cached_json(name, fn):
    p = os.path.join(CACHE, name)
    if os.path.exists(p) and os.path.getsize(p) > 2:
        try:
            return json.load(io.open(p, encoding="utf-8"))
        except Exception:
            pass
    last = None
    for i in range(5):
        try:
            d = json.loads(fn())
            json.dump(d, io.open(p, "w", encoding="utf-8"), ensure_ascii=False)
            return d
        except Exception as e:
            last = e
            time.sleep(1.5)
    raise last


def tree():
    return cached_json("tree38.json", lambda: get(BASE + "/v1/map/tree?map_id=38&" + Q))["data"]["tree"]


def labels():
    return cached_json("label_50.json", lambda: get(BASE + "/v1/map/label/tree?map_id=50&" + Q))["data"]["tree"]


def map_info(mid):
    return cached_json("info_%d.json" % mid, lambda: get(BASE + "/v1/map/info?map_id=%d&%s" % (mid, Q)))["data"]["info"]


def map_points(mid):
    return cached_json("points_%d.json" % mid, lambda: get(BASE + "/v1/map/point/list?map_id=%d&%s" % (mid, Q), timeout=90))["data"]["point_list"]


def parse_layers():
    """把分类树展开成 label_id -> (顶级类, 叶子名称) 与集合 id。"""
    tr = labels()
    parent = {}
    name = {}

    def walk(n, p=""):
        name[n["id"]] = n["name"]
        parent[n["id"]] = p
        for c in n.get("children") or []:
            walk(c, n["name"] if not p else p)
    for c in tr:
        walk(c, "")
    calyx = set()
    echo = set()
    reading = set()
    for c in tr:
        ids = {k["id"] for k in (c.get("children") or [])}
        if c["name"] == "裂界":
            calyx = ids
        elif c["name"] == "历战余响":
            echo = ids
        elif c["name"] == "阅读物":
            reading = ids
    return parent, name, calyx, echo, reading


def clean_name(s):
    s = re.sub(r"\s+", " ", s or "").strip()
    return s


def fetch_image(mid, info, skip=False):
    """下载 OSS 压缩 WebP（缓存 tmp/sr-img/），按 padding 裁切留白后写入 data/starrail/<mid>.webp。"""
    out = os.path.join(OUTDIR, "%d.webp" % mid)
    det = json.loads(info["detail"])
    sl = det.get("slices") or []
    if not sl or not sl[0]:
        return ""
    tw, th = det["total_size"]
    pad = det.get("padding") or [0, 0]
    exp_ratio = (tw - pad[0] * 2) / float(th - pad[1] * 2)
    # 已裁切且比例正确则跳过
    if os.path.exists(out):
        try:
            im0 = Image.open(out)
            if abs(im0.width / float(im0.height) - exp_ratio) < 0.02:
                return out
        except Exception:
            pass
    raw_path = os.path.join(IMGCACHE, "%d.webp" % mid)
    if not (os.path.exists(raw_path) and os.path.getsize(raw_path) > 3000):
        url = sl[0][0]["url"]
        if max(tw, th) <= 1400:
            proc = "image/format,webp/quality,q_82"
        elif tw >= th:
            proc = "image/resize,w_1400/format,webp/quality,q_80"
        else:
            proc = "image/resize,h_1400/format,webp/quality,q_80"
        try:
            raw = get(url + "?x-oss-process=" + proc, timeout=120, binary=True)
            if raw[:4] != b"RIFF":
                raw = get(url + "?x-oss-process=image/format,webp", timeout=120, binary=True)
            if raw[:4] != b"RIFF":
                raw0 = get(url, timeout=120, binary=True)
                im = Image.open(io.BytesIO(raw0)).convert("RGB")
                w, h = im.size
                if max(w, h) > 1400:
                    sc0 = 1400.0 / max(w, h)
                    im = im.resize((round(w * sc0), round(h * sc0)), Image.LANCZOS)
                buf = io.BytesIO()
                im.save(buf, "WEBP", quality=80, method=6)
                raw = buf.getvalue()
            io.open(raw_path, "wb").write(raw)
        except Exception as e:
            print("IMG ERR", mid, e, flush=True)
            return ""
    try:
        im = Image.open(raw_path)
        im.load()
        iw, ih = im.size
        sc = iw / float(tw)
        box = (int(round(pad[0] * sc)), int(round(pad[1] * sc)),
               int(round((tw - pad[0]) * sc)), int(round((th - pad[1]) * sc)))
        box = (max(0, box[0]), max(0, box[1]), min(iw, box[2]), min(ih, box[3]))
        im = im.crop(box)
        if im.mode == "RGBA":
            bg = Image.new("RGB", im.size, (10, 17, 24))
            bg.paste(im, mask=im.split()[3])
            im = bg
        else:
            im = im.convert("RGB")
        im.save(out, "WEBP", quality=80, method=6)
        return out
    except Exception as e:
        print("IMG TRIM ERR", mid, e, flush=True)
        return ""


def build(skip_images=False):
    tr = tree()
    parent, lname, calyx, echo, reading = parse_layers()
    by_parent = {}
    def walk(n, p=None):
        if p is not None:
            by_parent.setdefault(p, []).append(n)
        for c in n.get("children") or []:
            walk(c, n["id"])
    for r in tr:
        walk(r)
    # 每个子图信息
    leaves = []
    for gid, gname, scenes in GROUPS:
        for sc in scenes:
            kids = by_parent.get(sc) or []
            if not kids:
                print("WARN 场景无叶子", gid, sc, flush=True)
                continue
            for k in kids:
                leaves.append((gid, gname, sc, k["id"], clean_name(k["name"])))
    print("leaves", len(leaves), flush=True)

    def get_info(lf):
        return lf[3], map_info(lf[3])
    infos = {}
    with cf.ThreadPoolExecutor(max_workers=12) as ex:
        for mid, inf in ex.map(get_info, leaves):
            infos[mid] = inf

    def get_pts(lf):
        return lf[3], map_points(lf[3])
    ptsmap = {}
    with cf.ThreadPoolExecutor(max_workers=10) as ex:
        for mid, pts in ex.map(get_pts, leaves):
            ptsmap[mid] = pts
    print("points fetched", sum(len(v) for v in ptsmap.values()), flush=True)

    def get_img(lf):
        return fetch_image(lf[3], infos[lf[3]], skip=skip_images)
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(get_img, leaves))

    groups_out = []
    total = 0
    nlayers = 0
    layer_stats = {}
    for gid, gname, scenes in GROUPS:
        maps = []
        for lf in leaves:
            if lf[0] != gid:
                continue
            _, _, sc, mid, lname_leaf = lf
            info = infos[mid]
            det = json.loads(info["detail"])
            tw, th = det["total_size"]
            pad = det.get("padding") or [0, 0]
            ox, oy = det.get("origin") or [0, 0]
            W, H = tw - pad[0] * 2, th - pad[1] * 2
            if W <= 0 or H <= 0:
                W, H = tw, th
            scname = clean_name(info.get("parent_name") or "")
            layers = []
            pts = ptsmap[mid]
            by_lid = {}
            for p in pts:
                by_lid.setdefault(p["label_id"], []).append(p)
            for lid, lname2, glyph, color, ids, note in LAYERS:
                idset = set(ids) if isinstance(ids, list) else (calyx if ids == "CALYX" else echo if ids == "ECHO" else reading)
                markers = []
                for p in pts:
                    if p["label_id"] not in idset:
                        continue
                    x = (ox + p["x_pos"] - pad[0]) / W * 100.0
                    y = (oy + p["y_pos"] - pad[1]) / H * 100.0
                    if not (0 <= x <= 100 and 0 <= y <= 100):
                        continue
                    t = clean_name(lname.get(p["label_id"], lname2))
                    markers.append([round(x, 2), round(y, 2), t])
                if markers:
                    markers.sort(key=lambda m: (m[1], m[0]))
                    layers.append({"id": lid, "name": lname2, "glyph": glyph, "color": color, "note": note, "markers": markers})
                    layer_stats[lname2] = layer_stats.get(lname2, 0) + len(markers)
            if not layers:
                continue
            # 子图名：优先"层"名（当场景有多个层），否则场景名
            kids = by_parent.get(sc) or []
            if len(kids) > 1:
                nm = scname + " · " + lname_leaf
            else:
                nm = scname
            iw, ih = W, H
            try:
                imf = Image.open(os.path.join(OUTDIR, "%d.webp" % mid))
                iw, ih = imf.size
            except Exception:
                pass
            maps.append({"id": str(mid), "sc": sc, "name": nm, "sub": scname,
                         "img": "data/starrail/%d.webp" % mid, "w": iw, "h": ih, "layers": layers})
            total += sum(len(l["markers"]) for l in layers)
            nlayers += len(layers)
        if maps:
            groups_out.append({"id": gid, "name": gname, "maps": maps})
    out = {
        "source": "米游社观测枢《崩坏：星穹铁道》官方互动地图（webstatic.mihoyo.com/sr/app/interactive-map）公开瓦片与点位，社区工具仅供个人游玩辅助；数据时点 2027-01",
        "note": "9 大区域（星穹列车、空间站「黑塔」、雅利洛-VI、仙舟「罗浮」、匹诺康尼、翁法罗斯、二相乐园、千星城、以太战线）主要场景的分层地图，不含房间 / 立体 / 左右半区等细分图；点位覆盖界域定锚、战利品、特殊收集、裂界挑战、历战余响、探索地标与阅读物。",
        "total": total,
        "groups": groups_out,
    }
    js = ("/* 《崩坏：星穹铁道》分层本地地图数据（由 tools/build-starrail-map.py 生成，请勿手改）\n"
          " * %d 大区域、%d 张分层子图、%d 个图层、%d 个点位；底图来自米游社观测枢官方地图。\n"
          " */\nwindow.STARRAIL_MAPS = %s;\n") % (
        len(groups_out), sum(len(g["maps"]) for g in groups_out), nlayers, total,
        json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    io.open(OUTJS, "w", encoding="utf-8").write(js)
    print("written", OUTJS, os.path.getsize(OUTJS), "groups", len(groups_out),
          "maps", sum(len(g["maps"]) for g in groups_out), "layers", nlayers, "points", total, flush=True)
    print("layer stats:", sorted(layer_stats.items(), key=lambda kv: -kv[1]), flush=True)
    tot_img = sum(os.path.getsize(os.path.join(OUTDIR, f)) for f in os.listdir(OUTDIR))
    print("images %d total %.2f MB" % (len(os.listdir(OUTDIR)), tot_img / 1048576.0), flush=True)


if __name__ == "__main__":
    build(skip_images="--skip-images" in sys.argv)
