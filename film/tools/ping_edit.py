"""Offline timing edit for 报平安. Each cue keeps its own application and text."""

import math
import re
import sys
from datetime import datetime, timedelta, timezone

import ping_screen as ui
from PIL import Image
from ping_screen import (
    aqua,
    asset,
    blue,
    box,
    desktop,
    draft,
    export,
    font,
    ime,
    ink,
    log,
    move,
    muted,
    news,
    note,
    old,
    out,
    paper,
    pic,
    pointer,
    public,
    root,
    snap,
    sound,
    txt,
    white,
    window,
    xp,
)
from scipy.io import wavfile

base = root.parent / "作品/陨星之茫/报平安"
script = next((base / "剧本").glob("*十二稿.md")).read_text("utf8")
lines = re.findall("^(我|妈妈|妈|爸爸|小满|遥哥|GPT)　(.+)$", script, re.MULTILINE)
assert len(lines) == 148 and lines[55][1].find("小眉剪") >= 0


def rows(s, n):
    return [s[i : i + n] for i in range(0, len(s), n)]


def doc(title, content, style="light", x=120, y=85, w=865, h=850):
    window(x, y, w, h, title)
    bg, fg, accent = (
        (paper, ink, "#8d3728") if style == "light" else ("#202125", white, aqua)
    )
    box(x + 2, y + 50, w - 4, h - 56, bg)
    ty = y + 100
    for a in content:
        emph = a.startswith("*")
        size = 32 if emph else 26
        for v in (
            [a.lstrip("*")]
            if font(size, emph).getlength(a.lstrip("*")) < w - 85
            else rows(a.lstrip("*"), (w - 97) // size)
        ):
            assert ty + size < y + h, (title, a, ty)
            txt(x + 46, ty, v, size, accent if emph else fg, emph)
            ty += size + 17
        ty += 21


def poster():
    doc(
        "门上启事.jpg  ·  放大 180%",
        [
            "*寻   人   启   事",
            "*周遥     男     八岁",
            "2002 年 5 月 28 日",
            "南湾小学附近失踪",
            "笑起来时，门牙缺了一颗。",
            "",
            "*联系人    周恪（父亲）",
            "电话    562 0136",
        ],
    )
    ui.im.paste(
        asset("ping/portrait.png", 1000, 1000).crop((145, 325, 479, 716)), (594, 282)
    )


def modern(app, items, typing="", x=1040):
    window(x, 58, 802, 904, app)
    if app.startswith("QQ"):
        if "遥哥" in app:
            pic("ping/yao.png", x + 24, 134, 59, 59)
        else:
            box(x + 24, 134, 58, 58, "#ad8363", 28)
        txt(x + 102, 150, app.split("/")[-1], 26, white, True)
    else:
        txt(x + 29, 146, "ChatGPT   /   本机文件", 27, white, True)
    box(x + 17, 212, 766, 1, "#393c42")
    y = 732
    for who, v in reversed(items):
        mine = who == "我"
        rr = rows(v, 22)
        height = 31 + len(rr) * 39
        y -= height
        if y < 230:
            break
        width = 46 + max(len(a) for a in rr) * 27
        xx = x + (770 - width if mine else 32)
        box(xx, y, width, height, "#41444b" if mine else "#303237", 12)
        for j, r in enumerate(rr):
            txt(xx + 20, y + 17 + j * 39, r, 27)
        y -= 19
    box(x + 1, 764, 800, 1, "#494b51")
    for i, r in enumerate(rows(typing, 27)):
        txt(x + 23, 785 + i * 35, r, 26)
    box(x + 636, 893, 134, 46, "#176fd1", 7)
    txt(x + 670, 904, "发送", 23)


def remote(app, items, typing="", clock="20:39"):
    xp(clock)
    if app == "爸爸":
        old(188, 194, 897, 641, "爸爸   -   聊天中")
        box(193, 231, 887, 61, "#eeeadd")
        txt(
            217,
            250,
            "发送文件     语音聊天     视频     远程协助     聊天记录",
            21,
            ink,
        )
        box(193, 615, 887, 47, "#eeeadd")
        txt(
            213,
            628,
            "A     表情     图片     截屏                                    消息记录",
            19,
            ink,
        )
        box(193, 779, 887, 51, "#eeeadd")
        for i, v in enumerate(["关闭(C)", "发送(S)"]):
            box(801 + 131 * i, 786, 122, 36, "#f6f4ef", 4, "#416299")
            txt(828 + 131 * i, 794, v, 18, ink)
        y = 607
        for who, v in reversed(items):
            rr = rows(v, 29)
            y -= len(rr) * 35 + 42
            if y < 296:
                break
            txt(
                222,
                y,
                ("小满" if who in ["我", "妈妈"] else "爸爸") + "    ",
                21,
                "#19783c" if who in ["我", "妈妈"] else blue,
            )
            for i, r in enumerate(rr):
                txt(256, y + 32 + i * 35, r, 26, ink, False, "simsun.ttc")
    else:
        arr = []
        for k, v in items:
            arr.extend(rows(k + "：" + v, 29))
        note(arr[-11:], 197, 213, 876, 615)
    draft(typing)


def stamp(seconds):
    return (
        datetime(2008, 8, 16, tzinfo=timezone(timedelta(hours=8)))
        + timedelta(seconds=seconds)
    ).strftime("%H:%M:%S")


def seconds(clock):
    h, m, s = map(int, clock.split(":"))
    return h * 3600 + m * 60 + s


def at(clock, extra):
    return stamp(seconds(clock) + int(extra))


def scene(kind, t, clock):
    if kind == "search":
        window(197, 102, 1514, 767, "Microsoft Edge      /      新建标签页")
        txt(635, 315, "搜索", 45, white, True)
        box(529, 444, 857, 95, "#373940", 40)
        txt(573, 472, "南湾 老许照相馆 2008"[: int(t * 3)] + "|", 34)
    if kind == "report":
        doc(
            "庭审报道    /    南湾晚报 · 电子版",
            [
                "*照相馆伤人案开庭",
                "原合伙人周恪，怀疑许某隐匿底片。",
                "*持刀阻止许某离开，拉扯中刺伤许某，致其死亡。",
                "案发当日下午，许某已将底片交给警方。",
                "“他跟我说，操场那卷根本没拍出来。我跟他挨家挨户找了六年。现在你跟我说，那卷一直在他柜子后面？”",
            ],
        )
    if kind == "poster":
        poster()
    if kind == "receipt":
        scene("report", 0, clock)
        doc(
            "扫描预览   /   收条_0417.tif",
            [
                "*收　条     No. 000417",
                "今收到老许照相馆移交底片及相纸",
                "第二卷     操场     附相纸三十张",
                "*移交日期    2008 年 8 月 16 日",
                "南湾小学毕业照    2002.05.28",
            ],
            "light",
            1035,
            220,
            785,
            586,
        )
    if kind == "news":
        news(False, False)
    if kind == "disk":
        doc(
            "旧硬盘  /  爸爸  /  电脑兴趣班",
            [
                "*2008 年 8 月 16 日",
                "20:35    爸爸唱歌_2008.wav    00:07",
                "20:42    小满，今天轮到你当老师",
                "*小狗读心术.exe",
                "载入上次的练习？",
                "是（Y）          取消",
            ],
            "dark",
        )
    if kind == "demo":
        doc(
            "小狗读心术   /   帮助",
            [
                "*想一个 1 到 63 的数",
                "在卡片上找到了，就点小狗。",
                "没有找到，点小猫。",
                "*猫    猫    狗    狗    猫    猫    猫",
                "我猜你想的是 12！",
                "*给老师留句话",
                "爸爸笨蛋",
                "[ 举手 ]",
            ],
        )
        doc(
            "上课前没声音怎么办",
            [
                "*外接 USB 话筒",
                "我的话筒      ■■■■■",
                "对方传入      ■■■",
                "试听对方收到的声音",
                "*协助记录",
                "试音回单    对方实际听到的声音",
                "看图小样    第一屏的小图",
                "批注局部    笔尖附近",
            ],
            "dark",
            1040,
            88,
            790,
            840,
        )
    if kind == "history":
        doc(
            "爸爸的电脑兴趣班    /    最后一局",
            [
                "*2008 年 8 月 16 日",
                "20:34   小狗  小狗  小狗  小猫  小狗",
                "*20:35      语音结束",
                "*20:35      老师已下课，继续离线练习",
                "20:42      第六张    小狗",
                "20:42      第七张    小猫",
                "*有一张找错啦",
                "[ 查看错题 ]",
            ],
            "dark",
        )
    if kind == "invite":
        scene("history", 0, clock)
        window(1183, 686, 640, 236, "南湾街坊群   ·   刚刚")
        txt(1213, 790, "有人拍到那颗紫色流星了吗？", 29)
        if t >= 3:
            window(574, 450, 568, 300, "爸爸的电脑兴趣班   ·   课堂邀请")
            txt(635, 536, "学生  小满  举手了", 36)
            txt(640, 606, "17.04.62.08.16", 22, muted)
            box(891, 669, 126, 54, blue, 8)
            txt(926, 680, "接听", 27)
    if kind == "send":
        xp(clock[:5])
        old(134, 210, 1008, 629, "图片和传真查看器   /   桌面.png")
        shot = Image.open(public / "XP对照/实拍短通知_1024.jpg")
        if t < 5:
            im0 = shot.resize((996, 560))
        else:
            im0 = shot.crop((57, 177, 580, 471)).resize((996, 560))
        ui.im.paste(im0, (140, 251))
        doc(
            "课堂传输     ·    已完成",
            [
                "*20:38:00    桌面.png",
                "20:38:02    爸爸唱歌_2008.wav",
                "*看图小样已收",
                "首屏    1024 × 576",
                "批注局部     1 张",
            ],
            "dark",
            1210,
            155,
            610,
            602,
        )
    if kind == "police":
        doc(
            "短信    /    隔壁老板",
            [
                "*周的车在。卷帘门快到底了。",
                "别进去，已经报警了。",
                "小姨带孩子去隔壁了。",
            ],
            "dark",
            1210,
            144,
            611,
            448,
        )
    if kind == "slip":
        doc(
            "扫描预览   /   收条",
            [
                "*No. 000417",
                "移交日期  2008 年 8 月 16 日",
                "第二卷    操场    附相纸三十张",
            ],
            "light",
            1210,
            145,
            610,
            430,
        )
    if kind == "month" or (kind == "typingName" and t > 2.5):
        window(1210, 162, 615, 330, "QQ   /   遥哥·修图")
        pic("ping/yao.png", 1238, 256, 68, 68)
        txt(1334, 265, "十四岁换了两回学校。", 27)
        txt(1334, 317, "几月份？", 27)


class Cut:
    def __init__(self, name, clock):
        self.name = name
        self.clock = clock
        self.cues = []
        self.events = []
        self.time = 0
        self.history = {}
        self.clips = []

    def add(self, dur, app="", line=None, view="", clock=None, erase=False):
        if clock:
            self.clock = clock
            self.origin = self.time
        when = at(self.clock, self.time - getattr(self, "origin", 0))
        msg = lines[line] if isinstance(line, int) else line
        history = self.history.setdefault(app, [])
        who, v = msg or ("", "")
        mine = who == "我"
        n = min(dur * 0.69, len(v) * 0.26) if mine else 0
        if mine:
            for i in range(len(v)):
                self.events.append((self.time + 0.15 + n * i / len(v), "key"))
            self.events.append((self.time + 0.16 + n, "key" if erase else "enter"))
        elif v and app != "GPT":
            self.events.append(
                (
                    self.time + 0.33,
                    "qq" if app.startswith("QQ") or app == "爸爸" else "key",
                )
            )
        if not v:
            self.events.append((self.time + 0.15, "click"))
        self.cues.append(
            (self.time, dur, app, tuple(history[-8:]), who, v, n, view, when, erase)
        )
        if msg and not erase:
            history.append(msg)
        self.time += dur

    def draw(self, t):
        a, dur, app, hist, who, v, n, view, when, erase = next(
            q for q in reversed(self.cues) if t >= q[0]
        )
        u = t - a
        clock = at(when, u)
        typing = ""
        items = list(hist)
        if who == "我" and (u < n + 0.16 or erase):
            j = min(len(v), max(0, int((u - 0.15) * len(v) / n)))
            if erase and u > 0.78 * dur:
                j = max(0, int(len(v) * (dur - u) / (0.22 * dur)))
            typing = v[:j] + "|"
        elif v and u >= 0.3:
            gain = 55 if app == "GPT" else 9 if app == "记事本" else 0
            items.append(
                (who, v[: int((u - 0.3) * gain) + 1] if gain and who != "我" else v)
            )
        special = view in [
            "typingName",
            "search",
            "invite",
            "send",
            "film",
            "ep3call",
            "ep3end",
            "ep3offline",
            "ep3lost",
        ]
        key = (
            a,
            typing,
            tuple(items),
            clock[:5],
            int(u * 5) if special else None,
            round(min(u, 1.2) * 12),
        )
        if key == getattr(self, "last", None):
            return False
        self.last = key
        desktop(clock[:5])
        if app in ["爸爸", "记事本"]:
            remote(app, items, typing, clock[:5])
        scene(view, u, clock)
        evidence(view, u, clock)
        if app and app not in ["爸爸", "记事本"]:
            modern(app, items, typing)
        if app in ["爸爸", "记事本"] and view == "":
            log(1210, 125)
        if view not in ["ep3end", "ep3call", "ep3solve", "ep3offline"]:
            target = (
                (1710, 913) if who == "我" else (916, 713) if not app else (1020, 725)
            )
            if view == "invite":
                target = (963, 693)
            if view == "slip":
                target = (1502, 254)
            if view == "month":
                target = (1436, 353)
            if view == "send":
                target = (418, 411)
            if not hasattr(self, "prev"):
                self.prev = (1000, 660)
            if getattr(self, "which", None) != a:
                self.start = self.prev
                self.which = a
            self.prev = move(u, [(0, *self.start), (1.18, *target)])
            pointer(*self.prev)

    def check(self):
        sheet = Image.new("RGB", (1440, 270 * ((len(self.cues) + 2) // 3)))
        for i, (a, dur, *_) in enumerate(self.cues):
            self.draw(a + dur * 0.87)
            sheet.paste(snap().resize((480, 270)), (480 * (i % 3), 270 * (i // 3)))
        sheet.save(out / (self.name + ".jpg"), quality=94)
        print(self.name, self.time, flush=True)
        self.last = None
        if hasattr(self, "prev"):
            del self.prev
        self.which = None

    def render(self):
        self.check()
        if "--check" not in sys.argv:
            export(
                self.name,
                self.time,
                self.draw,
                sound(self.time, self.events, self.clips),
            )


def part1():
    p = Cut("before", "20:32:45")
    a = p.add
    a(6, view="search")
    a(9, view="report")
    a(6, "QQ / 妈", ("我", "你一直说我认错人，这是不是他？"), "report")
    a(8, "QQ / 妈", 7, "report")
    a(9, "QQ / 妈", view="poster")
    a(12, view="receipt")
    a(7, view="news")
    a(8, "GPT", 8, "disk")
    a(12, view="demo")
    a(14, view="history")
    a(11, view="invite", clock="20:36:00")
    assert p.time == 102
    p.events.extend([(74, "bell"), (99, "bell"), (101.1, "bell")])
    p.clips.append(
        (
            15,
            wavfile.read(out.parent / "v04/爸爸唱歌_2008.wav")[1][4 * 48000 :] / 32768,
            0.47,
        )
    )
    return p


def tail():
    p = Cut("after", "20:38:00")
    a = p.add
    a(9, view="send")
    for i in range(26, 30):
        a(6, "记事本", i, "police", "20:39:00" if i == 26 else None)
    a(5, "爸爸", ("妈妈", "周哥在吗？我这儿有个人认识遥遥"))
    for i, d in zip(range(30, 39), [3, 7, 5, 4, 6, 8, 6, 6, 5]):
        a(d, "爸爸", i)
    a(5, "爸爸", ("我", "今天"), "slip", erase=True)
    a(5, "爸爸", 39, "slip")
    a(5, "爸爸", ("我", "0417"), "slip")
    a(5, "爸爸", 40, "slip")
    a(8, "爸爸", 41)
    a(6, "爸爸", ("我", "周遥"), erase=True, view="typingName")
    a(4, "爸爸", view="month")
    return p


def evidence(view, u, clock):
    if view in ["school", "earlier"]:
        doc(
            "拨号便笺   /   110",
            [
                "*20:37    已报警",
                "老许照相馆   ·   可能有刀",
                "*20:40    爸爸  /  聊天记录",
                "我让他妈报学校了。你别等她，接着说。",
            ]
            + (
                ["*20:41    小满  /  陈浩", "妈妈刚刚核实：周嫂报了校名，缺宿舍号。"]
                if view == "earlier"
                else []
            ),
            "dark",
            1210,
            91,
            610,
            585,
        )
    if view in ["shoes", "both", "door", "ask"]:
        ui.im.paste(ui.im.crop((100, 48, 1172, 951)).resize((922, 777)), (100, 48))
        box(100, 825, 940, 127, "#101d31")
    if view in ["shoes", "both", "door"]:
        hist = [("我", "你爸给你右鞋里缝过什么？"), lines[53], lines[54]]
        modern("QQ / 遥哥·修图", hist)
        if view == "door":
            old(256, 375, 669, 180, "无标题 - 记事本")
            txt(291, 464, "妈妈：人到门外", 32, ink)
        if view == "both":
            box(1070, 793, 715, 91, "#173646", 9)
            txt(1096, 821, "两条消息已截图    ·    已传给妈妈", 26, aqua)
    if view == "ask":
        modern("QQ / 遥哥·修图", [lines[57], lines[58]])
    if view == "open":
        doc(
            "短信   /   隔壁老板",
            ["*门开了，警察进去了。", "两个人都出来了。"],
            "dark",
            1207,
            136,
            618,
            366,
        )
    if view in ["letter", "transfer"]:
        doc(
            "信封扫描件    /   正反面",
            [
                "*南湾    老许照相馆",
                "周恪    收",
                "",
                "*查无此址     退回",
                "",
                "*青河中学    暑期留校宿舍",
                "陈浩    寄",
                "*2008.08.12",
            ],
        )
        for j in range(6):
            box(169 + j * 42, 321, 35, 43, None, 0, "#aa6965")
        for r in [0, 6]:
            ui.d.ellipse(
                (665 + r, 552 + r, 863 - r, 750 - r), outline="#886e57", width=3
            )
        txt(680, 635, "2008.08.12", 28, "#77503c", True)
        if view == "transfer":
            doc(
                "发送到   /   妈妈",
                [
                    "*已发送    3 项",
                    "遥哥同意转交的聊天记录",
                    "信封正面.jpg    信封背面.jpg",
                    "*妈妈    报过去了。",
                ],
                "dark",
                1040,
                158,
                802,
                618,
            )
    if view in ["film", "strip", "bag"]:
        window(119, 82, 884, 825, "透扫   /   0417      第二卷    ·    操场")
        lower = view == "bag" or (view == "film" and u >= 10)
        y = 540 if lower else 0
        ui.im.paste(
            asset("ping/proof.png", 810, 1080).crop((0, y + 3, 810, y + 537)),
            (155, 200),
        )
        hide = view == "film" and (u < 2.2 or 4.6 <= u < 6.8)
        if hide:
            box(918, 200, 48, 534, "#202125")
        txt(
            156,
            155,
            "31    废片   /   未印"
            if lower
            else "30    相纸   /   裁切"
            if hide
            else "30    透扫   /   整格",
            23,
            aqua,
        )
        for j in range(22):
            box(160 + 37 * j, 757, 23, 18, "#d8cbaa", 3)
        txt(154, 814, "印样    30 张             胶片    31 格", 25)
    if view == "book":
        doc(
            "练习本   /    扫描 001",
            [
                "*南湾    老许照相馆   周恪",
                "南湾    老许照相馆   周恪",
                "南湾    老许照相馆   周恪",
                "",
                "*退回    2003 年 12 月",
                "查无此址    2004 年 07 月",
                "退回          2006 年 02 月",
                "退回          2008 年 08 月",
            ],
        )
    if view == "class":
        window(123, 110, 837, 736, "南湾小学    /    二〇〇二届毕业留念")
        pic("ping/class.png", 151, 197, 780, 520)
        txt(198, 754, "南湾小学    2002      老许照相馆      电话 562 0136", 25)
    if view == "photo":
        window(110, 75, 877, 917, "遥哥·修图    /    原图")
        pic("ping/portrait.png", 134, 138, 828, 828)
    if view == "wait":
        doc(
            "图片传输   /   妈妈",
            ["*周遥    32 岁", "仅家人可见", "妈妈：我能带给周嫂看吗？"],
            "dark",
            1210,
            127,
            610,
            502,
        )
    if view.startswith("ep3"):
        third(view, u, clock)


def second():
    p = Cut("ep2", "20:41:00")
    a = p.add
    q = "QQ / 遥哥·修图"
    r = "爸爸"
    m = "记事本"
    p.history[r] = [lines[41]]
    for i, d in enumerate([4, 4, 5, 4, 8, 10, 5], 42):
        a(d, q, i, "poster")
    a(4, r, ("我", "陈浩"), "school")
    a(5, r, 49, "school")
    a(5, r, 50)
    a(6, view="poster")
    a(7, r, 51)
    a(6, r, 52)
    a(4, q, ("我", "你爸让我问"), erase=True)
    a(6, q, ("我", "你爸给你右鞋里缝过什么？"))
    a(5, q, 53)
    a(7, q, 54)
    a(6, r, ("我", lines[53][1]), "shoes")
    a(6, r, 55, "shoes")
    a(5, r, view="both")
    a(7, r, 56, "door")
    a(6, q, 57)
    a(11, q, 58, "poster")
    a(9, r, ("我", lines[58][1]), "ask")
    a(5, r, 59, "ask")
    a(7, r, 60)
    a(6, r, 61)
    a(5, r, ("我", "爸"))
    a(6, r, ("我", "？"), "open", erase=True)
    a(8, q, 62, "letter")
    a(5, q, 63, "letter", erase=True)
    a(4, q, ("我", "谢谢你，遥哥。"), "letter")
    a(6, view="transfer")
    a(9, m, 64, "earlier")
    a(7, q, 65)
    a(3, q, 66)
    a(6, "GPT", 67, "strip")
    a(8, "GPT", 68, "strip")
    a(15, "GPT", view="film")
    a(5, "GPT", 69, "bag")
    a(5, "GPT", 70, "bag")
    for i, d in enumerate(
        [4, 6, 4, 12, 14, 7, 10, 19, 5, 18, 5, 8, 10, 5, 9, 6, 3], 71
    ):
        a(
            d,
            q,
            i,
            "bag"
            if i < 76
            else "book"
            if i in [76, 80, 81, 82, 83, 84, 85]
            else "class"
            if i <= 79
            else "poster",
        )
    a(4, q, ("我", "给你认他那张"), erase=True)
    a(6, q, 88)
    a(4, q, 89)
    a(11, q, 90, "photo")
    a(10, m, 91, "wait")
    a(7, m, 92, "wait")
    a(7, m, 93, "wait")
    return p


def third(view, u, clock):
    if view == "ep3game":
        doc(
            "教师版   /   小狗读心术",
            [
                "*小满    第 5 张",
                "小狗    小狗    小狗    小猫    小狗",
                "*1 ＋ 2 ＋ 4 ＋ 16 ＝ 23",
                "第六张    32",
                "*23 ＋ 32 ＝ 55",
                "符合前五张的号码只有两个。",
                "*23         55",
            ],
            "dark",
        )
    if view == "ep3past":
        doc(
            "爸爸的电脑兴趣班   /    上次练习",
            [
                "*2008 年 8 月 16 日",
                "20:35    老师已下课",
                "20:42    小狗    小狗    小狗    小猫    小狗",
                "              小狗    小猫",
                "*有一张找错啦",
                "第七张    画面中没有 55",
            ],
            "dark",
        )
    if view == "ep3test":
        doc(
            "教师版   /   课程目标",
            [
                "*如果题出错了，你能找出来吗？",
                "前六张出现奇数次的号码，放进第七张。",
                "*教材原卡    有 55，没有 23",
                "55    前六张出现 5 次",
                "23    前六张出现 4 次",
                "*课堂错卡    有 23，没有 55",
                "爸爸把第七张换成了相反的那张。",
            ],
        )
    if view in ["ep3offline", "ep3solve"]:
        on = view == "ep3solve"
        old(
            212,
            120,
            1320,
            801,
            "小狗读心术    /    "
            + ("小满    老师在线" if on else "本机练习    老师已离线"),
        )
        txt(275, 197, "第七张    /    教材原卡", 33, blue, True)
        for j, num in enumerate(i for i in range(1, 64) if i.bit_count() % 2):
            x, y = 286 + (j % 8) * 143, 293 + (j // 8) * 72
            if num == 55:
                box(x - 9, y - 6, 76, 55, "#ffe79c", 6)
            txt(x, y, num, 36, ink, True)
        txt(
            278,
            625,
            "小狗   小狗   小狗   小猫   小狗   "
            + ("小猫   小猫" if on else "小狗   小狗"),
            29,
            blue,
        )
        txt(278, 696, "我猜你想的是 " + ("23" if on else "55") + "！", 40, ink, True)
        if on:
            txt(277, 765, "爸爸 第七张是你找错啦 我没事", 26, ink)
        box(268, 827, 320, 55, "#e5ebf4", 3, blue)
        txt(298, 840, "存起来，等老师回来", 26, ink)
        box(640, 827, 180, 55, "#e5ebf4", 3, blue)
        txt(678, 840, "举手", 26, blue if on else "#888888")
        if not on and u >= 4:
            txt(865, 842, "老师已离线", 24, "#ad3b21")
        pointer(477 if on else 720, 851)
    if view == "ep3two":
        old(147, 125, 841, 362, "2008-08-16     /     小满的记事本")
        txt(192, 241, "妈妈：隔壁说他自己抬的门，门边划了左手背。", 31, ink)
        txt(192, 311, "刚给我回了电话，包好了。", 30, ink)
        box(379, 234, 189, 44, "#214d98")
        txt(379, 241, "他自己抬的门", 31, white)
        doc(
            "2026-08-16    /    旧报收藏",
            [
                "*照相馆伤人案开庭",
                "拉扯中刺伤许某，致其死亡。",
                "原合伙人周恪涉嫌故意伤害。",
            ],
            "light",
            146,
            527,
            840,
            354,
        )
    if view == "ep3reply":
        doc(
            "协助记录  /  自动保存",
            ["*22:16:40", "五十五号，大人小孩都平安。"],
            "dark",
            1210,
            121,
            615,
            408,
        )
    if view == "ep3call":
        xp(clock[:5])
        old(204, 214, 880, 595, "小满的记事本")
        txt(243, 312, "姐姐：五十五号，大人小孩都平安。", 30, ink)
        if u >= 14:
            txt(243, 390, "小满：有一点点", 31, ink)
        if u >= 30:
            box(463, 416, 10, 10, "#b13a23", 5)
            txt(
                243,
                465,
                "小满：" + "我不跟爸爸说"[: min(6, 1 + int((u - 30) / 4))],
                31,
                ink,
            )
        if u >= 52:
            box(530, 486, 10, 10, "#b13a23", 5)
        if 117 < u < 120:
            ime(274, 628, "wo", "我")
        if u >= 120:
            txt(247, 558, "小满：我！", 35, ink, True)
        if 25 <= u < 40:
            txt(242, 691, "老师：听得见。", 27, blue)
        pointer(532 if u >= 52 else 466, 494 if u >= 52 else 422, "#ffdb39")
        window(1210, 93, 618, 563, "录音助手    /    小满")
        txt(1245, 181, clock, 39, white, True)
        txt(
            1245,
            268,
            "●  正在录制    " + stamp(u - 16)
            if u >= 16
            else "试听对方收到的声音"
            if u < 13
            else "试音结束",
            25,
            "#ffafa4" if u >= 16 else aqua,
        )
        for j, title in enumerate(["本地话筒    /    爸爸", "对方传入    /    许满"]):
            txt(
                1245, 345 + 125 * j, title + ("    已静音" if j and u >= 25 else ""), 22
            )
            active = (
                (21 <= u < 25 or 36 <= u < 132)
                if j == 0
                else (10 <= u < 13 or 21 <= u < 25)
            )
            for k in range(29):
                box(
                    1246 + 18 * k,
                    394 + 125 * j,
                    14,
                    31,
                    "#56dba8"
                    if active and k < 14 + 10 * math.sin(12 * u + 3 * j)
                    else "#364249",
                    3,
                )
        window(
            1210,
            697,
            616,
            236,
            "扫描预览   /   600 dpi" if u < 58 else "儿歌光盘   /    封底.jpg",
        )
        if u < 58:
            txt(1248, 792, "预览完成" if u >= 13 else "正在预览", 23)
            box(1248, 858, int(511 * min(1, (u + 0.1) / 13)), 7, aqua, 4)
        else:
            txt(1251, 784, "11      两只鞋子两条船", 25)
            txt(1251, 849, "12      ___________________", 25, muted)
        if u >= 36:
            pos = u - 36
            box(223, 701, 835, 85, "#e3edf7")
            txt(244, 725, "远程语音    " + stamp(pos)[3:] + "   /   01:36", 23, blue)
            box(594, 733, 418, 9, "#b4c9d9", 4)
            box(594, 733, 1 + int(417 * pos / 96), 9, blue, 4)
    if view == "ep3lost":
        window(360, 237, 1197, 538, "爸爸的电脑兴趣班   /   远程协助")
        txt(496, 397, "连接结束" if u < 3 else "找不到该会话", 45, white, True)
        txt(496, 507, "临时回放已释放，诊断记录已留存。", 26, muted)
        box(499, 606, 180, 69, blue, 10)
        txt(531, 628, "重新连接", 26)
    if view in ["ep3files", "ep3end"]:
        window(131, 149, 862, 611, "旧硬盘     /     妈妈     /     歌")
        txt(
            178,
            271,
            "名称                                                        时长",
            23,
            muted,
        )
        for j, year in enumerate(["2008", "2026"]):
            if j:
                box(162, 416, 804, 89, "#2c425c", 5)
            txt(188, 346 + j * 96, "爸爸唱歌_" + year + ".wav", 33, white, True)
            txt(763, 348 + j * 96, "00:00:07" if not j else "00:01:36", 31)
        if view == "ep3end":
            pointer(656, 462)
            if u >= 5:
                window(1371, 799, 460, 168, "清仓管理")
                txt(1409, 884, "我的发布", 24)
                box(1536, 882, 16, 16, "#f14245", 8)
            if u >= 8:
                box(0, 0, 1920, 1080, "#090b0f")
                if u > 9:
                    txt(651, 492, "陨星之茫  ·  报平安", 68, white, True)


def finale(with_audio=True):
    p = Cut("ep3", "21:08:00")
    a = p.add
    m = "记事本"

    def notes(start, end):
        for i in range(start, end + 1):
            a(max(4, math.ceil(len(lines[i][1]) * 0.32) + 2), m, i)

    notes(94, 98)
    a(10, view="ep3game")
    notes(99, 107)
    a(7, view="ep3past")
    notes(108, 109)
    a(13, "GPT", 110, "ep3past")
    a(7, "GPT", 111, "ep3past")
    a(13, "GPT", 112, "ep3test")
    a(11, view="ep3offline")
    notes(113, 114)
    a(10, view="ep3solve")
    notes(115, 122)
    a(9, "GPT", ("我", "她爸爸回去了。"), "ep3two", erase=True)
    a(5, "QQ / 妈", ("妈", "明天带这个花束行吗？"), "ep3two")
    a(7, "QQ / 妈", 123, "ep3two")
    a(7, m, ("妈妈", "笔录做完了，隔壁老板开车送他过来。"))
    a(5, m, 124, clock="22:15:00")
    notes(125, 128)
    a(5, m, ("我", "他也答应过我"), erase=True)
    notes(129, 132)
    a(7, m, 133, clock="22:16:33")
    a(4, m, 134, "ep3reply")
    notes(135, 137)
    a(5, m, ("我", "我叫许满"), erase=True)
    notes(138, 138)
    start = p.time
    a(132, view="ep3call", clock="22:18:44")
    p.history[m] = [("小满", "我！")]
    a(6, m, 139)
    a(4, m, ("我", "26"))
    a(8, m, 140)
    a(11, m, ("我", "爸，我就是满满。我长大了。我跟妈妈都过得很好。"), erase=True)
    a(7, m, 141)
    a(6, m, 142)
    a(7, m, 143)
    a(5, m, 144)
    assert p.time == start + 186
    a(7, view="ep3lost")
    p.history["GPT"] = [("GPT", "已从回放中单独保存这首歌　爸爸唱歌_2026.wav　01:36")]
    for i, d in [(145, 6), (146, 5), (147, 5)]:
        a(d, "GPT", i, "ep3files")
    a(14, view="ep3end")
    if not with_audio:
        return p
    from ping_tracks import glass, tracks

    ret, mix = tracks()
    p.clips = [
        (start + 10, ret, 1),
        (start + 16, mix, 1),
        (p.time - 9.6, glass(), 0.21),
        (p.time - 9.3, glass(), 0.23),
    ]
    p.events.extend([(start + j, "click") for j in [10, 13, 25, 30, 52]])
    p.events.extend(
        [(start + j, "key") for j in [14, 15, 28, 31, 37, 41, 45, 49, 117, 118, 120]]
    )
    (out / "call_start.txt").write_text(str(start))
    return p


if __name__ == "__main__":
    for name, fn in [
        ("before", part1),
        ("after", tail),
        ("ep2", second),
        ("ep3", finale),
    ]:
        if name in sys.argv:
            fn().render()
