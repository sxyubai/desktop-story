# -*- coding: utf-8 -*-
"""《离线十年》样片 · 程序合成音效轨（无旁白、无 BGM）。
事件时间与 film/site/js/timeline.js 保持一致；BGM 由甲方后期提供（可单独合并）。
输出：film/out/sfx.wav（44.1kHz / 16-bit / stereo）
"""
import json, numpy as np, wave, os, math, re, random

SR = 48000
DUR = 60.0
HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
OUT = os.path.join(FILM, 'out', 'sfx.wav')
os.makedirs(os.path.dirname(OUT), exist_ok=True)

mix = np.zeros(int(SR * DUR) + SR, dtype=np.float32)
events = []          # (time, kind, gain)


def add(sig, t, gain=1.0):
    i = int(round(t * SR))
    if i < 0:
        i = 0
    end = min(len(mix), i + len(sig))
    mix[i:end] += (sig[:end - i] * gain).astype(np.float32)


def tone(freq, dur, decay, attack=0.002, harm=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * freq * t)
    if harm:
        s = s + harm * np.sin(2 * np.pi * freq * 2 * t)
    e = np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-t / decay)
    return (s * e).astype(np.float32)


def make_key(seed, gain=1.0, low=False):
    rng = np.random.default_rng(seed)
    n = int(0.055 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n).astype(np.float32)
    hp = np.diff(noise, prepend=0.0)
    body = np.sin(2 * np.pi * (95 if low else 130) * t) * np.exp(-t / 0.011) * 0.7
    sig = hp * np.exp(-t / 0.0045) * 0.55 + body
    return (sig * gain).astype(np.float32)


# ---------- 真实录音样本 ----------
# 键盘：用户提供的录音（film/assets_audio_src/user_typing.mp3）切成 70 个单键样本（user_keys/）
# 鼠标：CC0 mouse.opus（capsoftware/cap）按 packs.rs 切成 14 个点击样本（mouse_keys/）
KEY_DIR = os.path.join(FILM, 'assets_audio_src', 'user_keys')
MOUSE_DIR = os.path.join(FILM, 'assets_audio_src', 'mouse_keys')


def _load_wav(p):
    with wave.open(p, 'rb') as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0


def load_bank(d):
    return [_load_wav(os.path.join(d, fn)) for fn in sorted(os.listdir(d)) if fn.endswith('.wav')]


KEY_BANK = load_bank(KEY_DIR)
MOUSE_BANK = load_bank(MOUSE_DIR)

# 重音样本（峰值×时长 前 5 个）留给空格/回车/退格；其余做字母键
_score = [float(np.abs(s).max()) * len(s) for s in KEY_BANK]
_order = sorted(range(len(KEY_BANK)), key=lambda i: -_score[i])
LONG = _order[:5]
SHORT = _order[5:]


def add_key_sample(t, gain=1.0, kind='letter', rng=None):
    pool = LONG if kind == 'long' else SHORT
    idx = pool[rng.randrange(len(pool))] if rng else pool[0]
    add(KEY_BANK[idx], t, gain)


def add_mouse_sample(t, gain=1.0, rng=None):
    idx = rng.randrange(len(MOUSE_BANK)) if rng else 0
    add(MOUSE_BANK[idx], t, gain)


def make_click(seed=1, gain=1.0):
    rng = np.random.default_rng(seed)
    n = int(0.035 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n).astype(np.float32) * np.exp(-t / 0.003)
    sig = noise * 0.5 + 0.62 * np.sin(2 * np.pi * 2500 * t) * np.exp(-t / 0.006)
    return (sig * gain).astype(np.float32)


def make_qq(kind='msg'):
    if kind == 'msg':
        f = 1568.0
        a = tone(f, 0.10, 0.035, harm=0.30)
        b = tone(f, 0.10, 0.035, harm=0.30)
        s = np.concatenate([a, np.zeros(int(0.035 * SR), np.float32), b])
        return (s * 0.5).astype(np.float32)
    if kind == 'online':
        a = tone(1046.5, 0.13, 0.05, harm=0.2)
        b = tone(1318.5, 0.22, 0.07, harm=0.2)
        s = np.concatenate([a, np.zeros(int(0.035 * SR), np.float32), b])
        return (s * 0.5).astype(np.float32)
    return np.zeros(1, dtype=np.float32)


def make_glitch(start, dur, white_at, black_at, switch_at):
    """故障转场音（C3 参数化）：start = glitch 起点（秒），dur = 时长（到 fullAt）。
    white_at / black_at / switch_at 来自同一条 world_switch.fx（绝对时刻）；
    包络关键点 [0, .42, .36, .20, .46, 0] 对应 [start, white_at 前 0.05s, white_at, black_at, switch_at, start+dur]，
    「嘣」落在 white_at 闪光瞬间 —— 不再写死 34.50s / 1.90s。"""
    start, dur = float(start), float(dur)
    end = start + dur
    white_at = max(start, min(float(white_at), end))
    black_at = max(white_at, min(float(black_at), end))
    switch_at = max(black_at, min(float(switch_at), end))
    n = max(1, int(dur * SR))
    tt = np.arange(n) / SR
    ta = tt + start
    rng = np.random.default_rng(2024)
    noise = rng.standard_normal(n).astype(np.float32)
    hp = np.diff(noise, prepend=0.0)
    # 包络关键点（时间 → 强度）：白闪前 0.05s 抬升（若窗口太窄则按比例收窄），其余对齐到 fx 各相位
    lead = min(0.05, (white_at - start) * 0.5)
    xs, ys = [start], [0.00]
    for x, y in [(white_at - lead, 0.42), (white_at, 0.36), (black_at, 0.20), (switch_at, 0.46), (end, 0.00)]:
        if x > xs[-1]:
            xs.append(x); ys.append(y)
    env = np.interp(ta, xs, ys).astype(np.float32)
    gate = (0.65 + 0.35 * np.sin(2 * np.pi * 23 * tt)).astype(np.float32)
    hiss = hp * env * gate * 0.8
    # 下滑低频
    ph = np.cumsum(2 * np.pi * (240 * np.exp(-tt * 1.25)) / SR)
    hum = np.sin(ph) * env * 0.5
    # 白闪瞬间的“嘣”
    thump = np.zeros(n, np.float32)
    i = max(0, min(int((white_at - start) * SR), n - 1))
    tl = np.arange(int(0.28 * SR)) / SR
    thump[i:i + len(tl)] = (np.sin(2 * np.pi * 92 * tl) * np.exp(-tl / 0.06) * 0.9)[:n - i]
    return (hiss + hum + thump).astype(np.float32) * 0.55


def make_boot(dur=3.6):
    """类 XP 开机的上行和弦（自合成，非原版音效）。dur = 总时长（秒，事件字段）；音符起音点/音色是固定形状。"""
    notes = [(261.63, 0.00), (329.63, 0.22), (392.00, 0.44), (523.25, 0.68), (659.25, 0.94)]
    n_out = max(1, int(float(dur) * SR))
    out = np.zeros(n_out, dtype=np.float32)
    for f, st in notes:
        n = int(2.4 * SR)
        t = np.arange(n) / SR
        s = np.sin(2 * np.pi * f * t) * 0.55 + np.sin(2 * np.pi * f * 2 * t) * 0.14 + np.sin(2 * np.pi * f * 3 * t) * 0.05
        a = np.minimum(1.0, t / 0.22)
        d = np.exp(-t / 0.95)
        i = int(st * SR)
        if i >= n_out:
            continue
        m = min(n, n_out - i)
        out[i:i + m] += (s * a * d * 0.5)[:m].astype(np.float32)
    return out


def make_heartbeat(dur=6.0, beats=6, interval=0.95, fade_from=0.25):
    """低频心跳（C3 参数化）：dur 总时长（秒）、beats 次数、interval 间隔（秒）、音量从 fade_from 渐入到 1.0。
    起点由事件 at 决定（add 时放置），不再写死 53.3s → 58.9s。"""
    n_out = max(1, int(float(dur) * SR))
    out = np.zeros(n_out, dtype=np.float32)
    for k in range(int(beats)):
        st = k * float(interval)
        for j, (f, g) in enumerate([(62, 0.85), (54, 0.6)]):
            t0 = st + j * 0.17
            n = int(0.20 * SR)
            t = np.arange(n) / SR
            s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.055) * g
            i = int(t0 * SR)
            m = min(n, n_out - i)
            if i < n_out and m > 0:
                out[i:i + m] += s[:m].astype(np.float32)
    out *= np.linspace(float(fade_from), 1.0, n_out).astype(np.float32)
    return out


# ---------- 音效事件表：由引擎编译产出（film/engine/make.mjs → film/out/compiled/sfx_events.json） ----------
# 事件类型：key（键盘，真实样本轮换）/ mouse（真实鼠标样本：按下+回弹）/ qq_msg / qq_online /
#           ai_tick（旧版 GPT 流式轻响，兼容旧表）/ glitch（故障转场：dur / whiteAt / blackAt / switchAt）/
#           boot（类 XP 开机：dur）/ heartbeat（心跳：dur / beats / interval / fadeFrom）
SFX_JSON = os.path.join(FILM, 'out', 'compiled', 'sfx_events.json')


def load_events():
    if not os.path.exists(SFX_JSON):
        raise SystemExit('缺少 ' + SFX_JSON + '，请先运行：node film/engine/make.mjs')
    with open(SFX_JSON, encoding='utf-8') as f:
        return json.load(f)['events']


def main():
    global mix
    events = load_events()
    krng = random.Random(20261217)
    for ev in events:
        k = ev['kind']; tk = ev['at']; g = ev.get('gain', 1.0)
        if k == 'key':
            add_key_sample(tk, g, ev.get('pool', 'letter'), krng)
        elif k == 'mouse':
            add_mouse_sample(tk, g, krng)
        elif k == 'qq_msg':
            add(make_qq('msg'), tk, g)
        elif k == 'qq_online':
            add(make_qq('online'), tk, g)
        elif k == 'ai_tick':
            add(tone(2600, 0.018, 0.006, attack=0.001), tk, g)
        elif k == 'glitch':
            # C3 参数化：起止与白闪/黑场/切换点全部来自事件（world_switch.fx）
            add(make_glitch(tk, ev['dur'], ev['whiteAt'], ev['blackAt'], ev['switchAt']), tk, g)
        elif k == 'boot':
            add(make_boot(ev['dur']), tk, g)
        elif k == 'heartbeat':
            add(make_heartbeat(ev['dur'], ev['beats'], ev['interval'], ev['fadeFrom']), tk, g)
        else:
            raise SystemExit('未知音效事件 kind: ' + k)
    print('user key samples:', len(KEY_BANK), ' mouse samples:', len(MOUSE_BANK))
    print('sfx events:', len(events))

    # ---------- 归一化 + 写 WAV ----------
    peak = float(np.max(np.abs(mix)))
    print('raw peak', peak)
    if peak > 0.9:
        mix *= 0.90 / peak
    mix = mix[:int(SR * DUR)]
    stereo = np.stack([mix, mix], axis=1)
    pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)
    with wave.open(OUT, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('wrote', OUT, 'dur', DUR, 'events', len(events))
    for e in events[:6]:
        print(e)


if __name__ == '__main__':
    main()
