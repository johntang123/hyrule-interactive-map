# -*- coding: utf-8 -*-
"""把 tools/wiki/<id>.json 百科分片编译为 data/wiki.js
用法：python tools/build-wiki.py
修改内容只需编辑对应 JSON，再运行本脚本；页面加载 data/wiki.js。"""
import io, json, os

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "wiki")
OUT = os.path.join(BASE, "..", "data", "wiki.js")

ORDER = ["botw", "totk", "eow", "oot", "ss", "la", "aoc", "hw", "aoi", "coh",
         "loz", "zelda2", "altp", "dx", "ooa", "oos", "oot64", "mm", "fsa", "tmc", "ww", "delta", "gta5", "gta1", "gta2", "gta3", "gtavc", "gtaadv", "gtasa", "gtalcs", "gtavcs", "gta4", "gtacw", "gta6"]

parts = {}
for name in ORDER:
    path = os.path.join(SRC, name + ".json")
    if not os.path.exists(path):
        print("缺少分片:", name)
        continue
    with io.open(path, encoding="utf-8") as f:
        parts[name] = json.load(f)

head = (
    "/* 各作品百科条目（由 tools/build-wiki.py 从 tools/wiki/*.json 编译生成，请勿直接手改）\n"
    " * 结构：{ id: { tag, lead:[...], facts:[[k,v]...],\n"
    " *         sections:[{h, p?, ul?, table?, sub?:[{h,p?,ul?,table?}]}], tips:[...] } }\n"
    " * 内容为中文原创整理，面向新玩家上手与系列研究；不含结局级剧透。\n"
    " */\n"
    "window.WIKI = {\n"
)
body = []
for name in ORDER:
    if name not in parts:
        continue
    one = json.dumps(parts[name], ensure_ascii=False, indent=2)
    indented = "\n".join("  " + ln for ln in one.split("\n"))
    body.append("  %s: %s" % (name, indented.lstrip()))
text = head + ",\n".join(body) + "\n};\n"

with io.open(OUT, "w", encoding="utf-8", newline="\n") as f:
    f.write(text)

chars = sum(len(json.dumps(v, ensure_ascii=False)) for v in parts.values())
print("编译完成：%d 部，%d 字符 -> %s" % (len(parts), chars, os.path.normpath(OUT)))
