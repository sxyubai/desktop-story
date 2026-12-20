"""Join the four first-episode sections, conforming the pilot to 1080p."""

import subprocess
import sys
import wave

import numpy as np
from ping_screen import ff, out, public
from scipy.io import wavfile

parts = [out / "open.mp4", out / "before.mp4", out / "xp.mp4", out / "after.mp4"]
if "--reuse-opening" not in sys.argv:
    subprocess.run(
        [
            ff,
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(out.parent / "v04/七秒_试拍04.mp4"),
            "-vf",
            "scale=1920:1080:flags=lanczos",
            "-c:v",
            "libx264",
            "-threads",
            "6",
            "-preset",
            "veryfast",
            "-crf",
            "16",
            "-c:a",
            "copy",
            str(parts[0]),
        ],
        check=True,
    )
(out / "join.txt").write_text(
    "".join(
        "file '" + p.name + "'\nduration " + str(d) + "\n"
        for p, d in zip(parts, [90, 102, 109, 126])
    )
)
# Each AAC segment has its own encoder delay. Concatenate exact PCM samples first.
with wave.open(str(out / "episode1.wav"), "wb") as w:
    w.setparams((2, 2, 48000, 0, "NONE", ""))
    for source, seconds in zip(
        [
            out.parent / "v04/mix.wav",
            out / "before.wav",
            out / "xp.wav",
            out / "after.wav",
        ],
        [90, 102, 109, 126],
    ):
        rate, data = wavfile.read(source)
        assert rate == 48000 and len(data) == seconds * rate and data.dtype == np.int16
        if data.ndim == 1:
            data = np.repeat(data[:, None], 2, axis=1)
        w.writeframes(data.tobytes())
subprocess.run(
    [
        ff,
        "-y",
        "-v",
        "error",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        str(out / "join.txt"),
        "-map",
        "0:v:0",
        "-c:v",
        "copy",
        str(out / "picture.mp4"),
    ],
    check=True,
)
subprocess.run(
    [
        ff,
        "-y",
        "-v",
        "error",
        "-i",
        str(out / "picture.mp4"),
        "-i",
        str(out / "episode1.wav"),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "224k",
        "-movflags",
        "+faststart",
        str(public / "报平安_01_八月十二号_工作样片.mp4"),
    ],
    check=True,
)
