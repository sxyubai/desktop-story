"""通用小工具：路径、时间码、JSON/JSONL、中文数字。"""
from __future__ import annotations

import json
import os
import re
import time
from pathlib import Path
from typing import Any, Iterable

REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = Path(__file__).resolve().parent / "out"


def ensure_out() -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "frames").mkdir(exist_ok=True)
    (OUT_DIR / "handoff").mkdir(exist_ok=True)
    return OUT_DIR


def now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S")


def read_json(path: Path, default: Any = None) -> Any:
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def write_json(path: Path, obj: Any) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def read_jsonl(path: Path) -> list[dict]:
    out: list[dict] = []
    p = Path(path)
    if not p.exists():
        return out
    for line in p.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            out.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return out


def write_jsonl(path: Path, rows: Iterable[dict]) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def append_jsonl(path: Path, row: dict) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def ms_to_tc(ms: int | float | None, with_ms: bool = False) -> str:
    if ms is None:
        return "??:??"
    ms = int(round(ms))
    sign = "-" if ms < 0 else ""
    ms = abs(ms)
    h, rem = divmod(ms, 3600_000)
    m, rem = divmod(rem, 60_000)
    s, milli = divmod(rem, 1000)
    base = f"{h}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"
    if with_ms:
        base += f".{milli:03d}"
    return sign + base


_TC_RE = re.compile(r"^\s*(?:(\d+):)?(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$")


def parse_tc(text: str | int | float) -> int:
    """接受 '80'、'01:20'、'00:01:20'、'1:20.5'，返回毫秒。非法抛 ValueError。"""
    if isinstance(text, (int, float)):
        return int(round(float(text) * 1000))
    t = str(text).strip()
    if not t:
        raise ValueError("空时间")
    parts = t.replace("：", ":").split(":")
    if len(parts) > 3:
        raise ValueError(f"时间格式不支持: {text}")
    try:
        nums = [float(p) for p in parts if p != ""]
    except ValueError as e:
        raise ValueError(f"时间格式不支持: {text}") from e
    if not nums:
        raise ValueError(f"时间格式不支持: {text}")
    sec = 0.0
    for n in nums:
        sec = sec * 60 + n
    return int(round(sec * 1000))


CN_DIGITS = {"零": 0, "〇": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}


def cn_to_int(s: str) -> int | None:
    """把 '1' / '一' / '十二' / '二十一' 转成整数；失败返回 None。"""
    s = s.strip()
    if not s:
        return None
    if s.isdigit():
        return int(s)
    if s == "十":
        return 10
    if s in CN_DIGITS:
        return CN_DIGITS[s]
    if "十" in s:
        left, _, right = s.partition("十")
        tens = CN_DIGITS.get(left, None) if left else 1
        ones = CN_DIGITS.get(right, None) if right else 0
        if tens is None or ones is None:
            return None
        return tens * 10 + ones
    return None


_EP_RE = re.compile(r"第\s*([0-9一二两三四五六七八九十〇零]+)\s*[集期话回]")


def parse_episode(name: str) -> int | None:
    m = _EP_RE.search(name)
    if not m:
        return None
    return cn_to_int(m.group(1))


def series_sort_key(name: str) -> tuple:
    return (name,)


def human_mb(n: int) -> str:
    return f"{n / 1_000_000:.1f} MB"


def rel_posix(path: Path, start: Path) -> str:
    try:
        return path.resolve().relative_to(start.resolve()).as_posix()
    except ValueError:
        return path.resolve().as_posix()


def safe_text(s: Any, limit: int = 0) -> str:
    t = str(s if s is not None else "")
    return t[:limit] if limit else t
