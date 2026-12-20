#!/usr/bin/env python3
"""抓取官方公开物料中的游戏封面（og:image），落地到 data/covers/。

设计约束：
  * 只取任天堂官方商店页的 og:image（公开宣传物料），不抓同人图与第三方站；
  * 每个作品 1 张，长边压到 360，控制包体；
  * 网络不稳时逐张重试，失败的跳过，前端回退到占位块，不影响使用；
  * 不覆盖已存在且非空的文件，避免重复下载。

用法：
  python tools/fetch-covers.py            # 抓取缺失的封面
  python tools/fetch-covers.py --force    # 全部重抓
"""
import io
import json
import os
import re
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
OUT = os.path.join(APP, "data", "covers")

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"

# 作品 id → 官方商店页 slug（美区）；经典库作品官方无独立商品页，留空跳过
PAGES = {
    "botw": "the-legend-of-zelda-breath-of-the-wild-switch",
    "totk": "the-legend-of-zelda-tears-of-the-kingdom-switch",
    "eow": "the-legend-of-zelda-echoes-of-wisdom-switch",
    "oot": "the-legend-of-zelda-ocarina-of-time-switch-2",
    "ss": "the-legend-of-zelda-skyward-sword-hd-switch",
    "la": "the-legend-of-zelda-links-awakening-switch",
    "aoc": "hyrule-warriors-age-of-calamity-switch",
    "hw": "hyrule-warriors-definitive-edition-switch",
    "aoi": "hyrule-warriors-age-of-imprisonment-switch-2",
    "coh": "cadence-of-hyrule-crypt-of-the-necrodancer-featuring-the-legend-of-zelda-switch",
}

BASE = "https://www.nintendo.com/us/store/products/%s/"

# 第三方直链清单：{ "id": "https://..." }，存在时优先按此下载。
# 用于官方无商品页的作品（经典库 10 部）或官方源不可达时人工补位。
URLS_FILE = os.path.join(APP, "data", "covers", "urls.json")


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def thumb(url):
    """把 Cloudinary 参数改成 360 宽，减少体积。"""
    url = re.sub(r"w_\d+", "w_360", url)
    url = re.sub(r"dpr_[\d.]+", "dpr_1.0", url)
    url = re.sub(r"h_\d+", "h_420", url)
    return url


def load_urls():
    if not os.path.exists(URLS_FILE):
        return {}
    try:
        with io.open(URLS_FILE, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def fetch_direct(gid, url, force):
    """按第三方直链下载，图片需自行确认版权可用。"""
    dst = os.path.join(OUT, gid + ".jpg")
    if os.path.exists(dst) and os.path.getsize(dst) > 4096 and not force:
        return "skip"
    for attempt in range(3):
        try:
            data = get(url)
            if len(data) < 4096:
                time.sleep(1.2)
                continue
            os.makedirs(OUT, exist_ok=True)
            with open(dst, "wb") as f:
                f.write(data)
            return "ok %d (url)" % len(data)
        except Exception as e:
            time.sleep(1.5 + attempt)
            last = "%s %s" % (type(e).__name__, str(e)[:60])
    return "fail: " + last


def fetch_one(gid, slug, force):
    dst = os.path.join(OUT, gid + ".jpg")
    if os.path.exists(dst) and os.path.getsize(dst) > 4096 and not force:
        return "skip"
    last = ""
    for attempt in range(3):
        try:
            html = get(BASE % slug).decode("utf-8", "ignore")
            m = re.search(r'og:image[^>]*content="([^"]+)"', html)
            if not m:
                last = "no-og-image"
                time.sleep(1.2)
                continue
            img = thumb(m.group(1))
            data = get(img)
            if len(data) < 4096:
                last = "tiny"
                time.sleep(1.2)
                continue
            os.makedirs(OUT, exist_ok=True)
            with open(dst, "wb") as f:
                f.write(data)
            return "ok %d" % len(data)
        except Exception as e:
            last = "%s %s" % (type(e).__name__, str(e)[:60])
            time.sleep(1.5 + attempt)
    return "fail: " + last


def main():
    force = "--force" in sys.argv
    ok = fail = skip = 0
    direct = load_urls()
    for gid, url in direct.items():
        r = fetch_direct(gid, url, force)
        print("%-6s %s" % (gid, r), flush=True)
        if r.startswith("ok"):
            ok += 1
        elif r == "skip":
            skip += 1
        else:
            fail += 1
        time.sleep(0.5)

    for gid, slug in PAGES.items():
        r = fetch_one(gid, slug, force)
        print("%-6s %s" % (gid, r), flush=True)
        if r.startswith("ok"):
            ok += 1
        elif r == "skip":
            skip += 1
        else:
            fail += 1
        time.sleep(0.8)

    # 记录清单，便于前端判断哪些有图
    have = sorted(os.path.splitext(f)[0] for f in os.listdir(OUT) if f.endswith(".jpg")) if os.path.isdir(OUT) else []
    with io.open(os.path.join(APP, "data", "covers.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"covers": have}, f, ensure_ascii=False, indent=2)
    print("完成：成功 %d，跳过 %d，失败 %d；已有封面 %d 张" % (ok, skip, fail, len(have)))


if __name__ == "__main__":
    main()
