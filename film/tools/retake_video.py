"""Non-destructive Studio inserts on the original recording's time base."""

import re
import subprocess
from pathlib import Path

from manual_record import FPS
from capture_master import SUPPORTED_FPS, sample_at
from studio_camera import FFMPEG, pose


def has_audio(path):
    probe = subprocess.run(
        [str(FFMPEG), "-hide_banner", "-i", str(path)], capture_output=True, check=False
    )
    return b"Audio:" in probe.stderr


def clip_camera(plan, first, end):
    """Preserve easing even when the in-point is halfway through a move."""

    def source(index):
        for a, b in plan.get("omit", []):
            if index >= a:
                index += b - a
        return index

    keys = plan.get("keys", [])
    if not keys:
        return []
    start = source(first)
    if not plan.get("omit"):
        return [dict(k, frame=k["frame"] - start) for k in keys if k["frame"] < end]
    return poses(lambda n: pose(keys, source(n)), first, end)


def poses(sample, first, end):
    keys = []
    before = [0, 0, 1]
    for n in range(first, end):
        value = sample(n)
        if before != value:
            keys.append({"frame": n - first, "frames": 0, "from": before, "to": value})
            before = value
    return keys


def splice_camera(plan, first, end, length, total, *, keep=True):
    """Store an edited take in output-frame time, including previous jump cuts."""
    if not plan.get("keys"):
        return []
    if keep and length == end - first and not plan.get("omit"):
        return plan["keys"]

    def sample(frame):
        if frame >= first + length:
            frame += end - first - length
        elif frame >= first:
            if not keep:
                return [0, 0, 1]
            frame = min(frame, end - 1)
        for a, b in plan.get("omit", []):
            if frame >= a:
                frame += b - a
        return pose(plan["keys"], frame)

    return poses(sample, 0, total)


def assemble(original, patch, output, *, first, end, total, length, size, fps=FPS):
    """Trim in frames/samples, fill silent inserts, then atomically publish a new MP4."""
    original, patch, output = map(Path, (original, patch, output))
    if output.exists() or output.resolve() in (original.resolve(), patch.resolve()):
        raise ValueError("重录必须写到独立的新版本")
    if not 0 <= first < end <= total or length < 1:
        raise ValueError("重录区间超出了原片")
    if fps not in SUPPORTED_FPS:
        raise ValueError("无法按原片帧率重录")
    audio = [has_audio(p) for p in (original, patch)]
    spans = [(0, 0, first), (1, 0, length), (0, end, total)]
    parts, streams = [], []
    w, h = size
    written = 0
    for i, (source, a, b) in enumerate(spans):
        if a == b:
            continue
        count = b - a
        audio_count = sample_at(written+count,fps) - sample_at(written,fps)
        written += count
        parts.append(
            f"[{source}:v]trim=start_frame={a}:end_frame={b},"
            f"scale={w}:{h},setsar=1,tpad=stop_mode=clone:stop={count},"
            f"trim=end_frame={count},setpts=N/({fps}*TB)[v{i}]"
        )
        label = f"[v{i}]"
        if any(audio):
            if audio[source]:
                feed = (
                    f"[{source}:a]aresample=48000,aformat=channel_layouts=stereo,"
                    f"atrim=start_sample={sample_at(a,fps)}:end_sample={sample_at(b,fps)},apad,"
                )
            else:
                feed = "anullsrc=r=48000:cl=stereo,"
            parts.append(feed + f"atrim=end_sample={audio_count},asetpts=N/SR/TB[a{i}]")
            label += f"[a{i}]"
        streams.append(label)
    parts.append(
        "".join(streams)
        + f"concat=n={len(streams)}:v=1:a={int(any(audio))}[video]"
        + ("[audio]" if any(audio) else "")
    )
    result = output.with_name("assembling.mp4")
    args = [
        str(FFMPEG),
        "-v",
        "error",
        "-nostdin",
        "-i",
        str(original),
        "-i",
        str(patch),
        "-filter_complex",
        ";".join(parts),
        "-map",
        "[video]",
    ]
    if any(audio):
        args += ["-map", "[audio]", "-c:a", "aac", "-b:a", "192k"]
    args += [
        "-c:v",
        "libx264",
        "-threads",
        "4",
        "-preset",
        "veryfast",
        "-crf",
        "12",
        "-pix_fmt",
        "yuv420p",
        "-r",
        str(fps),
        "-movflags",
        "+faststart",
        str(result),
    ]
    try:
        subprocess.run(args, check=True)
        import cv2

        reader = cv2.VideoCapture(str(result))
        try:
            if round(reader.get(cv2.CAP_PROP_FRAME_COUNT)) != total - (end - first) + length:
                raise ValueError("重录成片长度校验失败，原片仍保留")
        finally:
            reader.release()
        result.replace(output)
    finally:
        result.unlink(missing_ok=True)
    return any(audio)


def media_range(header, size):
    """Chromium's native player requests byte ranges for seeking and scrubbing."""
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", header or "")
    if not match:
        return 0, size
    first, last = match.groups()
    if not first:
        return max(0, size - int(last or 0)), size
    return int(first), min(size, int(last) + 1 if last else size)
