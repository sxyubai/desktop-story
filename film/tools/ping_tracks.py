"""Build separate monitor return and XP recorder channels, 48 kHz."""

import audio
import numpy as np
from ping_screen import out
from scipy.io import wavfile
from scipy.signal import resample_poly

R = 48000


def load(k):
    sr, s = wavfile.read(out / (k + ".wav"))
    a = resample_poly(s.astype("f"), R, sr)
    return a / max(abs(a))


def stretch(a, rate):
    return np.interp(np.arange(0, len(a), rate), np.arange(len(a)), a)


def layer(dst, at, a, v):
    i = round(at * R)
    n = min(len(dst) - i, len(a))
    dst[i : i + n] += a[:n] * v


def write(k, a):
    assert np.max(np.abs(a)) < 1, k
    wavfile.write(out / (k + ".wav"), R, (a * 32767).astype("int16"))


def glass():
    t = np.arange(R // 3) / R
    return np.exp(-30 * t) * (
        np.sin(2 * np.pi * 885 * t) * 0.36
        + np.sin(2 * np.pi * 1510 * t) * 0.17
        + np.sin(2 * np.pi * 211 * t) * 0.46
    )


def tracks():
    ret = np.zeros(3 * R, "f")
    layer(ret, 0.08, load("test"), 0.49)
    for t in [2.43, 2.64]:
        layer(ret, t, audio.tone(1150, 0.1, 0.05), 0.095)
    write("试音回单_221854", ret)
    dad = np.zeros(116 * R, "f")
    other = np.zeros_like(dad)
    layer(dad, 5, stretch(load("hello"), 1.03), 0.43)
    for t in [5.11, 5.36]:
        layer(other, t, glass(), 0.21)
    layer(other, 5.52, stretch(load("outside"), 0.89), 0.41)
    other[9 * R :] = 0
    song = dad[20 * R :]
    dry = load("../dad")
    for i, j, t, s in [
        (0.09, 1.12, 0.21, 1.08),
        (1.2, 2.23, 1.33, 0.97),
        (2.3, 3.86, 2.5, 0.95),
    ]:
        layer(song, t, stretch(dry[int(i * R) : int(j * R)], s), 0.47)
    starts = [6, 13, 20, 27, 34, 42, 49, 57, 64, 71, 78, 86, 90]
    for j, t in enumerate(starts):
        layer(song, t, stretch(load("song" + str(j)), [0.94, 0.97, 1.02][j % 3]), 0.45)
    noise = np.random.default_rng(11).normal(0, 0.007, len(song))
    song += noise
    song[-R:] *= np.linspace(1, 0, R)
    write("爸爸唱歌_2026", song)
    write("爸爸_本地", dad)
    write("传入_许满", other)
    write("双轨_221900", np.column_stack([dad, other]))
    assert (
        not np.any(other[: 5 * R])
        and not np.any(other[9 * R :])
        and len(song) == 96 * R
    )
    return ret, dad + other


if __name__ == "__main__":
    tracks()
