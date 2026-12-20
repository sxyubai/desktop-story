"""把 ocr_pass.py 的 jsonl 压成便于阅读的「新增文字时间线」。
用法：python research/sample_lab/ocr_digest.py <ocr.jsonl> [--out x.txt]
只输出每帧相对前几帧“新出现”的屏幕文字（模糊去重），去掉常见窗口/桌面杂项。
仅为阅读理解，不是精确字幕。
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

JUNK_SUB = [
    "Claude可能会出错", "Claude 可能会出错", "请核实重要信息", "Mythos", "回收站", "Internet Explorer", "腾讯QQ",
    "Microsoft", "Office Word", "Windows Media", "StartSmart", "Nero", "我的电脑", "网上邻居",
    "文件(F)", "编辑(E)", "格式", "查看(V)", "帮助(H)", "关闭(C)", "发送(S)", "消息模式(T)", "聊天记录(H)",
    "无标题-记事本", "短信", "视频", "语音", "传文件", "邀请", "后退", "收藏", "地址(D)", "搜索", "登录",
    "正在使用工具", "使用了1个工具", "使用了2个工具", "已思考", "正在思考", "回复Claude", "回复 Claude",
    "聊天记录", "开始", "菜单", "搜索", "工具箱", "主题", "桌面", "文档", "下载", "图片", "音乐", "此电脑",
    "Steam", "Epic", "Xbox", "Teams", "Edge", "Chrome", "微信", "QQ音乐", "百度网盘", "剪映", "记事本",
    "新建文件夹", "控制面板", "任务栏", "显示桌面", "回收站",
]
# 纯候选词行（1.xxx 2.xxx）及拼音行
CAND_RE = re.compile(r"^\s*\d+\s*[\.、．]\s*\S")
PINYIN_RE = re.compile(r"^[a-zA-Z' ]+$")


def norm(s: str) -> str:
    return re.sub(r"[\s，。、：:；;！!？?,.()（）\[\]【】\"'“”‘’·…—\-_/\\|]+", "", s)


def is_junk(t: str) -> bool:
    ts = t.strip()
    if len(ts) < 2:
        return True
    for j in JUNK_SUB:
        if j in ts:
            return True
    if PINYIN_RE.match(ts):
        return True
    if CAND_RE.match(ts):
        return True
    return False


def similar(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    if a in b or b in a:
        return 0.9
    return difflib.SequenceMatcher(None, a, b).ratio()


def digest(ocr_path: Path) -> str:
    rows = []
    for line in ocr_path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    out = []
    # 最近 3 帧的文本集合
    recent: list[tuple[str, int]] = []
    for r in rows:
        t = r["t"]
        lines = [x for x in r.get("lines", []) if float(x.get("score", 0)) >= 0.5 and not is_junk(x["text"])]
        # 按 y、x 排序
        lines.sort(key=lambda x: (x.get("y", 0), x.get("x", 0)))
        new = []
        for x in lines:
            n = norm(x["text"])
            if len(n) < 2:
                continue
            # 与最近几帧文本比相似
            if any(similar(n, rn) >= 0.80 and abs(len(n) - len(rn)) <= max(2, len(n) * 0.35) for rn, _ in recent):
                continue
            new.append(x["text"].strip())
        # 新行内部也去重
        ded = []
        for tx in new:
            if any(similar(norm(tx), norm(d)) >= 0.9 for d in ded):
                continue
            ded.append(tx)
        if ded:
            mm, ss = divmod(int(t), 60)
            out.append(f"[{mm:02d}:{ss:02d}] " + " | ".join(ded))
        # 更新 recent：保留最近 4 帧中出现过的文本
        recent = [(norm(x["text"]), int(t)) for x in lines]
    # 合并连续空行无意义；输出
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ocr", help="ocr jsonl 文件")
    ap.add_argument("--out", default="")
    a = ap.parse_args()
    p = Path(a.ocr)
    txt = digest(p)
    if a.out:
        Path(a.out).write_text(txt, encoding="utf-8")
        print(f"wrote {a.out} ({len(txt)} chars)")
    else:
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
        print(txt)


if __name__ == "__main__":
    main()
