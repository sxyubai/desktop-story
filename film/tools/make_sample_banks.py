# -*- coding: utf-8 -*-
"""把用户提供的「键盘录音」切成单个敲击样本；把 CC0 mouse.opus 按 packs.rs 切成鼠标点击样本。
输出：
  film/assets_audio_src/user_keys/k_XX.wav     （48kHz mono 16-bit，峰值归一到 0.7）
  film/assets_audio_src/mouse_keys/m_XX.wav
"""
import wave, os, re
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'film', 'assets_audio_src')
OUT_K = os.path.join(SRC, 'user_keys')
OUT_M = os.path.join(SRC, 'mouse_keys')
os.makedirs(OUT_K, exist_ok=True)
os.makedirs(OUT_M, exist_ok=True)


def read_wav(p):
    with wave.open(p, 'rb') as w:
        sr = w.getframerate()
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return a, sr


def write_wav(p, a, sr=48000):
    a = np.clip(a, -1, 1)
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((a * 32767).astype(np.int16).tobytes())


# ---------- 1) 用户键盘录音 → 单键 ----------
a, sr = read_wav(os.path.join(SRC, 'user_typing.wav'))
WIN = 0.005
win = int(sr * WIN); m = len(a) // win
env = np.sqrt((a[:m * win].reshape(m, win) ** 2).mean(axis=1))
thr = 0.012
events = []; i = 0
while i < m:
    if env[i] > thr:
        j = i
        while j < m and env[j] > thr * 0.35:
            j += 1
        events.append([i * WIN, j * WIN, float(env[i:j].max())]); i = j
    else:
        i += 1
# 合并极近碎片（<15ms 的间隙视为同一次）
merged = []
for s, e, pk in events:
    if merged and s - merged[-1][1] < 0.015:
        merged[-1][1] = e; merged[-1][2] = max(merged[-1][2], pk)
    else:
        merged.append([s, e, pk])

n = 0; info = []
pk_all = [pk for s, e, pk in merged if e - s >= 0.010 and pk >= 0.014]
pk95 = float(np.percentile(pk_all, 95)) if pk_all else 0.1
for k, (s, e, pk) in enumerate(merged):
    if e - s < 0.010 or pk < 0.014:
        continue
    i0 = max(0, int((s - 0.004) * sr)); i1 = min(len(a), int((e + 0.040) * sr))
    seg = a[i0:i1].copy()
    # 淡出 15ms（半余弦），淡入 1ms
    f = min(len(seg), int(0.015 * sr))
    seg[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    fi = min(len(seg), int(0.001 * sr)); seg[:fi] *= np.linspace(0, 1, fi)
    p2 = float(np.abs(seg).max())
    if p2 < 1e-4: continue
    # 保留敲击的轻重起伏（按原录音峰值做 0.6 次幂的压缩），避免“每一下一样响”的机械感
    target = 0.72 * min(1.0, pk / pk95) ** 0.6
    target = max(0.28, target)
    seg = seg / p2 * target
    if len(seg) > int(0.30 * sr): seg = seg[:int(0.30 * sr)]
    write_wav(os.path.join(OUT_K, f'k_{n:02d}.wav'), seg)
    info.append((n, round(s, 3), round(e - s, 3), round(pk, 3), round(len(seg) / sr, 3)))
    n += 1
print('user key samples:', n)
for r in info:
    print(r)

# ---------- 2) cap mouse.opus 的 downs → 鼠标点击样本 ----------
mw = os.path.join(SRC, 'mouse.wav')
if os.path.exists(mw):
    mm, msr = read_wav(mw)
    s = open(os.path.join(SRC, 'packs.rs'), encoding='utf-8').read()
    block = s[s.find('const MOUSE'): s.find('const TRACKPAD')]
    for fn in os.listdir(OUT_M):
        if fn.endswith('.wav'): os.remove(os.path.join(OUT_M, fn))
    # 每个 Stroke = 按下 down + 回弹 up（保留原录音里 down→up 的时间间隔）
    strokes = re.findall(r'down: \((\d+), (\d+)\),\s*up: Some\(\((\d+), (\d+)\)\)', block)
    print('mouse strokes in packs.rs:', len(strokes), 'wav sr', msr, 'len', len(mm))
    for k, (ds, dl, us, ul) in enumerate(strokes):
        ds, dl, us, ul = int(ds), int(dl), int(us), int(ul)
        off = us - ds                 # 回弹相对按下的起点偏移（48k 帧，约 40~70ms）
        total = off + ul + int(0.006 * sr)
        buf = np.zeros(total, dtype=np.float32)
        d = mm[ds:ds + dl].copy(); u = mm[us:us + ul].copy()
        dp = float(np.abs(d).max()); up = float(np.abs(u).max())
        if dp > 1e-4: d = d / dp * 0.7
        if up > 1e-4: u = u / up * 0.5     # 回弹稍弱于按下
        buf[:dl] += d
        buf[off:off + ul] += u
        f = int(0.006 * sr); buf[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
        write_wav(os.path.join(OUT_M, f'm_{k:02d}.wav'), buf)
    print('mouse key samples:', len(os.listdir(OUT_M)))
