"""109 seconds from the call click to the first screen transfer."""

import sys
from datetime import datetime, timedelta, timezone
from functools import lru_cache

import numpy as np
from PIL import Image
from ping_screen import (
    aqua,
    begin,
    blue,
    box,
    desktop,
    draft,
    export,
    ime,
    ink,
    log,
    move,
    muted,
    news,
    note,
    old,
    pic,
    pointer,
    public,
    snap,
    sound,
    txt,
    white,
    window,
    xp,
)
from pypinyin import lazy_pinyin

dialog = [
    (17, 23, "我", "快把电脑给妈妈。周叔叔在店里，爸爸有危险。"),
    (24.6, 27.2, "小满", "你谁"),
    (28.3, 36.6, "我", "黄豆在妈妈的雨鞋里。你把它从大黄肚子里掏出来，怕它冷。"),
    (39, 43, "小满", "你怎么知道"),
    (43.3, 50.3, "我", "我是长大以后的你。喊妈妈，快。偷玩的事算我的。"),
    (52, 55.6, "小满", "妈妈看这"),
    (66.8, 72, "妈妈", "我来了。孩子在外面。"),
    (
        71.1,
        80.7,
        "我",
        "南湾老许照相馆，周恪在里面，可能有刀。现在就报警。别让隔壁进去。",
    ),
    (83, 85, "妈妈", "在报"),
    (94, 103.5, "QQ", "遥哥，你十四岁那年在外头叫什么？我在对我爸的旧东西，急用。"),
]
path = [
    (0, 963, 693),
    (1, 963, 693),
    (2, 1482, 355),
    (6, 1482, 355),
    (6.7, 1624, 510),
    (13, 1624, 510),
    (14.1, 533, 428),
    (15, 533, 428),
    (15.6, 685, 400),
    (16, 685, 400),
    (17.4, 1704, 907),
]
for a, b, k, v in dialog:
    if k == "我":
        path.extend(
            [(b - 0.8, 1704, 907), (b - 0.22, 1719, 909), (b + 0.45, 1719, 909)]
        )
path += [
    (87, 1719, 909),
    (88, 1505, 515),
    (91, 1505, 515),
    (92, 1204, 1051),
    (94, 1204, 1051),
    (95, 1452, 892),
    (103.8, 1452, 892),
    (105, 1662, 151),
    (105.4, 1662, 151),
    (106.6, 981, 697),
]
child = [
    (0, 897, 524),
    (15.9, 897, 524),
    (16.55, 616, 383),
    (16.77, 616, 383),
    (17.4, 466, 411),
    (24, 466, 411),
    (25, 535, 644),
    (50, 535, 644),
    (51, 387, 445),
    (55.7, 387, 445),
    (56.4, 490, 547),
    (67, 490, 547),
    (68, 329, 655),
    (85, 329, 655),
    (86.2, 810, 529),
    (88.1, 810, 529),
    (89, 832, 367),
]


def state(t):
    lines = []
    local = ""
    cand = None
    modern = ""
    for a, b, k, v in dialog:
        if t < a:
            continue
        f = min(1, (t - a) / (b - a))
        i = int(f * len(v))
        if k == "QQ":
            modern = v[:i]
            continue
        if t < b and k == "我":
            local = v[:i]
            continue
        if t < b:
            py = lazy_pinyin(v[i])[0]
            cand = (py[: int((f * len(v) - i) * len(py)) + 1], v[i])
        val = k + "：" + v[:i]
        lines.extend(val[j : j + 27] for j in range(0, len(val), 27))
    return lines, local, cand, modern


@lru_cache(4)
def base(clock):
    desktop(clock)
    xp(clock)
    old(217, 194, 866, 653, "小狗读心术    —    爸爸的电脑兴趣班")
    box(222, 230, 856, 93, "#e5f0ff")
    txt(246, 246, "20:34     第五张   小狗       ●  ●  ●  ○  ●  ·  ·", 22, ink)
    txt(246, 285, "20:35     语音结束", 23, ink)
    txt(753, 284, "●  老师在线", 22, "#157035", True)
    txt(254, 356, "20:31    爸爸      明天去度假村接你，吃儿童套餐。", 24, blue)
    txt(254, 405, "             小满      那我要自己挑玩具", 24, ink)
    txt(254, 467, "             小满      我有个数你肯定猜不到", 24, ink)
    txt(254, 515, "             爸爸      几？", 24, blue)
    txt(254, 564, "             小满      是钥匙上的  不能告诉你", 24, ink)
    txt(
        254,
        613,
        "             爸爸      那今天来找老师的错。先做，我给你唱歌。",
        24,
        blue,
    )
    txt(254, 665, "             小满      上回你说不偷看  还是猜出来了", 24, ink)
    txt(
        254,
        714,
        "             爸爸      你自己想别的也行。爸爸只看最后翻出来的牌。",
        24,
        blue,
    )
    txt(251, 793, "录音助手     √   父女通话已保存     00:07", 20, "#58759b")
    return snap()


last = None


def frame(t):
    global last
    key = (
        state(t),
        move(t, path),
        move(t, child),
        sum(
            t >= v
            for v in [
                0.42,
                2.26,
                6.95,
                13.9,
                23,
                36.6,
                49,
                50.3,
                51.5,
                52,
                56.65,
                58.3,
                60,
                67,
                80.7,
                85.6,
                89.3,
                92.3,
                103.5,
                105.24,
                106.7,
                107.05,
                108.3,
            ]
        ),
        any(k == "我" and b - 0.25 <= t < b for a, b, k, v in dialog),
    )
    if last == key:
        return False
    last = key
    if t >= 106.7:
        news(False, t >= 107.05)
        if t >= 108.3:
            box(114, 38, 1732, 940, None, 1, "#3188eb")
        pointer(982, 697)
        return
    clock = (
        datetime(2008, 8, 16, 20, 36, 11, tzinfo=timezone(timedelta(hours=8)))
        + timedelta(seconds=t)
    ).strftime("%H:%M")
    if t < 0.42:
        desktop(clock)
        log(1210, 78)
        window(574, 450, 568, 300, "爸爸的电脑兴趣班   ·   课堂邀请")
        txt(635, 536, "学生  小满  举手了", 36)
        txt(640, 606, "17.04.62.08.16", 22, muted)
        box(891, 669, 126, 54, blue, 8)
        txt(926, 680, "接听", 27)
        pointer(963, 693)
        return
    begin(base(clock))
    lines, local, cand, modern = state(t)
    if t < 13.9:
        window(1210, 82, 615, 500, "协助记录  /  本机")
        txt(1245, 171, "临时回放已开启", 33, white, True)
        txt(1245, 238, "结束连接后自动释放", 23, muted)
        txt(1245, 323, "诊断记录    ∨", 25, aqua)
        if t > 2.26:
            txt(1245, 380, "试音回单   /   看图小样   /   批注局部", 24)
            txt(1245, 428, "单独保存到这台笔记本", 21, muted)
        box(1482, 486, 288, 58, "#154d74", 9)
        txt(1503, 503, "已共享给 ChatGPT" if t >= 6.95 else "共享窗口给 ChatGPT", 23)
    else:
        if t >= 58.3:
            log(1210, 180)
        else:
            window(1210, 180, 615, 224, "ChatGPT   ·   窗口共享")
            txt(1245, 278, "●   正在查看   /   学生 小满", 27, aqua)
        x, y = move(
            t,
            [
                (0, 258, 391),
                (15, 258, 391),
                (15.6, 410, 363),
                (16.77, 410, 363),
                (17.4, 260, 391),
            ],
        )
        if 51.5 <= t < 67:
            note([], 260, 391, 790, 385)
            txt(
                297,
                506,
                "".join(lines[-1:]).split("：")[-1] if t >= 52 else "",
                46,
                ink,
                True,
            )
            if t >= 56.65:
                box(492, 546, 11, 11, "#b12b23", 5)
                window(1210, 491, 615, 153, "批注局部    ·    01")
                box(1250, 555, 360, 73, "white")
                txt(1272, 567, "妈妈看这", 46, ink, True)
                box(1467, 606, 11, 11, "#b12b23", 5)
            if t >= 60:
                box(727, 311, 312, 42, "#fffbd7", 1, "#6e6e64")
                txt(741, 320, "老师在线　语音未连接", 22, ink)
        else:
            note(lines[-7:], x, y, 790, 449)
        if cand:
            pos = len(lines[-1])
            ime(
                509 if 52 <= t < 56 else x + 24 + 26 * pos,
                567 if 52 <= t < 56 else min(784, y + 75 + 44 * min(7, len(lines))),
                *cand,
            )
        if 85.6 < t:
            old(542, 310, 537, 199, "拨号便笺    /    110")
            txt(563, 372, "南湾小学正门东侧   老许照相馆", 24, ink)
            if t >= 89.3:
                txt(563, 432, "可能有刀", 28, "#a32e1b", True)
    draft(local, any(k == "我" and b - 0.25 <= t < b for a, b, k, v in dialog))
    pointer(*move(t, child), "#ffda59")
    if 92.3 <= t < 105.24:
        window(1136, 125, 670, 838, "QQ     /     遥哥·修图")
        pic("ping/yao.png", 1164, 221, 56, 56)
        box(1237, 215, 412, 105, "#35373e", 10)
        txt(1255, 233, "行。丫头那张画够大。", 24)
        txt(1255, 274, "她说要给你留两个格子。", 24)
        box(1249, 361, 518, 65, "#43444b", 10)
        txt(1265, 380, "给我一个就行，另一个给帮她改作文的。", 24)
        box(1144, 703, 650, 1, "#43454f")
        box(1638, 886, 129, 49, blue, 6)
        txt(1674, 898, "发送", 22)
        sent = t >= 103.5
        if sent:
            box(1229, 508, 536, 133, "#43444b", 10)
        for i in range(0, len(modern), 19):
            txt(
                1252 if sent else 1171,
                (528 if sent else 760) + i // 19 * 42,
                modern[i : i + 19],
                25,
            )
    pointer(*move(t, path))


def proofs():
    folder = public / "XP对照"
    folder.mkdir(exist_ok=True)
    lengths = []
    for long in [False, True]:
        news(long)
        v = "模拟长通知" if long else "实拍短通知"
        frame0 = snap()
        frame0.save(folder / (v + "_1920.png"))
        small = frame0.resize((1024, 576), Image.Resampling.LANCZOS)
        small.save(folder / (v + "_1024.jpg"), quality=80)
        line = np.asarray(Image.open(folder / (v + "_1024.jpg")).convert("L"))[
            491:510, 760:980
        ]
        col = np.where((line > 128).any(axis=0))[0]
        lengths.append(int(col[-1] - col[0] + 1))
    assert lengths[1] - lengths[0] > 50
    assert not any("可能有刀" in v for v in state(79)[0])
    assert "可能有刀" in state(79)[1] and "可能有刀" in "".join(state(81)[0])
    assert not state(82)[1] and "在报" in "".join(state(85.2)[0])
    assert state(105)[3] not in "".join(state(105)[0])
    frame(58.8)
    snap().crop((285, 495, 533, 568)).save(folder / "批注01.png")
    print("last line widths", lengths)
    sheet = Image.new("RGB", (1280, 1440))
    for j, t in enumerate([9, 30, 54, 62, 75, 90, 101, 108]):
        frame(t)
        sheet.paste(snap().resize((640, 360)), (j % 2 * 640, j // 2 * 360))
    sheet.save(folder / "接入八帧.jpg", quality=94)


if __name__ == "__main__":
    proofs()
    if "--check" not in sys.argv:
        events = [
            (t, "click")
            for t in [
                0.18,
                2.26,
                6.95,
                15,
                16.77,
                51.35,
                56.65,
                58.17,
                85.6,
                89.3,
                92.3,
                105.24,
                108.92,
            ]
        ] + [(107.05, "qq")]
        for a, b, k, v in dialog:
            events.extend((a + (b - a) * i / len(v), "key") for i in range(len(v)))
            events.append((b, "click" if k == "我" else "enter"))
        export("xp", 109, frame, sound(109, events), 15)
