"""Mix audition stems for the seven-second recording in 报平安, episode 1."""
from argparse import ArgumentParser
import json
from math import gcd
from pathlib import Path
import hashlib

import numpy as np
from scipy import signal
from scipy.io import wavfile

BASE = Path(__file__).resolve().parents[1]
OUT = BASE / "out/studio/ping-voice"
RATE = 48000
N = 7 * RATE


def load(path):
    sr, pcm = wavfile.read(path)
    if pcm.ndim != 1 or pcm.dtype != np.int16:
        raise ValueError(f"Expected mono PCM16 {path}")
    d = gcd(RATE, sr)
    return signal.resample_poly(pcm.astype(float) / 32768, RATE // d, sr // d)


def band(y, low, high, order=2):
    sos = signal.butter(order, [low, high], fs=RATE, btype="band", output="sos")
    return signal.sosfilt(sos, y)


def normal(y, db):
    # Active RMS only, so lead-in and tail silence do not affect the balance.
    level = np.sqrt(np.mean(np.square(y[:len(y)//960*960].reshape(-1, 960)), axis=1))
    active = level[level > level.max() * .105]
    if not len(active):
        raise ValueError("Silent source")
    return y * 10**(db / 20) / np.sqrt(np.mean(active**2))


def shift(y, start):
    dest = np.zeros(N)
    first = round(start * RATE)
    a, b = max(0, first), min(N, first + len(y))
    if a >= b:
        raise ValueError("No samples at this time")
    dest[a:b] = y[a-first:b-first]
    return dest


def room(y, amount):
    # A few low-level first reflections, a little more audible across the shop.
    s = y.copy()
    for ms, gain in [(9.8, .12), (17.4, -.07), (27.5, .08), (38.7, .055), (61, -.042)]:
        n = round(RATE * ms / 1000)
        s[n:] += gain * y[:-n] * amount
    return s


def seconds(x):
    return round(x / RATE, 5)


def span(y):
    frames = np.nonzero(abs(y) > abs(y).max() * .04)[0]
    return [seconds(frames[0]), seconds(frames[-1]+1)]


def save(path, val):
    if abs(val).max() >= 1:
        raise ValueError(f"Clipping in {path}")
    wavfile.write(path, RATE, np.rint(val * 32767).astype("<i2"))


def make(dad, other, radio, folder, dad_start, other_start, radio_shift, presence=0.0):
    dad_pcm, other_pcm, fm_pcm = map(load, (dad, other, radio))
    if len(fm_pcm) + round(radio_shift * RATE) < N:
        raise ValueError("Broadcast must continue beyond the end of the recording")
    father = normal(room(band(shift(dad_pcm, dad_start), 93, 8200), .55), -17.0)
    man = normal(room(band(shift(other_pcm, other_start), 145, 4200), 1.8), -22.7)
    stop_at = span(father)[1]
    interrupt_at = span(man)[0]
    # A single continuous take of the radio. Let it emerge from under the last word.
    t = np.arange(N) / RATE
    fm = normal(band(shift(fm_pcm, radio_shift), 320, 3750), -29.8)
    lift = np.interp(t, [0, stop_at-.65, stop_at-.08, interrupt_at-.12,
                         interrupt_at+.08, span(man)[1], span(man)[1]+.24, 7],
                     [-2.6, -2.6, 6.4, 6.4, .5, .5, 4.8, 4.8])
    fm = room(np.tanh(fm*3.8)/3.8, 1.25) * 10**((lift+presence)/20)
    rng = np.random.default_rng(816)
    floor = normal(band(rng.standard_normal(N), 175, 3700), -51.)
    tracks = {"dad": father, "room": man, "radio": fm, "floor": floor}
    # The low-level radio never stops at the singer's cue.
    mono = band(sum(tracks.values()), 140, 5600, 2)
    mono = np.tanh(1.27 * mono)
    mono *= 10**(-2.2/20) / abs(mono).max()
    folder.mkdir(parents=True, exist_ok=True)
    stem_gain = min(1., .96 / max(abs(y).max() for y in tracks.values()))
    for key, y in tracks.items():
        save(folder / (key + ".wav"), y * stem_gain)
    master = folder / "爸爸唱歌_2008.wav"
    save(master, mono)
    sr, pcm = wavfile.read(master)
    if sr != RATE or pcm.shape != (N,):
        raise AssertionError((sr, pcm.shape))
    wavfile.write(folder / "回听_3至5秒.wav", RATE, pcm[3*RATE:5*RATE])
    wavfile.write(folder / "给妈妈_末段.wav", RATE, pcm[round(4.6*RATE):])
    metrics = dict(rate=sr, frames=N, channels=1, bits=16, stem_gain=stem_gain,
                   dad=span(father), other=span(man),
                   gap_between_speakers=round(interrupt_at - stop_at, 3),
                   dad_start=dad_start, other_start=other_start, presence=presence,
                   radio_start_offset=radio_shift, radio_remaining=seconds(len(fm_pcm)) + radio_shift - 7,
                   radio_rms_at_stop=[round(float(20*np.log10(np.sqrt(np.mean(x*x))+1e-12)),2)
                                      for x in np.split(fm[3*sr:5*sr],8)],
                   mix_peak_db=round(float(20*np.log10(abs(pcm).max()/32768)),2),
                   mix_rms_db=round(float(20*np.log10(np.std(pcm)/32768)),2),
                   sources=[dict(file=p.name, sha256=hashlib.sha256(p.read_bytes()).hexdigest())
                            for p in (dad, other, radio)],
                   sha256=hashlib.sha256(master.read_bytes()).hexdigest())
    (folder / "mix.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf8")
    print(folder.name, metrics["dad"], metrics["other"], metrics["radio_rms_at_stop"], metrics["mix_rms_db"])
    return metrics


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("dad", type=Path)
    parser.add_argument("other", type=Path)
    parser.add_argument("radio", type=Path)
    parser.add_argument("--folder", type=Path, default=OUT/"trial")
    parser.add_argument("--dad-start", type=float, default=.23)
    parser.add_argument("--other-start", type=float, default=4.65)
    parser.add_argument("--radio-shift", type=float, default=.16)
    parser.add_argument("--presence", type=float, default=0.)
    args = parser.parse_args()
    make(**vars(args))
