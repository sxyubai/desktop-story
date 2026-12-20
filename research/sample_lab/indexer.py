"""视频库索引：发现、元数据、内容哈希去重、系列/集号识别。"""
from __future__ import annotations

import hashlib
import re
import subprocess
import sys
from pathlib import Path

import cv2

from .util import (OUT_DIR, REPO_ROOT, ensure_out, ms_to_tc, parse_episode, now_iso,
                   read_json, write_json)

FFMPEG = REPO_ROOT / "film" / "tools" / "bin" / "ffmpeg.exe"
if not FFMPEG.exists():
    FFMPEG = Path("ffmpeg")


def sha1_file(path: Path, chunk: int = 8 * 1024 * 1024) -> str:
    h = hashlib.sha1()
    with open(path, "rb") as f:
        while True:
            b = f.read(chunk)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def ffmpeg_probe(path: Path) -> dict:
    """用 ffmpeg -i 读容器信息（时长、音轨、字幕轨）。失败返回空 dict。"""
    try:
        r = subprocess.run([str(FFMPEG), "-hide_banner", "-i", str(path)],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=40)
        text = r.stderr or ""
    except Exception:  # noqa: BLE001
        return {}
    info: dict = {}
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", text)
    if m:
        h, mnt, sec = int(m.group(1)), int(m.group(2)), float(m.group(3))
        info["duration_ms_ffmpeg"] = int(round((h * 3600 + mnt * 60 + sec) * 1000))
    info["has_audio"] = bool(re.search(r"Stream #\d+:\d+.*?: Audio:", text))
    info["has_subtitle"] = bool(re.search(r"Stream #\d+:\d+.*?: Subtitle:", text))
    return info


def cv2_probe(path: Path) -> dict:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        return {"error": "cv2 cannot open"}
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0)
    n = float(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    cap.release()
    out = {"fps": round(fps, 3), "frame_count": int(n), "width": w, "height": h}
    if fps > 0 and n > 0:
        out["duration_ms"] = int(round(n / fps * 1000))
    return out


def discover(input_dir: Path) -> list[Path]:
    return sorted([p for p in input_dir.rglob("*") if p.is_file() and p.suffix.lower() in (".mp4", ".m4v", ".mov", ".mkv", ".webm")])


def build_index(input_dir: Path | None = None, verbose: bool = True) -> dict:
    ensure_out()
    if input_dir is None:
        input_dir = REPO_ROOT / "references" / "参考视频"
    input_dir = input_dir.resolve()
    if not input_dir.exists():
        raise FileNotFoundError(f"输入目录不存在: {input_dir}")

    files = discover(input_dir)
    videos: list[dict] = []
    seen_hash: dict[str, str] = {}
    errors: list[dict] = []
    series_first_seen: dict[str, int] = {}
    for i, path in enumerate(files):
        try:
            rel_to_repo = path.relative_to(REPO_ROOT).as_posix() if path.is_relative_to(REPO_ROOT) else path.as_posix()
            rel_to_input = path.relative_to(input_dir).as_posix()
            content_hash = sha1_file(path)
            vid = "v" + content_hash[:10]
            ff = ffmpeg_probe(path)
            cv = cv2_probe(path)
            if "error" in cv and not ff:
                errors.append({"path": rel_to_input, "error": cv["error"]})
                continue
            duration_ms = ff.get("duration_ms_ffmpeg") or cv.get("duration_ms")
            series = path.parent.name if path.parent != input_dir else "未分类"
            episode = parse_episode(path.stem)
            dup_of = seen_hash.get(content_hash)
            seen_hash.setdefault(content_hash, vid)
            if series not in series_first_seen:
                series_first_seen[series] = len(series_first_seen)
            rec = {
                "video_id": vid,
                "source_path": rel_to_repo,
                "rel_to_input": rel_to_input,
                "filename": path.name,
                "series": series,
                "episode": episode,
                "episode_label": f"第{episode}集" if episode else "",
                "bytes": path.stat().st_size,
                "duration_ms": duration_ms,
                "width": cv.get("width"),
                "height": cv.get("height"),
                "aspect": round(cv.get("width", 0) / cv.get("height", 1), 3) if cv.get("height") else None,
                "fps": cv.get("fps"),
                "frame_count": cv.get("frame_count"),
                "has_audio": ff.get("has_audio"),
                "has_subtitle": ff.get("has_subtitle"),
                "content_hash_sha1": content_hash,
                "duplicate_of": dup_of,
                "is_duplicate": bool(dup_of),
            }
            videos.append(rec)
            if verbose:
                dur = (duration_ms or 0) / 1000
                print(f"  [{i+1}/{len(files)}] {series} · {rec['episode_label'] or '单篇'}  {ms_to_tc(duration_ms)}  {rec['width']}x{rec['height']}  {rec['fps']}fps  {vid}", flush=True)
        except Exception as ex:  # noqa: BLE001
            errors.append({"path": str(path), "error": f"{type(ex).__name__}: {ex}"})

    # 系列结构：是否分集
    by_series: dict[str, list[dict]] = {}
    for v in videos:
        if v["is_duplicate"]:
            continue
        by_series.setdefault(v["series"], []).append(v)
    series_info: list[dict] = []
    for series, _ in sorted(series_first_seen.items(), key=lambda kv: kv[1]):
        items = by_series.get(series, [])
        eps = [v["episode"] for v in items if v["episode"] is not None]
        if eps and len(eps) == len(items):
            kind = "episodic"
        elif len(items) == 1 and not eps:
            kind = "single"
        elif eps:
            kind = "mixed"
        else:
            kind = "unknown"
        series_info.append({"series": series, "kind": kind, "count": len(items), "episodes": sorted(eps),
                            "order": series_first_seen[series]})
        for v in items:
            v["series_kind"] = kind

    # 自然排序：系列首次出现顺序 → 集号 → 文件名
    order = {s["series"]: s["order"] for s in series_info}
    videos.sort(key=lambda v: (order.get(v["series"], 999), v["episode"] if v["episode"] is not None else 9999, v["filename"]))

    total_ms = sum(v["duration_ms"] or 0 for v in videos if not v["is_duplicate"])
    idx = {
        "generated_at": now_iso(),
        "schema": "sample_lab.index.v1",
        "repo_root": str(REPO_ROOT).replace("\\", "/"),
        "input_dir": str(input_dir).replace("\\", "/"),
        "count": len(videos),
        "unique_count": sum(1 for v in videos if not v["is_duplicate"]),
        "total_duration_ms": total_ms,
        "series": series_info,
        "videos": videos,
        "errors": errors,
    }
    write_json(OUT_DIR / "index.json", idx)
    if verbose:
        print(f"索引完成：{len(videos)} 个视频，{idx['unique_count']} 个唯一，{ms_to_tc(total_ms)}（{total_ms/60000:.1f} 分钟），错误 {len(errors)}")
    return idx


def load_index() -> dict:
    idx = read_json(OUT_DIR / "index.json")
    if not idx:
        raise SystemExit("还没有索引，请先运行: python -m research.sample_lab scan")
    return idx


def by_id(idx: dict, vid: str) -> dict | None:
    for v in idx.get("videos", []):
        if v["video_id"] == vid:
            return v
    return None


if __name__ == "__main__":
    build_index()
