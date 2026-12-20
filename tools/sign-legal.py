#!/usr/bin/env python3
"""为版权与免责声明生成完整性校验值。

用法：python tools/sign-legal.py
产物：
  1) 回写 legal.js 的 EXPECT 常量；
  2) 生成 Java 侧 LegalCheck.java（哈希藏在 dex 里，页面无法直接读取）。

序列化规则必须与 legal.js 的 canon() 完全一致：
  语言顺序 zh→en；每语言依次 title、intro、items 依序、warn、bad；
  以 " :: " 连接。
"""
import hashlib
import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
LEGAL_JS = os.path.join(APP, "legal.js")
JAVA_DIR = os.path.join("E:/wbapk/proj/java/com/johntang/hyrelemap")
JAVA_OUT = os.path.join(JAVA_DIR, "LegalCheck.java")

STR_RE = re.compile(r'"((?:[^"\\]|\\.)*)"', re.S)


def unescape(x: str) -> str:
    return (x.replace('\\"', '"').replace("\\\\", "\\")
             .replace("\\n", "\n").replace("\\t", "\t"))


def extract_strings(js: str):
    start = js.index("var T = {")
    end = js.index("\n  };", start)
    block = js[start:end]
    return [unescape(m.group(1)) for m in STR_RE.finditer(block)]


def main():
    js = io.open(LEGAL_JS, encoding="utf-8").read()
    parts = extract_strings(js)
    if len(parts) < 18:
        print("解析到的文案数量异常：", len(parts))
        sys.exit(1)
    canon = " :: ".join(parts)
    digest = hashlib.sha256(canon.encode("utf-8")).hexdigest()

    # 1) 回写 EXPECT
    js2 = re.sub(
        r'var EXPECT = "[0-9a-f]{64}";',
        'var EXPECT = "%s";' % digest,
        js,
        count=1,
    )
    if js2 == js and digest not in js:
        print("未找到 EXPECT 常量")
        sys.exit(1)
    io.open(LEGAL_JS, "w", encoding="utf-8", newline="\n").write(js2)

    # 2) 生成 Java 校验类
    java = """package com.johntang.hyrelemap;

/* 由 tools/sign-legal.py 生成，勿手改。
   页面把免责声明文本按固定规则序列化后传进来，这里比对哈希；
   哈希写死在 dex 中，页面脚本读不到，改文本就会失败。 */
public class LegalCheck {

    private static final String HASH = "%s";

    public static boolean verify(String canon) {
        if (canon == null) return false;
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] d = md.digest(canon.getBytes("UTF-8"));
            StringBuilder sb = new StringBuilder();
            for (byte b : d) sb.append(String.format("%%02x", b));
            return HASH.equals(sb.toString());
        } catch (Exception e) {
            return false;
        }
    }
}
""" % digest

    if not os.path.isdir(JAVA_DIR):
        print("Java 目录不存在，跳过：", JAVA_DIR)
    else:
        io.open(JAVA_OUT, "w", encoding="utf-8", newline="\n").write(java)
        print("已写入", JAVA_OUT)

    print("文本片段：", len(parts))
    print("SHA-256：", digest)


if __name__ == "__main__":
    main()
