# -*- coding: utf-8 -*-
"""《离线十年》音轨合成器（事件表驱动，可扩展）。
时长 / 事件来自 film/out/compiled/sfx_events.json（meta.duration 决定 WAV 长度，meta.fadeOut/fadeUntil 决定全片淡出）。
支持：键盘/鼠标样本、QQ 提示、故障/开机/心跳、合成环境声（ambient）、外部音频片段 BGM/旁白（bgm / voice / clip，经 ffmpeg 解码）。
用法：python film/tools/audio.py [--events <sfx_events.json>] [--out <wav 路径>]
输出：默认 film/out/sfx.wav（48kHz / 16-bit / stereo）
"""
import json, shutil, subprocess, sys, numpy as np, wave, os, math, re, random

SR = 48000
if getattr(sys, "frozen", False):
    from studio_paths import FILM as _FILM
    FILM = str(_FILM)
else:
    FILM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(FILM, "tools")
OUT = os.path.join(FILM, 'out', 'sfx.wav')
os.makedirs(os.path.dirname(OUT), exist_ok=True)

mix = np.zeros(0, dtype=np.float32)   # 由 main() 按 events meta.duration 分配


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


def make_ambient(dur, flavor='wind', fade_in=0.5, fade_out=0.5):
    """程序合成环境声（不需要外部素材）：flavor = wind（低通风声）/ rain（高频沙沙）/ hiss（均匀底噪）。
    dur 秒；fade_in / fade_out 秒。确定性 RNG（同参数 → 同波形）。"""
    n = max(1, int(float(dur) * SR))
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(2025)
    noise = rng.standard_normal(n).astype(np.float32)
    if flavor == 'rain':
        noise = np.concatenate([noise[0:1], np.diff(noise)]).astype(np.float32)   # 高频沙沙
        gain = 0.16
    elif flavor == 'wind':
        k = max(1, int(0.02 * SR))
        noise = np.convolve(noise, np.ones(k, dtype=np.float32) / k, mode='same').astype(np.float32)
        noise *= (0.55 + 0.45 * np.sin(2 * np.pi * 0.11 * t + 0.7)).astype(np.float32)
        gain = 0.9
    else:
        gain = 0.10
    env = np.ones(n, dtype=np.float32)
    if fade_in and fade_in > 0:
        env *= np.clip(t / float(fade_in), 0, 1)
    if fade_out and fade_out > 0:
        env *= np.clip((float(dur) - t) / float(fade_out), 0, 1)
    return (noise * env * gain).astype(np.float32)


def _ffmpeg_path():
    for cand in (os.path.join(HERE, 'bin', 'ffmpeg.exe'), os.path.join(HERE, 'bin', 'ffmpeg'), shutil.which('ffmpeg')):
        if cand and os.path.exists(cand):
            return cand
    return None


def load_clip(path):
    """用 ffmpeg 把任意音频/视频文件解码为单声道 48k float32（wav / mp3 / ogg / m4a… 都行）。"""
    if not os.path.exists(path):
        raise SystemExit('音频素材不存在: ' + path)
    ff = _ffmpeg_path()
    if not ff:
        raise SystemExit('找不到 ffmpeg（期望 film/tools/bin/ffmpeg.exe 或 PATH 里的 ffmpeg）')
    r = subprocess.run([ff, '-v', 'error', '-i', path, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '1', '-ar', str(SR), '-'],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        raise SystemExit('ffmpeg 解码失败: ' + path + '\n' + r.stderr.decode('utf-8', 'replace')[:400])
    return np.frombuffer(r.stdout, dtype=np.float32).copy()


def shape_clip(sig, gain=1.0, fade_in=0.0, fade_out=0.0, loop=False, dur=None):
    """片段整形：增益、淡入/淡出（秒）与可选循环铺满 dur 秒。返回 float32。"""
    sig = np.asarray(sig, dtype=np.float32).copy()
    if loop and dur is not None and len(sig) > 0:
        need = int(float(dur) * SR)
        if need > len(sig):
            sig = np.tile(sig, int(np.ceil(need / len(sig))))[:need].astype(np.float32)
    if fade_in and fade_in > 0:
        k = min(len(sig), int(float(fade_in) * SR))
        sig[:k] *= np.linspace(0.0, 1.0, k, dtype=np.float32)
    if fade_out and fade_out > 0:
        k = min(len(sig), int(float(fade_out) * SR))
        sig[-k:] *= np.linspace(1.0, 0.0, k, dtype=np.float32)
    return (sig * float(gain)).astype(np.float32)


def apply_master_fade(sig, dur, fade_at=None, until=None):
    """全片主音量淡出：从 fade_at（秒）线性降到 until（秒）为零；fade_at 为 None 时原样返回。"""
    if fade_at is None:
        return sig
    t = np.arange(len(sig), dtype=np.float32) / SR
    end = float(until) if until is not None else float(dur)
    span = max(1e-6, end - float(fade_at))
    k = np.clip((t - float(fade_at)) / span, 0.0, 1.0)
    return (sig * (1.0 - k)).astype(np.float32)


# ---------- 音效事件表：由引擎编译产出（film/engine/make.mjs → film/out/compiled/sfx_events.json） ----------
# 事件类型：key（键盘，真实样本轮换）/ mouse（真实鼠标样本：按下+回弹）/ qq_msg / qq_online /
#           ai_tick（旧版 GPT 流式轻响，兼容旧表）/ glitch（故障转场：dur / whiteAt / blackAt / switchAt）/
#           boot（类 XP 开机：dur）/ heartbeat（心跳：dur / beats / interval / fadeFrom）/
#           ambient（合成环境声：dur / flavor / fadeIn / fadeOut）/
#           bgm / voice / clip（外部音频：src 相对 film/ 的路径，fadeIn / fadeOut / loop / dur）
SFX_JSON = os.path.join(FILM, 'out', 'compiled', 'sfx_events.json')


def load_events(path=None):
    p = path or SFX_JSON
    if not os.path.exists(p):
        raise SystemExit('缺少 ' + p + '，请先运行：node film/engine/make.mjs')
    with open(p, encoding='utf-8') as f:
        data = json.load(f)
    return data.get('meta', {}), data.get('events', [])


def _cli_arg(name):
    argv = sys.argv[1:]
    if '--' + name in argv:
        i = argv.index('--' + name)
        return argv[i + 1] if i + 1 < len(argv) else None
    return None


def main(events_path=None, out_path=None):
    global mix
    events_path = events_path or _cli_arg('events') or SFX_JSON
    out_path = out_path or _cli_arg('out') or OUT
    meta, events = load_events(events_path)
    dur = float(meta.get('duration') or 60.0)
    if dur <= 0:
        raise SystemExit('sfx meta.duration 必须为正数')
    mix = np.zeros(int(SR * dur) + SR, dtype=np.float32)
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
        elif k == 'ambient':
            add(make_ambient(ev.get('dur', dur - tk), ev.get('flavor', 'wind'), ev.get('fadeIn', 0.5), ev.get('fadeOut', 0.5)), tk, g)
        elif k in ('bgm', 'voice', 'clip'):
            src = ev['src']
            full = src if os.path.isabs(src) else os.path.join(FILM, src)
            sig = shape_clip(load_clip(full), gain=1.0, fade_in=ev.get('fadeIn', 0.0), fade_out=ev.get('fadeOut', 0.0),
                             loop=bool(ev.get('loop')), dur=ev.get('dur', max(0.0, dur - tk)))
            add(sig, tk, g)
        else:
            raise SystemExit('未知音效事件 kind: ' + k)
    print('user key samples:', len(KEY_BANK), ' mouse samples:', len(MOUSE_BANK))
    print('sfx events:', len(events))

    # ---------- 归一化 + 写 WAV ----------
    peak = float(np.max(np.abs(mix)))
    print('raw peak', peak)
    if peak > 0.9:
        mix *= 0.90 / peak
    mix = mix[:int(SR * dur)]
    mix = apply_master_fade(mix, dur, meta.get('fadeOut'), meta.get('fadeUntil'))
    stereo = np.stack([mix, mix], axis=1)
    pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with wave.open(out_path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('wrote', out_path, 'dur', dur, 'events', len(events))
    for e in events[:6]:
        print(e)


if __name__ == '__main__':
    main()
