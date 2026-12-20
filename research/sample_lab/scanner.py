"""M0 低成本扫描：4Hz 灰度分区差分 → 活跃段候选 → 原分辨率三帧 + events.jsonl。

M0 只做「候选变化段」的粗筛。4Hz 采样会漏掉不足 250ms 的短暂变化（如候选框一闪而过），
报告里会明确提示。精析（逐帧鼠标/镜头/输入法）留给后续阶段与插件。
"""
from __future__ import annotations

import json
import time
import uuid
from pathlib import Path

import cv2
import numpy as np

from .plugins import run_stage
from .util import (OUT_DIR, REPO_ROOT, ensure_out, ms_to_tc, now_iso, read_json, read_jsonl,
                   write_json, write_jsonl, append_jsonl)

DEFAULT_CONFIG = {
    "profile": "fast",
    "version": "m0-1",
    "sample_hz": 4.0,
    "analysis_width": 640,
    "grid_rows": 6,
    "grid_cols": 6,
    "changed_block_thresh": 5.0,
    "active_diff": 2.0,
    "active_changed": 0.04,
    "cut_diff": 14.0,
    "cut_changed": 0.40,
    "big_changed": 0.50,
    "event_context_ms": 500,
    "merge_gap_ms": 900,
    "max_events_per_min": 3.0,
    "baseline_ms": 10000,
    "baseline_occlusion_ms": 2500,
    "jpeg_quality": 86,
}


def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    p = Path(__file__).resolve().parent / "config.json"
    user = read_json(p)
    if isinstance(user, dict):
        cfg.update(user)
    return cfg


def _read_frame_at(cap: cv2.VideoCapture, frame_idx: int):
    cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, int(frame_idx)))
    ok, frame = cap.read()
    if not ok or frame is None:
        return None
    return frame


def _save_jpg(path: Path, frame, quality: int = 86) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), int(quality)])
    if not ok:
        raise RuntimeError("JPEG encode failed")
    path.write_bytes(buf.tobytes())
    return len(buf)


def sample_segment(path: Path, start_ms: int, end_ms: int, cfg: dict, verbose=False) -> tuple[list[dict], dict]:
    """顺次解码到 end_ms，在 [start_ms, end_ms] 内按 sample_hz 取样，返回 (samples, meta)。"""
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise RuntimeError(f"无法打开视频: {path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    if fps <= 0:
        raise RuntimeError("视频帧率无效")
    step = max(1, int(round(fps / float(cfg["sample_hz"]))))
    aw = int(cfg["analysis_width"])
    gr, gc = int(cfg["grid_rows"]), int(cfg["grid_cols"])
    small_w, small_h = 48, 36
    if small_h % gr or small_w % gc:
        gr, gc = 6, 6
    bh, bw = small_h // gr, small_w // gc

    start_frame = max(0, int(round(start_ms * fps / 1000.0)))
    end_frame = total if total > 0 else 10**12
    if end_ms is not None:
        end_frame = min(end_frame, int(round(end_ms * fps / 1000.0)))
    samples: list[dict] = []
    next_idx = start_frame
    idx = 0
    frame_h = frame_w = 0
    prev_small = None
    t0 = time.perf_counter()
    while True:
        ok = cap.grab()
        if not ok:
            break
        if idx >= next_idx:
            ok2, frame = cap.retrieve()
            if ok2 and frame is not None:
                frame_h, frame_w = frame.shape[:2]
                if idx >= end_frame:
                    break
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                w = aw
                h = max(1, int(round(frame_h * aw / frame_w)))
                resized = cv2.resize(gray, (w, h), interpolation=cv2.INTER_AREA)
                small = cv2.resize(resized, (small_w, small_h), interpolation=cv2.INTER_AREA).astype(np.float32)
                if prev_small is None:
                    diff = changed = 0.0
                else:
                    d = np.abs(small - prev_small)
                    blocks = d.reshape(gr, bh, gc, bw).mean(axis=(1, 3))
                    diff = float(d.mean())
                    changed = float((blocks > float(cfg["changed_block_thresh"])).mean())
                prev_small = small
                samples.append({"frame_idx": idx, "t_ms": int(round(idx * 1000.0 / fps)), "diff": round(diff, 3), "changed": round(changed, 4)})
                next_idx += step
        idx += 1
        if idx >= end_frame:
            break
    cap.release()
    elapsed = time.perf_counter() - t0
    meta = {"fps": fps, "total_frames": total, "sampled": len(samples), "elapsed_s": round(elapsed, 2),
            "decode_frames": idx, "width": frame_w, "height": frame_h}
    if verbose:
        print(f"    采样 {len(samples)} 帧 / 解码 {idx} 帧 / 耗时 {elapsed:.1f}s", flush=True)
    return samples, meta


def _percentiles(values: list[float], ps=(50, 75, 90, 95, 99)) -> dict:
    if not values:
        return {}
    arr = np.array(values, dtype=float)
    return {f"p{p}": round(float(np.percentile(arr, p)), 3) for p in ps} | {"max": round(float(arr.max()), 3)}


def derive_runs(samples: list[dict], cfg: dict) -> list[dict]:
    """按阈值把活跃采样连成段（允许 1 个采样间隙，短间隙合并）。"""
    n = len(samples)
    if n == 0:
        return []
    active = []
    for s in samples:
        active.append(s["diff"] >= float(cfg["active_diff"]) or s["changed"] >= float(cfg["active_changed"]))
    runs: list[list[int]] = []
    i = 0
    merge_gap = float(cfg["merge_gap_ms"]) / float(cfg["sample_hz"] * 250.0)  # samples
    while i < n:
        if not active[i]:
            i += 1
            continue
        a = i
        b = i
        j = i + 1
        while j < n:
            if active[j]:
                b = j
                j += 1
            else:
                # 允许的间隙（连续非活跃采样数）
                gap = 0
                k = j
                while k < n and not active[k] and gap <= max(1, int(round(merge_gap))):
                    gap += 1
                    k += 1
                if k < n and active[k] and gap <= max(1, int(round(merge_gap))):
                    j = k
                else:
                    break
        runs.append([a, b])
        i = b + 1
    return runs


def events_from_samples(video: dict, samples: list[dict], cfg: dict) -> list[dict]:
    """把采样信号转成候选事件（还没截帧）。"""
    if not samples:
        return []
    dur_ms = int(video.get("duration_ms") or 0)
    runs = derive_runs(samples, cfg)
    raw = []
    for a, b in runs:
        seg = samples[a:b + 1]
        if not seg:
            continue
        peak = max(seg, key=lambda s: s["diff"] + s["changed"] * 30)
        peak_diff = float(peak["diff"])
        peak_ch = float(peak["changed"])
        start_ms = max(0, int(seg[0]["t_ms"]) - int(cfg["event_context_ms"]))
        end_ms = min(dur_ms or 10**9, int(seg[-1]["t_ms"]) + int(cfg["event_context_ms"]))
        if end_ms <= start_ms:
            end_ms = start_ms + 500
        if peak_diff >= float(cfg["cut_diff"]) and peak_ch >= float(cfg["cut_changed"]):
            tag = "cut"
            conf = min(0.92, 0.55 + peak_diff / 60.0 + peak_ch / 4.0)
            inferred = "疑似切换窗口/转场/场景突变（也可能是大弹窗、输入法或字幕导致，需人工确认）"
        elif peak_diff >= float(cfg["cut_diff"]) or peak_ch >= float(cfg["big_changed"]):
            tag = "big_change"
            conf = min(0.85, 0.45 + peak_diff / 80.0 + peak_ch / 5.0)
            inferred = "疑似明显画面变化（打开/关闭窗口、滚动或画面内容切换）"
        else:
            tag = "activity"
            conf = min(0.7, 0.3 + peak_diff / 40.0 + peak_ch / 3.0)
            inferred = "局部持续变化（输入、聊天、进度条、鼠标/光标活动等），未分类"
        raw.append({
            "start_ms": start_ms, "end_ms": end_ms, "peak_ms": int(peak["t_ms"]),
            "tag": tag, "confidence": round(conf, 2),
            "observed": f"4Hz灰度分区差分：峰值 diff={peak_diff:.2f}/255，{int(round(peak_ch*100))}% 分区变化，持续约 {(int(seg[-1]['t_ms'])-int(seg[0]['t_ms']))/1000:.1f}s",
            "inferred": inferred, "reason": "活跃段（diff/changed 超阈值）",
            "metrics": {"peak_diff": round(peak_diff, 2), "peak_changed": round(peak_ch, 4), "samples": len(seg),
                        "avg_diff": round(sum(s["diff"] for s in seg) / len(seg), 2)},
            "score": peak_diff + peak_ch * 30,
        })

    # 限制每分钟候选数：按峰值分数取 top
    dur_min = max(0.1, (dur_ms or samples[-1]["t_ms"] or 1) / 60000.0)
    cap_n = max(1, int(round(float(cfg["max_events_per_min"]) * dur_min)))
    if len(raw) > cap_n:
        raw = sorted(sorted(raw, key=lambda e: e["score"], reverse=True)[:cap_n], key=lambda e: e["start_ms"])

    # 保底：每 10s 留一张 baseline（若附近没有候选事件）
    baseline: list[dict] = []
    t = 0
    step = int(cfg["baseline_ms"])
    occ = int(cfg["baseline_occlusion_ms"])
    while samples and t <= samples[-1]["t_ms"]:
        if not any(e["start_ms"] - occ <= t <= e["end_ms"] + occ for e in raw):
            baseline.append({
                "start_ms": max(0, t - 1000), "end_ms": min(dur_ms or 10**9, t + 1500), "peak_ms": t,
                "tag": "baseline", "confidence": 0.1,
                "observed": f"每 {step/1000:.0f}s 保底抽帧（该时刻附近无候选变化）",
                "inferred": "静默/低变化画面，保留用于对照",
                "reason": "baseline 保底", "metrics": {"peak_diff": 0.0, "peak_changed": 0.0, "samples": 0, "avg_diff": 0.0},
                "score": 0.0,
            })
        t += step

    events = raw + baseline
    events.sort(key=lambda e: e["start_ms"])
    return events


def materialize_events(video: dict, events: list[dict], cfg: dict, origin: str = "auto-m0") -> list[dict]:
    """给事件分配 ID、截三帧 JPG，返回完整事件记录。"""
    path = REPO_ROOT / video["source_path"]
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise RuntimeError(f"无法打开视频: {path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0)
    vid = video["video_id"]
    out_dir = OUT_DIR / "frames" / vid
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d%H%M%S")
    result = []
    for i, e in enumerate(events):
        eid = f"{vid}_{stamp}_{i:04d}"
        st, ed = int(e["start_ms"]), int(e["end_ms"])
        pk = int(e.get("peak_ms", (st + ed) // 2))
        if e["tag"] == "baseline":
            ts = [max(0, st), min(video.get("duration_ms") or st + 1500, st + 2500), min(video.get("duration_ms") or st + 3000, st + 4500)]
            roles = ["start", "mid", "end"]
        else:
            ts = [st, max(st, min(ed, pk)), ed]
            roles = ["start", "mid", "end"]
        frames = []
        for role, t_ms in zip(roles, ts):
            fidx = int(round(t_ms * fps / 1000.0))
            frame = _read_frame_at(cap, fidx)
            if frame is None:
                continue
            fpath = out_dir / f"{eid}_{role}.jpg"
            _save_jpg(fpath, frame, int(cfg["jpeg_quality"]))
            frames.append({"role": role, "t_ms": int(round(fidx * 1000.0 / fps)),
                           "path": fpath.relative_to(OUT_DIR).as_posix()})
        rec = {
            "id": eid, "video_id": vid, "series": video.get("series"), "episode": video.get("episode"),
            "source_path": video["source_path"], "video_title": video.get("filename"),
            "start_ms": st, "end_ms": ed, "peak_ms": int(pk),
            "tag": e["tag"], "observed": e["observed"], "inferred": e["inferred"],
            "confidence": e.get("confidence", 0.3), "frames": frames,
            "review_status": "pending", "reason": e.get("reason", ""), "metrics": e.get("metrics", {}),
            "related_ids": [], "origin": origin,
        }
        if e.get("_plugin"):
            rec["plugin"] = e["_plugin"]
        result.append(rec)
    cap.release()
    return result


def merge_events_for_video(video_id: str, new_events: list[dict]) -> list[dict]:
    """用本次扫描结果替换该视频原有的 auto-m0 事件，保留 manual / 其它来源。"""
    all_events = read_jsonl(OUT_DIR / "events.jsonl")
    kept = [e for e in all_events if not (e.get("video_id") == video_id and e.get("origin") == "auto-m0")]
    merged = kept + new_events
    order = {v["video_id"]: i for i, v in enumerate((read_json(OUT_DIR / "index.json") or {}).get("videos", []))}
    merged.sort(key=lambda e: (order.get(e.get("video_id"), 9999), e.get("start_ms", 0), e.get("id", "")))
    write_jsonl(OUT_DIR / "events.jsonl", merged)
    return merged


def scan_one(video: dict, start_ms: int | None = None, end_ms: int | None = None, cfg: dict | None = None,
             verbose: bool = True, full: bool = False) -> dict:
    ensure_out()
    cfg = cfg or load_config()
    path = REPO_ROOT / video["source_path"]
    dur = int(video.get("duration_ms") or 0)
    s = 0 if start_ms is None else max(0, int(start_ms))
    e = dur if end_ms is None else min(dur or 10**9, int(end_ms))
    if e <= s:
        raise ValueError("时间范围为空")
    if verbose:
        print(f"  → {video.get('series')} · {video.get('episode_label') or '单篇'}  {ms_to_tc(s)}–{ms_to_tc(e)}", flush=True)
    samples, meta = sample_segment(path, s, e, cfg, verbose=verbose)
    if not samples:
        raise RuntimeError("没有采样到任何帧")
    candidates = events_from_samples(video, samples, cfg)
    events = materialize_events(video, candidates, cfg)

    # 插件入口（M0 均为预留，返回空）
    plugin_events, plugin_errors = run_stage("post_scan", {"video": video, "samples": samples, "events": events, "config": cfg})
    if plugin_events:
        events.extend(materialize_events(video, plugin_events, cfg, origin="plugin"))

    merge_events_for_video(video["video_id"], events)

    # 状态记录
    state = read_json(OUT_DIR / "scan_state.json", {}) or {}
    prev = state.get(video["video_id"], {})
    segs = prev.get("segments", [])
    if {"start_ms": s, "end_ms": e} not in segs:
        segs.append({"start_ms": s, "end_ms": e})
    state[video["video_id"]] = {
        "status": "done" if (full or (s == 0 and e >= dur)) else "partial",
        "full_scanned": bool(full or (s == 0 and e >= dur)),
        "duration_ms": dur, "segments": segs, "events": len(events),
        "scanned_at": now_iso(), "elapsed_s": meta["elapsed_s"],
        "decode_frames": meta["decode_frames"], "sampled": meta["sampled"],
    }
    write_json(OUT_DIR / "scan_state.json", state)

    # 指标 + 统计
    stats = {
        "at": now_iso(), "video_id": video["video_id"], "series": video.get("series"),
        "start_ms": s, "end_ms": e, "sampled": len(samples), "decode_frames": meta["decode_frames"],
        "elapsed_s": meta["elapsed_s"],
        "sec_per_min_material": (meta["elapsed_s"] / max(1e-6, (e - s) / 60000.0)),
        "events": len(events), "candidates": len(candidates),
        "baseline": sum(1 for x in events if x["tag"] == "baseline"),
        "by_tag": {t: sum(1 for x in events if x["tag"] == t) for t in sorted({x["tag"] for x in events})},
        "diff_percentiles": _percentiles([x["diff"] for x in samples]),
        "changed_percentiles": _percentiles([x["changed"] for x in samples]),
        "plugin_errors": plugin_errors,
        "profile": cfg["profile"], "cfg_version": cfg["version"],
    }
    append_jsonl(OUT_DIR / "stats_scan.jsonl", stats)
    if verbose:
        print(f"    事件 {len(events)}（{stats['by_tag']}）；每分钟素材耗时 {stats['sec_per_min_material']:.2f}s", flush=True)
    return {"events": len(events), "stats": stats, "samples": len(samples)}


def scan_all(cfg: dict | None = None, resume: bool = True, verbose: bool = True) -> dict:
    idx = read_json(OUT_DIR / "index.json")
    if not idx:
        raise SystemExit("还没有索引，请先运行 scan")
    cfg = cfg or load_config()
    state = read_json(OUT_DIR / "scan_state.json", {}) or {}
    done = 0
    skipped = 0
    for v in idx["videos"]:
        if v.get("is_duplicate"):
            skipped += 1
            continue
        st = state.get(v["video_id"], {})
        if resume and st.get("full_scanned"):
            skipped += 1
            continue
        try:
            scan_one(v, 0, v.get("duration_ms"), cfg, verbose=verbose, full=True)
            done += 1
        except Exception as ex:  # noqa: BLE001
            print(f"  !! {v.get('filename')}: {type(ex).__name__}: {ex}", flush=True)
    return {"done": done, "skipped": skipped}
