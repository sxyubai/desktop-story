"""Screen drawing primitives for the 1920 x 1080 offline edit."""

import functools
import io
import random
import subprocess
import sys
from pathlib import Path

import audio
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile

root = Path(__file__).resolve().parents[1]
src = root / "site"
out = root / "out/ping/series"
out.mkdir(exist_ok=True, parents=True)
public = root.parent / "样片/报平安"
ff = str(root / "tools/bin/ffmpeg.exe")
sys.path.insert(0, str(out / "lib"))
cache = functools.lru_cache
white = "#f4f5f7"
ink = "#202733"
blue = "#2158a8"
aqua = "#81d5ff"
muted = "#a3adbd"
paper = "#fcf9ef"


@cache(None)
def font(n, b=False, f=""):
    return ImageFont.truetype(
        "C:/Windows/Fonts/" + (f or ("msyhbd.ttc" if b else "msyh.ttc")), n
    )


@cache(64)
def asset(name, w, h):
    return (
        Image.open(src / name).convert("RGBA").resize((w, h), Image.Resampling.LANCZOS)
    )


def begin(base):
    global im, d
    im = base.copy()
    d = ImageDraw.Draw(im)


def snap():
    return im.copy()


def box(x, y, w, h, c, r=0, b=None):
    d.rounded_rectangle((x, y, x + w - 1, y + h - 1), r, c, b)


def txt(x, y, v, n=24, c=white, b=False, f=""):
    d.text((x, y), str(v), c, font(n, b, f), anchor="lt", spacing=8)


def pic(name, x, y, w, h):
    a = asset(name, w, h)
    im.paste(a, (int(x), int(y)), a)


def pointer(x, y, col=white):
    d.polygon(
        [
            (x + i, y + j)
            for i, j in [
                (0, 0),
                (0, 30),
                (8, 22),
                (14, 34),
                (20, 31),
                (14, 19),
                (25, 19),
            ]
        ],
        col,
        "#121212",
        2,
    )


def window(x, y, w, h, title, bg="#202125"):
    box(x + 6, y + 12, w, h, "#0e1321", 16)
    box(x, y, w, h, bg, 14, "#515660")
    box(x + 1, y + 1, w - 2, 49, "#303239", 14)
    box(x + 1, y + 32, w - 2, 18, "#303239")
    txt(x + 22, y + 13, title, 20)
    txt(x + w - 154, y + 14, "—      □      ×", 21)


def old(x, y, w, h, title):
    box(x, y, w, h, "#1048c1", 9)
    box(x + 2, y + 2, w - 4, 34, "#1466ec", 8)
    box(x + 5, y + 36, w - 10, h - 41, "#fffefb")
    txt(x + 14, y + 8, title, 20, "white", True)
    for i, v in enumerate(["−", "□", "×"]):
        a = x + w - 94 + i * 29
        box(a, y + 5, 26, 26, "#e54c2c" if i == 2 else "#216dea", 4, "white")
        txt(a + 5, y + 8, v, 18)


def desktop(clock="20:36", date="2026/8/16"):
    begin(desk_base())
    txt(1832, 1029, clock, 17)
    txt(1810, 1053, date, 17)


@cache(1)
def desk_base():
    begin(asset("assets/w11_wallpaper_dark.jpg", 1920, 1080).convert("RGB"))
    for i, (a, v) in enumerate(
        zip(
            ["pc", "recycle", "folder", "edge", "gpt"],
            ["此电脑", "回收站", "旧硬盘", "Edge", "ChatGPT"],
        )
    ):
        pic("assets/w11/w11_" + a + ".png", 32, 34 + i * 120, 47, 47)
        txt(58 - font(17).getlength(v) / 2, 87 + i * 120, v, 17)
    box(0, 1022, 1920, 58, "#111d32")
    for i in range(4):
        box(734 + 16 * (i % 2), 1037 + 16 * (i // 2), 14, 14, "#42bfff")
    box(788, 1033, 240, 36, "#27354b", 18)
    txt(810, 1042, "搜索", 17)
    for i, a in enumerate(["folder", "edge", "gpt"]):
        pic("assets/w11/w11_" + a + ".png", 1054 + i * 58, 1035, 32, 32)
    txt(1665, 1041, "∧     中     音    电", 18)
    return snap()


def xp(clock):
    window(100, 48, 1072, 903, "远程协助    /    学生 小满      ·      2008-08-16")
    txt(
        124,
        115,
        "   ●   已连接        试音        看图        批注                       [√]  保存本次协助记录",
        20,
        aqua,
    )
    pic("assets/xp_bliss.png", 124, 157, 1024, 768)
    box(124, 880, 1024, 45, "#1364db")
    box(124, 880, 112, 45, "#389336", 10)
    txt(153, 889, "开始", 24, "white", True)
    for i, v in enumerate(["电脑兴趣班", "无标题 - 记事本", "腾讯 QQ"]):
        box(252 + 192 * i, 885, 186, 34, "#277aeb", 4, "#65a2ff")
        txt(269 + 192 * i, 891, v, 19)
    txt(995, 892, "中    " + clock, 19)


def log(x, y):
    window(x, y, 615, 290, "爸爸的电脑兴趣班    /    最后一局")
    txt(x + 28, y + 76, "2008 年 8 月 16 日     ·     小满", 23, muted)
    txt(x + 28, y + 125, "20:34      第五张    小狗", 25)
    txt(x + 28, y + 171, "20:35      语音结束", 25)
    txt(x + 28, y + 217, "20:35      老师已下课，继续离线练习", 25, "#ffce82")


def news(long=False, alert=True):
    desktop("20:38")
    window(
        126,
        50,
        1032,
        906,
        "南湾晚报   |   电子报                         返回    刷新       本地收藏    /    2008",
    )
    box(127, 100, 1030, 849, paper)
    txt(192, 148, "南 湾 晚 报", 52, "#902a20", True, "simhei.ttf")
    txt(746, 174, "2008 年 8 月 17 日    星期日", 22, ink)
    box(190, 222, 900, 3, "#922f27")
    txt(190, 266, "照相馆深夜出事，店主身亡", 43, ink, True)
    txt(192, 352, "本报讯    昨晚，南湾小学附近的老许照相馆发生命案。", 27, ink)
    txt(192, 422, "隔壁老板说，听见店里摔东西才报了警。", 30, ink, True)
    txt(192, 482, "“等我赶过去，卷帘门已经拉到底了。”", 30, ink)
    box(190, 577, 890, 1, "#aa9988")
    txt(192, 620, "庭审追踪   /   原合伙人周恪涉嫌故意伤害", 31, "#722720", True)
    txt(192, 694, "周恪怀疑许某隐匿底片，持刀阻止许某离开。", 27, ink)
    txt(192, 756, "拉扯中刺伤许某，致其死亡。", 27, ink)
    txt(192, 859, "涉事店址     南湾小学正门东侧 · 老许照相馆", 25, ink)
    log(1210, 78)
    window(1210, 406, 615, 205, "旧硬盘   /   老许照相馆   /   联系方式.txt")
    txt(1244, 488, "老许照相馆      562 0136", 29)
    txt(1244, 548, "南湾小学正门东侧", 26, muted)
    if alert:
        box(1405, 787, 487, 210, "#222631", 15, "#5b6171")
        pic("ping/yao.png", 1426, 810, 48, 48)
        txt(1491, 822, "遥哥·修图     ·     QQ", 21, white, True)
        txt(1844, 817, "×", 25, muted)
        txt(1436, 878, "记着啊，今晚谁来搬都别给，", 25)
        txt(1436, 924, "我明早自己来" + ("。丫头先不带了。" if long else ""), 25)


def note(content, x, y, w, h, title="无标题 - 记事本"):
    old(x, y, w, h, title)
    box(x + 5, y + 36, w - 10, 36, "#eeebdf")
    txt(
        x + 13,
        y + 43,
        "文件(F)     编辑(E)     格式(O)     查看(V)     帮助(H)",
        18,
        ink,
    )
    for i, line in enumerate(content):
        txt(x + 22, y + 89 + i * 44, line, 26, ink, False, "simsun.ttc")


def ime(x, y, py, han):
    x = min(x, 1480)
    box(x, y, 320, 36, "#fff", 0, "#555")
    txt(x + 8, y + 5, py, 23, ink)
    box(x + 12 + int(font(23).getlength(py)), y + 5, 2, 25, "#c72721")
    box(x, y + 36, 345, 40, "#e4e2df", 0, "#555")
    txt(x + 9, y + 44, "1." + han, 21, blue)
    alts = {
        "妈": "吗 马",
        "你": "呢 尼",
        "谁": "水 睡",
        "看": "砍 刊",
        "这": "着 折",
        "在": "再 载",
        "报": "包 宝",
        "我": "握 窝",
        "来": "赖 莱",
        "了": "乐 勒",
        "孩": "还 海",
        "子": "字 自",
        "外": "歪 崴",
        "面": "棉 免",
        "怎": "谮 曾",
        "么": "吗 麽",
        "知": "只 之",
        "道": "到 岛",
    }.get(han, "。 ，").split()
    txt(x + 88, y + 44, f"2.{alts[0]}    3.{alts[1]}    −    +", 20, ink)


def draft(msg="", send=False, label="本机草稿    ·    未发送"):
    window(1210, 699, 615, 254, label)
    for i in range(0, len(msg), 20):
        txt(1236, 775 + i // 20 * 40, msg[i : i + 20], 26)
    box(1632, 885, 163, 45, "#52ade0" if send else "#194d87", 8)
    txt(1653, 895, "送到对面   ", 21)


def ease(q):
    q = max(0, min(q, 1))
    return q * q * (6 - 8 * q + 3 * q * q)


def move(t, path):
    a = path[0]
    for b in path[1:]:
        if b[0] > t:
            f = ease((t - a[0]) / (b[0] - a[0]))
            return tuple(round(u + (v - u) * f) for u, v in zip(a[1:], b[1:]))
        a = b
    return a[1:]


def sound(length, events, clips=()):
    R = 48000
    audio.mix = np.zeros(R * length, dtype="f")
    g = random.Random(19)
    for t, k in events:
        if k == "click":
            audio.add_mouse_sample(t, 0.145, g)
        elif k == "qq":
            audio.add(audio.make_qq(), t, 0.07)
        elif k == "bell":
            for j, f in enumerate([1250, 1660]):
                audio.add(audio.tone(f, 0.7, 0.16), t + j * 0.12, 0.06)
        elif k == "scan":
            audio.add(audio.tone(1150, 0.1, 0.05), t, 0.084)
        else:
            audio.add_key_sample(t, 0.078, "long" if k == "enter" else "letter", g)
    for t, wav, gain in clips:
        audio.add(wav, t, gain)
    a = audio.mix
    for i in range(length):
        a[i * R : (i + 1) * R] += np.random.default_rng(i).normal(0, 0.0019, R)
    return a


def export(name, length, draw, track, fps=12):
    """Keep static desktop frames exact between timeline events."""
    wav = out / (name + ".wav")
    wavfile.write(wav, 48000, (np.clip(track, -0.98, 0.98) * 32767).astype("int16"))
    path = out / (name + ".mp4")
    args = [
        ff,
        "-loglevel",
        "error",
        "-y",
        "-threads",
        "2",
        "-f",
        "image2pipe",
        "-framerate",
        str(fps),
        "-vcodec",
        "mjpeg",
        "-i",
        "-",
        "-i",
        str(wav),
        "-vf",
        "format=yuv420p,fps=30",
        "-c:v",
        "libx264",
        "-threads",
        "6",
        "-preset",
        "veryfast",
        "-crf",
        "16",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        str(path),
    ]
    p = subprocess.Popen(args, stdin=subprocess.PIPE)
    try:
        for i in range(length * fps):
            if i % (fps * 60) == 0:
                print(name, i // fps, flush=True)
            if draw(i / fps) is not False:
                buf = io.BytesIO()
                im.save(buf, "JPEG", quality=95, subsampling=0)
                data = buf.getvalue()
            p.stdin.write(data)
    finally:
        p.stdin.close()
        if p.wait():
            raise RuntimeError("encode failed")
    print(path, flush=True)
