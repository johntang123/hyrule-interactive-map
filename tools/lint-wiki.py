# -*- coding: utf-8 -*-
"""检查 tools/wiki/*.json 是否残留草稿痕迹、缺字段或章节过少"""
import glob, io, json, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
BAD = re.compile(r"\? ?不|不[—\-]{1,2}?|\? ?$|\?\s|？\s|TODO|TBD", re.M)
errs = 0
for p in sorted(glob.glob(os.path.join(BASE, "wiki", "*.json"))):
    name = os.path.basename(p)
    try:
        d = json.load(io.open(p, encoding="utf-8"))
    except Exception as e:
        print("JSON 错误", name, e); errs += 1; continue
    for k in ("tag", "lead", "facts", "sections", "tips"):
        if k not in d:
            print("缺字段", name, k); errs += 1
    txt = json.dumps(d, ensure_ascii=False)
    m = BAD.search(txt)
    if m:
        print("疑似草稿", name, repr(txt[max(0, m.start()-30):m.end()+30])); errs += 1
    if "quests" in d:
        qq = d.get("quests") or {}
        m = qq.get("main") or []
        sd = qq.get("side") or []
        rd = qq.get("random") or []
        if not m or not sd or not rd:
            print("任务攻略缺少主线/支线/随机任务", name, "main", len(m), "side", len(sd), "random", len(rd)); errs += 1
        for q in m + sd + rd:
            if not q.get("t") or not (q.get("steps") or []):
                print("任务条目缺标题或步骤", name, q.get("t")); errs += 1
    secs = d.get("sections", [])
    chars = len(re.sub(r'[\s"\[\]{},:]', '', txt))
    if len(secs) < 6 or chars < 1800:
        print("内容偏少", name, "章节", len(secs), "字数约", chars); errs += 1
    else:
        print("OK  %-10s 章节 %d  字数约 %d" % (name, len(secs), chars))
print("问题数:", errs)
sys.exit(1 if errs else 0)
