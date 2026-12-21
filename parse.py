#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 EPUB 的 XHTML 章节解析成结构化 JSON。"""
import re, json, os, html

SRC = os.environ.get("HTLB_EPUB_SRC", "epub/OEBPS")
OUT = os.environ.get("HTLB_OUT", "data.json")

# 章节中文名（从 h1 里读，这里保留顺序即可）
chapter_files = [f"ch{i:02d}.xhtml" for i in range(1, 35)]

def clean(s):
    s = re.sub(r"<[^>]+>", "", s)          # 去标签
    s = html.unescape(s)
    s = s.replace("\u00a0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s

def parse_chapter(path):
    with open(path, "r", encoding="utf-8") as f:
        doc = f.read()
    # h1
    m = re.search(r"<h1[^>]*>(.*?)</h1>", doc, re.S)
    title = clean(m.group(1)) if m else ""
    # h1 后到第一个 h3 之间的 p 作为简介
    intro_parts = []
    first_h3 = doc.find("<h3")
    head = doc[:first_h3] if first_h3 > 0 else doc
    for pm in re.finditer(r"<p[^>]*>(.*?)</p>", head, re.S):
        t = clean(pm.group(1))
        if t:
            intro_parts.append(t)
    intro = "\n".join(intro_parts)

    items = []
    # 用 h3 切块
    h3s = list(re.finditer(r"<h3[^>]*>(.*?)</h3>", doc, re.S))
    for idx, hm in enumerate(h3s):
        item_title = clean(hm.group(1))
        start = hm.end()
        end = h3s[idx + 1].start() if idx + 1 < len(h3s) else len(doc)
        block = doc[start:end]
        fields = {"title": item_title, "cost": "", "plain": "", "benefit": "",
                  "grade": "C", "sources": [], "note": ""}
        # 顶层 li：用非贪婪匹配，但来源 li 里嵌套 ul，需要单独处理
        # 先抓每个 "字段：<内容>" 直到下一个 "字段：" 或块尾
        field_names = ["成本", "说人话", "收益", "证据等级", "来源", "备注"]
        # 用字段标记切分（字段标记出现在 <li> 开头）
        pattern = re.compile(r"<li>\s*(成本|说人话|收益|证据等级|来源|备注)[：:]\s*(.*?)(?=<li>\s*(?:成本|说人话|收益|证据等级|来源|备注)[：:]|</ul>\s*</li>|</ul>\s*$)", re.S)
        for fm in pattern.finditer(block):
            name = fm.group(1)
            raw = fm.group(2)
            # 提取链接
            links = []
            for am in re.finditer(r'<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', raw, re.S):
                href = html.unescape(am.group(1))
                if href.startswith("http"):
                    links.append(href)
            text = clean(raw)
            if name == "成本":
                fields["cost"] = text
            elif name == "说人话":
                fields["plain"] = text
            elif name == "收益":
                fields["benefit"] = text
            elif name == "证据等级":
                g = re.match(r"[ABC]", text)
                fields["grade"] = g.group(0) if g else "C"
            elif name == "来源":
                fields["sources"] = links
            elif name == "备注":
                fields["note"] = text
        # 编号
        num_m = re.match(r"(\d+)\.\s*", item_title)
        fields["no"] = int(num_m.group(1)) if num_m else 0
        if fields["title"] and fields["plain"]:
            items.append(fields)
    return {"title": title, "intro": intro, "items": items}

def main():
    chapters = []
    for fn in chapter_files:
        path = os.path.join(SRC, fn)
        ch = parse_chapter(path)
        ch["file"] = fn
        chapters.append(ch)
        print(f"{fn}: {ch['title']} -> {len(ch['items'])} 条")
    total = sum(len(c["items"]) for c in chapters)
    print(f"总计 {total} 条，{len(chapters)} 章")
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"chapters": chapters, "total": total}, f, ensure_ascii=False, indent=1)
    print(f"已写入 {OUT}")

if __name__ == "__main__":
    main()
