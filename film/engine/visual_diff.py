#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""逐帧视觉回归：逐像素比较 golden 与本次截图，输出差异比例 / 最大差异，并生成 diff 图。

由 film/engine/ci.mjs 调用，也可单独使用：
    python film/engine/visual_diff.py <golden.png> <current.png> --diff <diff.png>
    python film/engine/visual_diff.py <golden.png> <current.png> --json

判定规则：
  * 两张图尺寸必须一致（CI 里期望 1920×1080）；
  * 每个像素取 R/G/B 三个通道，任一通道 |golden-current| > tolerance 即记为「差异像素」；
  * 差异像素占比 <= max-ratio 则通过（默认 tolerance=8，max-ratio=0.005，即 0.5%）。
退出码：0 = 通过，1 = 视觉不通过，2 = 参数或读取错误。
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

DEFAULT_TOLERANCE = 8
DEFAULT_MAX_RATIO = 0.005


def reconfigure_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass


def emit_error(message: str, as_json: bool, **extra) -> int:
    print("✗ " + message, file=sys.stderr)
    if as_json:
        payload = {"ok": False, "status": "error", "error": message}
        payload.update(extra)
        print(json.dumps(payload, ensure_ascii=False))
    return 2


def load_rgb(path_str: str) -> np.ndarray:
    with Image.open(path_str) as im:
        return np.asarray(im.convert("RGB"), dtype=np.int16)


def write_diff_image(golden: np.ndarray, diff: np.ndarray, mask: np.ndarray, diff_path: str) -> None:
    """底图 = golden 暗化灰度；超过容差的像素标红，越亮差异越大。"""
    gray = golden.mean(axis=2).astype(np.float32)
    vis = np.repeat(np.clip(gray * 0.22, 0, 255).astype(np.uint8)[:, :, None], 3, axis=2)
    if mask.any():
        strength = diff.max(axis=2)[mask].astype(np.float32) / 255.0
        red = np.zeros((int(mask.sum()), 3), dtype=np.float32)
        red[:, 0] = 110.0 + 145.0 * strength
        red[:, 1] = 20.0 + 40.0 * strength
        red[:, 2] = 20.0 + 30.0 * strength
        vis[mask] = np.clip(red, 0, 255).astype(np.uint8)
    out = Path(diff_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(vis).save(out)


def main(argv: list[str] | None = None) -> int:
    reconfigure_stdio()
    ap = argparse.ArgumentParser(description="逐帧视觉回归：对比 golden 与当前截图（PIL + numpy）")
    ap.add_argument("golden", help="基准 PNG")
    ap.add_argument("current", help="当前截图 PNG")
    ap.add_argument("--diff", dest="diff_path", default=None, help="差异图输出路径（可选）")
    ap.add_argument("--tolerance", type=int, default=DEFAULT_TOLERANCE, help="每通道容差，默认 8")
    ap.add_argument("--max-ratio", type=float, default=DEFAULT_MAX_RATIO, help="差异像素占比上限，默认 0.005")
    ap.add_argument("--json", action="store_true", help="只输出一行 JSON（给 ci.mjs 解析）")
    args = ap.parse_args(argv)

    if args.tolerance < 0 or args.tolerance > 255:
        return emit_error("--tolerance 必须在 0..255 之间", args.json)
    if not (0.0 <= args.max_ratio <= 1.0):
        return emit_error("--max-ratio 必须在 0..1 之间", args.json)

    try:
        golden = load_rgb(args.golden)
        current = load_rgb(args.current)
    except Exception as exc:  # noqa: BLE001
        return emit_error(f"读取图片失败：{exc}", args.json, golden=args.golden, current=args.current)

    g_h, g_w = golden.shape[:2]
    c_h, c_w = current.shape[:2]
    base = {
        "golden": args.golden,
        "current": args.current,
        "diffPath": args.diff_path,
        "tolerance": args.tolerance,
        "maxRatio": args.max_ratio,
        "goldenSize": [g_w, g_h],
        "currentSize": [c_w, c_h],
    }

    if (g_w, g_h) != (c_w, c_h):
        reason = f"尺寸不一致：golden {g_w}×{g_h}，current {c_w}×{c_h}"
        payload = {
            **base,
            "ok": False,
            "status": "fail",
            "reason": reason,
            "pixels": g_w * g_h,
            "diffPixels": None,
            "diffRatio": None,
            "maxDiff": None,
        }
        if args.json:
            print(json.dumps(payload, ensure_ascii=False))
        else:
            print(f"✖ 不通过  {reason}")
        return 1

    h, w = g_h, g_w
    diff = np.abs(golden - current)
    max_diff = int(diff.max()) if diff.size else 0
    mask = (diff > args.tolerance).any(axis=2)
    diff_pixels = int(mask.sum())
    total = int(w * h)
    ratio = diff_pixels / total if total else 0.0
    ok = ratio <= args.max_ratio
    reason = None
    if not ok:
        reason = f"差异像素占比 {ratio * 100:.4f}% 超过阈值 {args.max_ratio * 100:.4f}%"
    bbox = None
    if diff_pixels:
        ys, xs = np.nonzero(mask)
        bbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]

    diff_path = args.diff_path
    if diff_path:
        try:
            write_diff_image(golden, diff, mask, diff_path)
        except Exception as exc:  # noqa: BLE001
            return emit_error(f"写差异图失败：{exc}", args.json, diffPath=diff_path)

    payload = {
        **base,
        "ok": ok,
        "status": "pass" if ok else "fail",
        "reason": reason,
        "width": w,
        "height": h,
        "pixels": total,
        "diffPixels": diff_pixels,
        "diffRatio": ratio,
        "maxDiff": max_diff,
        "diffBBox": bbox,
    }
    if args.json:
        print(json.dumps(payload, ensure_ascii=False))
    else:
        mark = "✔ 通过" if ok else "✖ 不通过"
        print(
            f"{mark}  差异像素 {diff_pixels}/{total}（{ratio * 100:.4f}%）  最大差异 {max_diff}/255  "
            f"容差 ±{args.tolerance}  占比阈值 {args.max_ratio * 100:.4f}%"
        )
        if reason:
            print("  " + reason)
        if diff_path:
            print("  差异图：" + diff_path)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
