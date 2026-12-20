"""Generate a review index from the same cue objects used during rendering."""

from ping_edit import finale, part1, second, tail
from ping_screen import public
from ping_xp import dialog


def timecode(t):
    return f"{int(t // 60):02}:{int(t % 60):02}"


views = {
    "search": "浏览器搜索",
    "report": "庭审报道",
    "poster": "寻人启事",
    "receipt": "收条与报道",
    "news": "次日晚报",
    "disk": "爸爸的盘",
    "demo": "练习帮助",
    "history": "旧局记录",
    "invite": "举手请求",
    "send": "看图回单",
    "police": "报警便笺",
    "slip": "0417收条",
    "typingName": "本机删字",
    "month": "追问月份",
    "school": "已报学校",
    "earlier": "学校顺序",
    "shoes": "右鞋",
    "both": "小眉剪",
    "door": "门外短信",
    "ask": "父亲照片",
    "open": "门开了",
    "letter": "八月退信",
    "transfer": "转发许可",
    "film": "裁切比对",
    "strip": "第30格",
    "bag": "第31格",
    "book": "练习本",
    "class": "毕业照",
    "photo": "合照",
    "wait": "等待",
    "ep3game": "选牌",
    "ep3past": "旧局",
    "ep3test": "教师版",
    "ep3offline": "离线复测",
    "ep3solve": "小满通关",
    "ep3two": "旧报和脱险消息",
    "ep3reply": "报平安",
    "ep3call": "试音与录歌",
    "ep3lost": "断开",
    "ep3files": "保存录音",
    "ep3end": "片尾",
}


def track(cut, offset=0):
    for a, dur, app, _, who, v, _, view, clock, erase in cut.cues:
        label = " · ".join(filter(None, [app, views.get(view, view)]))
        content = who + "　" + v if who else "—"
        if erase:
            content = "【未发】" + content
        yield f"| {timecode(a + offset)}–{timecode(a + dur + offset)} | {clock} | {label} | {content} |"


def index():
    h = "| 样片位置 | 剧中时钟 | 窗口或动作 | 对白与内容 |\n|---|---|---|---|"
    yield "# 《报平安》三集审片定位"
    yield "\n时间取工作样片的剪点。剧中时钟按段落跳切。首集 XP 段的小数秒向下取整。\n"
    yield "## 第一集　八月十二号\n"
    yield h
    yield "| 00:00–01:30 | 20:31 | v04 | 妈和遥哥的 QQ、扫描仪、七秒录音及回放 |"
    yield from track(part1(), 90)
    yield "| 03:12–03:29 | 20:36:11 | XP 接入 | 诊断记录与聊天回看 |"
    for a, b, k, v in dialog:
        yield f"| {timecode(a + 192)}–{timecode(b + 192)} | 20:{timecode(a + 36 * 60 + 11)} | XP 接入 | {k}　{v} |"
    yield "| 04:57–05:01 | 20:37:56 | 截图 | 报道、地址、下课日志和短通知 |"
    yield from track(tail(), 301)
    yield "\n## 第二集　他也在找你\n"
    yield h
    yield from track(second())
    yield "\n## 第三集　报平安\n"
    yield h
    yield from track(finale(with_audio=False))
    yield "\n三秒试音在 06:02–06:05，双轨从 06:08 开始，四秒叠声在 06:13–06:17，童谣在 06:28–08:04。"


if __name__ == "__main__":
    (public / "审片定位.md").write_text("\n".join(index()) + "\n", "utf8")
