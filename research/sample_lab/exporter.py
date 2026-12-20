"""导出给 GPT 的精选材料：out/handoff/给GPT.md + handoff.json。

选择来源：
  1) --ids 显式指定；2) out/selections.json（HTML 在 serve 模式下勾选自动保存）；3) 自动初选（每部 top N，排除 baseline）。
人工标记 out/manual_marks.jsonl 始终附在文末（若有）。
"""
from __future__ import annotations

import argparse
import time
from pathlib import Path

from .util import OUT_DIR, ensure_out, ms_to_tc, now_iso, read_json, read_jsonl, write_json

TAG_ZH = {"cut": "画面大幅变化/疑似切窗", "activity": "局部活跃变化", "big_change": "明显画面变化", "baseline": "保底对照", "manual": "人工标记"}


def _pick_auto(events: list[dict], per_series: int = 3) -> list[str]:
    by: dict[str, list[dict]] = {}
    for e in events:
        if e.get("tag") == "baseline":
            continue
        by.setdefault(e.get("series", "未分类"), []).append(e)
    out: list[str] = []
    for series, lst in by.items():
        # 不同 tag 优先（每部尽量不同类），再按 confidence/score
        lst = sorted(lst, key=lambda e: (e.get("confidence", 0), (e.get("metrics") or {}).get("peak_diff", 0)), reverse=True)
        picked = []
        seen_tags = set()
        for e in lst:
            if e.get("tag") not in seen_tags:
                picked.append(e); seen_tags.add(e.get("tag"))
                if len(picked) >= per_series:
                    break
        if len(picked) < per_series:
            for e in lst:
                if e not in picked and len(picked) < per_series:
                    picked.append(e)
        out.extend(e["id"] for e in picked)
    return out


def export(ids: list[str] | None = None, auto: bool = True, verbose: bool = True) -> Path:
    ensure_out()
    events = read_jsonl(OUT_DIR / "events.jsonl")
    marks = read_jsonl(OUT_DIR / "manual_marks.jsonl")
    by_id = {e["id"]: e for e in events}
    chosen_ids: list[str] = []
    if ids:
        chosen_ids = [i for i in ids if i in by_id]
    else:
        sel = read_json(OUT_DIR / "selections.json", {}) or {}
        chosen_ids = [i for i in sel.get("selected", []) if i in by_id]
        if not chosen_ids and auto:
            chosen_ids = _pick_auto(events)
    chosen = [by_id[i] for i in chosen_ids]

    stamp = time.strftime("%Y-%m-%d %H:%M")
    lines: list[str] = []
    lines.append("# 桌面剧样片 · 给 GPT 的复核材料（M0）\n")
    lines.append(f"- 导出时间：{stamp}")
    lines.append("- 工具：`research/sample_lab` M0（4Hz 低分辨率灰度分区差分 + 变化段原分辨率三帧）")
    lines.append("- **请看什么**：画面事实只说明“这里画面变化大”；解释（切窗/弹窗/输入/滚动）是启发式猜测，必须看帧复核。")
    lines.append("- **请给出**：每段 1) 事实判断（这是什么操作/运镜？） 2) 值得学 / 不值得学 3) 若值得学，可迁移到《报平安》/引擎的具体做法 4) 疑问。")
    lines.append("- **M0 限制**：4Hz 采样漏掉 <250ms 的短暂变化；尚未做 OCR、语音转写、逐帧鼠标/镜头精析；上下文台词未知。\n")
    lines.append("## 精选片段\n")
    if chosen:
        for n, e in enumerate(chosen, 1):
            frames = e.get("frames", [])
            flinks = []
            for f in frames:
                from urllib.parse import quote
                name = "前" if f.get("role") == "start" else ("中" if f.get("role") == "mid" else "后")
                flinks.append(f"[{name} `{ms_to_tc(f.get('t_ms'))}`](../{quote(f['path'])})")
            ep = ("第%d集" % e["episode"]) if e.get("episode") else "单篇"
            lines.append(f"### {n}. {e.get('series')} · {ep} · {TAG_ZH.get(e.get('tag'), e.get('tag'))} · {e.get('id')}\n")
            lines.append(f"- 原文件（相对仓库根）：`{e.get('source_path')}`")
            lines.append(f"- 起止：`{ms_to_tc(e.get('start_ms'), True)}` – `{ms_to_tc(e.get('end_ms'), True)}`（{(e.get('end_ms',0)-e.get('start_ms',0))/1000:.1f}s）")
            lines.append(f"- 置信度（自动粗筛）：{e.get('confidence')}　标签：`{e.get('tag')}`")
            lines.append(f"- 截图：{' · '.join(flinks)}")
            lines.append(f"- 画面事实：{e.get('observed')}")
            lines.append(f"- 解释（待复核）：{e.get('inferred')}")
            m = e.get("metrics") or {}
            lines.append(f"- 量化：peak_diff={m.get('peak_diff')} / 255，peak_changed={m.get('peak_changed')}，samples={m.get('samples')}")
            lines.append("- 待 GPT 回答：这段实际发生了什么？值不值得学？哪一条可落到引擎/剧本？\n")
    else:
        lines.append("（没有可导出的候选：请先运行 pilot 或 batch 扫描）\n")

    if marks:
        lines.append("## 人工标记（用户亲自选的，优先看）\n")
        for n, m in enumerate(marks, 1):
            lines.append(f"### 人工 {n}. {m.get('series')} {('第'+str(m.get('episode'))+'集') if m.get('episode') else ''} · {ms_to_tc(m.get('start_ms'), True)} – {ms_to_tc(m.get('end_ms'), True)}\n")
            lines.append(f"- 原文件：`{m.get('source_path')}`　视频 ID：`{m.get('video_id')}`")
            lines.append(f"- 用户标签：{m.get('label', '')}")
            lines.append(f"- 用户备注：**{m.get('note', '')}**")
            if m.get("related_ids"):
                lines.append(f"- 关联事件：{', '.join(m.get('related_ids'))}")
            lines.append("")

    lines.append("## 全库对比（M0）\n")
    idx = read_json(OUT_DIR / "index.json") or {}
    lines.append(f"- 视频 {idx.get('count', 0)} 个（唯一 {idx.get('unique_count', 0)}），总时长 {ms_to_tc(idx.get('total_duration_ms', 0))}")
    stats = read_jsonl(OUT_DIR / "stats_scan.jsonl")
    if stats:
        lines.append(f"- 已完成扫描记录 {len(stats)} 条；只读选段时未做全库对比，请勿把 pilot 结果当全库结论。")

    outdir = OUT_DIR / "handoff"
    outdir.mkdir(parents=True, exist_ok=True)
    md = outdir / "给GPT.md"
    md.write_text("\n".join(lines), encoding="utf-8")
    write_json(outdir / "handoff.json", {"generated_at": now_iso(), "ids": chosen_ids, "events": chosen, "marks": marks})
    if verbose:
        print(f"已导出：{md}（{len(chosen)} 条自动初选/选中 + {len(marks)} 条人工标记）")
    return md


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default="")
    ap.add_argument("--no-auto", action="store_true")
    a = ap.parse_args()
    export([x.strip() for x in a.ids.split(",") if x.strip()] or None, auto=not a.no_auto)
