"""Decode edits, count presented frames and compare recorded cues with source audio."""

import re
import subprocess
import sys

import numpy as np
from ping_screen import ff, out, public
from scipy.io import wavfile


def wav(name):
    rate, w = wavfile.read(out / (name + ".wav"))
    assert rate == 48000
    return w.astype("f") / 32768


def measure(path, duration, compare):
    args = [ff, "-hide_banner", "-xerror", "-threads", "3", "-i", str(path)]
    cmd = args + ["-map", "0:v", "-an", "-fps_mode", "passthrough", "-f", "null", "-"]
    info = subprocess.run(cmd, stderr=subprocess.PIPE, check=True).stderr.decode(
        "utf8", "replace"
    )
    frames = int(re.findall(r"frame=\s*(\d+)", info)[-1])
    print(path.name, "frames", frames, "target", duration * 30, flush=True)
    assert "1920x1080" in info and "30 fps" in info and frames == duration * 30
    pcm = np.frombuffer(
        subprocess.check_output(
            args
            + [
                "-loglevel",
                "error",
                "-vn",
                "-ac",
                "1",
                "-ar",
                "48000",
                "-f",
                "f32le",
                "-",
            ]
        ),
        np.float32,
    )
    print("sound", round(len(pcm) / 48000, 4), np.max(abs(pcm)), flush=True)
    assert abs(len(pcm) / 48000 - duration) < 0.065 and 0.005 < np.max(abs(pcm)) < 1
    from scipy.signal import correlate

    for start, x in compare:
        i = round(start * 48000)
        y = pcm[i - 4800 : i + len(x) + 4800]
        j = np.argmax(correlate(y, x, mode="valid", method="fft"))
        c = np.corrcoef(y[j : j + len(x)], x)[0, 1]
        print(
            "cue",
            start,
            "delay (ms)",
            round((j - 4800) / 48, 1),
            "correlation",
            round(c, 4),
            flush=True,
        )
        assert abs(j - 4800) < 2200 and c > 0.91


if __name__ == "__main__":
    for i, length in [(1, 427), (2, 449), (3, 575)]:
        if len(sys.argv) > 1 and str(i) not in sys.argv:
            continue
        path = next(public.glob(f"报平安_0{i}_*工作样片.mp4"))
        comp = []
        if i == 1:
            old = wav("../v04/爸爸唱歌_2008")
            comp = [
                (68.5, old),
                (76.4, old[3 * 48000 : 5 * 48000]),
                (105, old[4 * 48000 :]),
            ]
        if i == 3:
            x = int((out / "call_start.txt").read_text())
            dual = wav("双轨_221900")
            ret = wav("试音回单_221854")
            song = wav("爸爸唱歌_2026")
            assert len(ret) == 3 * 48000 and len(song) == 96 * 48000
            assert np.array_equal(song, dual[20 * 48000 :, 0])
            assert not dual[: 5 * 48000].any() and not dual[9 * 48000 :, 1].any()
            comp = [
                (x + 10, ret),
                (x + 21, dual[5 * 48000 : 9 * 48000].sum(1)),
                (x + 36, song),
            ]
        measure(path, length, comp)
