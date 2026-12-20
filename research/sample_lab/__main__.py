"""sample_lab CLI（M0）。

  python -m research.sample_lab scan   [--input references/参考视频]
  python -m research.sample_lab pilot
  python -m research.sample_lab batch  [--profile fast] [--resume]
  python -m research.sample_lab inspect --id <视频ID或事件ID> --start 00:01:20 --end 00:01:40
  python -m research.sample_lab report
  python -m research.sample_lab export --selected
  python -m research.sample_lab serve [--port 8765]
  python -m research.sample_lab plugins
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

from . import __version__
from .util import OUT_DIR, REPO_ROOT, ensure_out, ms_to_tc, now_iso, parse_tc, read_json, read_jsonl, write_json


def _reconfigure():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:  # noqa: BLE001
        pass


def cmd_scan(args):
    from .indexer import build_index
    inp = Path(args.input) if args.input else None
    build_index(inp)


def cmd_pilot(args):
    from .indexer import build_index, load_index
    from .scanner import scan_one, load_config
    from .report import generate_report
    from .exporter import export

    ensure_out()
    if not (OUT_DIR / "index.json").exists():
        print("没有索引，先建立索引…")
        build_index(None)
    idx = load_index()
    vids = idx["videos"]
    blank = next((v for v in vids if "空白占位" in v["series"] and v.get("episode") == 1), None) \
        or next((v for v in vids if "空白占位" in v["series"]), None)
    best = next((v for v in vids if "最优解" in v["series"]), None)
    v43 = next((v for v in vids if v.get("height") and abs((v.get("width", 0) / v["height"]) - 4 / 3) < 0.03 and v is not blank and v is not best), None)
    if not (blank and best and v43):
        raise SystemExit("找不到试点目标（空白占位 / 最优解 / 4:3 视频）")
    plan = [
        {"role": "空白占位·整集", "video": blank, "start_ms": 0, "end_ms": int(blank["duration_ms"]), "full": True},
        {"role": "最优解·前90秒", "video": best, "start_ms": 0, "end_ms": 90_000, "full": False},
        {"role": "4:3 坐标验证·前90秒", "video": v43, "start_ms": 0, "end_ms": 90_000, "full": False},
    ]
    cfg = load_config()
    results = []
    for p in plan:
        v = p["video"]
        print(f"\n[pilot] {p['role']}: {v['series']} · {v.get('episode_label') or '单篇'} · {v['width']}x{v['height']} · {ms_to_tc(p['start_ms'])}–{ms_to_tc(p['end_ms'])}")
        r = scan_one(v, p["start_ms"], p["end_ms"], cfg, verbose=True, full=p["full"])
        results.append({"role": p["role"], "video_id": v["video_id"], "source_path": v["source_path"], "start_ms": p["start_ms"], "end_ms": p["end_ms"],
                        "events": r["events"], "stats": r["stats"]})
        write_json(OUT_DIR / "pilot.json", {"generated_at": now_iso(), "version": __version__, "results": results})
    generate_report()
    export([])
    print("\n[pilot] 完成。报告：research/sample_lab/out/index.html")


def cmd_batch(args):
    from .scanner import scan_all, load_config
    from .report import generate_report
    ensure_out()
    cfg = load_config()
    if getattr(args, "profile", None):
        cfg["profile"] = args.profile
    t0 = time.perf_counter()
    r = scan_all(cfg, resume=not args.no_resume, verbose=True)
    generate_report()
    print(f"batch 完成：{r} 总耗时 {time.perf_counter()-t0:.1f}s")


def cmd_inspect(args):
    from .indexer import load_index
    from .scanner import sample_segment, load_config
    from .util import _percentiles
    idx = load_index()
    evs = read_jsonl(OUT_DIR / "events.jsonl")
    vid = args.id
    ev = next((e for e in evs if e["id"] == vid), None)
    if ev:
        vid = ev["video_id"]
    v = next((x for x in idx["videos"] if x["video_id"] == vid), None)
    if not v:
        raise SystemExit(f"找不到视频/事件 ID: {args.id}")
    s = parse_tc(args.start) if args.start else 0
    e = parse_tc(args.end) if args.end else int(v["duration_ms"])
    print(f"[inspect] M0：仅返回该区间内已扫描的候选；逐帧鼠标/输入法/镜头精析属于 M1 插件（见 README）。")
    print(f"  目标：{v['series']} {v.get('episode_label') or '单篇'} · {v['source_path']}")
    print(f"  区间：{ms_to_tc(s)} – {ms_to_tc(e)}")
    related = [x for x in evs if x["video_id"] == vid and x["start_ms"] <= e and x["end_ms"] >= s]
    if related:
        for x in related:
            print(f"  - {x['id']}  {ms_to_tc(x['start_ms'])}–{ms_to_tc(x['end_ms'])}  {x['tag']}  conf={x['confidence']}  {x['observed']}")
    else:
        print("  （区间内没有已扫描候选；可先 batch 扫描该视频）")
    if getattr(args, "measure", False):
        cfg = load_config()
        samples, meta = sample_segment(REPO_ROOT / v["source_path"], s, e, cfg, verbose=True)
        print("  diff 分位：", _percentiles([x["diff"] for x in samples]))
        print("  changed 分位：", _percentiles([x["changed"] for x in samples]))


def cmd_report(args):
    from .report import generate_report
    generate_report()


def cmd_export(args):
    from .exporter import export
    from .util import read_json
    ids = None
    if getattr(args, "ids", None):
        ids = [x.strip() for x in args.ids.split(",") if x.strip()]
    export(ids)


def cmd_serve(args):
    from .server import serve
    serve(args.port)


def cmd_plugins(args):
    from .plugins import describe_plugins
    print(f"sample_lab {__version__} · 已注册插件：")
    for p in describe_plugins():
        print(f"  - {p['name']:<15} stage={p['stage']:<10} status={p['status']:<9} {p['note']}")


def main(argv=None):
    _reconfigure()
    ap = argparse.ArgumentParser(prog="python -m research.sample_lab", description="桌面剧样片分析工具 M0")
    ap.add_argument("--version", action="version", version=__version__)
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("scan", help="建视频索引（发现/元数据/去重/系列集号）")
    p.add_argument("--input", default="")
    p.set_defaults(fn=cmd_scan)

    p = sub.add_parser("pilot", help="试点：空白占位第1集整集 + 最优解前90秒 + 4:3 前90秒")
    p.set_defaults(fn=cmd_pilot)

    p = sub.add_parser("batch", help="全库低成本扫描")
    p.add_argument("--profile", default="fast")
    p.add_argument("--resume", action="store_true", default=True)
    p.add_argument("--no-resume", dest="resume", action="store_false")
    p.set_defaults(fn=cmd_batch)

    p = sub.add_parser("inspect", help="查看/传入选段（M0 仅列候选；精析在 M1）")
    p.add_argument("--id", required=True)
    p.add_argument("--start", default="")
    p.add_argument("--end", default="")
    p.add_argument("--measure", action="store_true", help="对区间跑一遍低成本采样并给出分位")
    p.set_defaults(fn=cmd_inspect)

    p = sub.add_parser("report", help="生成 out/index.html")
    p.set_defaults(fn=cmd_report)

    p = sub.add_parser("export", help="导出给 GPT 的 handoff")
    p.add_argument("--selected", action="store_true", default=True)
    p.add_argument("--ids", default="")
    p.set_defaults(fn=cmd_export)

    p = sub.add_parser("serve", help="127.0.0.1 本地服务（可播放原片、保存人工标记）")
    p.add_argument("--port", type=int, default=8765)
    p.set_defaults(fn=cmd_serve)

    p = sub.add_parser("plugins", help="列出分析插件")
    p.set_defaults(fn=cmd_plugins)

    args = ap.parse_args(argv)
    args.fn(args)


if __name__ == "__main__":
    main()
