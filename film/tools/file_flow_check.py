"""Trace one file through a local page, two chat apps, a draft and the shell."""

from cast_relations_check import SIZE, chat, thread, wait_for
from studio import FILM, Studio, sync_playwright

OUT = FILM / "out/studio/file-flow"
PROFILES = {
    "w11": {"id": "a", "name": "甲", "contacts": [{"id": "b", "name": "乙"}]},
    "xp": {"id": "b", "name": "乙", "contacts": [{"id": "a", "name": "甲"}]},
}
NAME = "广播站值班表.txt"
TEXT = "10月23日，广播站\n交班时请检查话筒"


def control(frame, key):
    if key.startswith(("qq.", "gpt.")):
        frame = next(f for f in frame.child_frames if f.name == "story")
    return frame.locator(f'[data-control="{key}"]:visible').first


def menu(frame, key, action):
    control(frame, key).click(button="right")
    control(frame, "attachment.menu." + action).click()


def paste(frame, app):
    target = control(frame, app + ".input")
    target.click()
    target.press("Control+v")


def read(frame, path):
    return frame.evaluate("p=>new TextDecoder().decode(desktop.files.read(p))", path)


def download(win):
    url = "https://archive.example/schedule"
    site = {
        "url": url,
        "title": "广播站",
        "downloads": [{"name": "原稿.txt", "text": TEXT}],
    }
    chat(win, "web", "configure", pages=[site])
    chat(win, "web", "open", url=url)
    control(win, "web.download.0").click()
    button = control(win, "web.downloads.0")
    original = chat(win, "web", "state")["downloads"][0]
    path = original["path"]
    assert read(win, path) == TEXT
    win.evaluate("p=>desktop.files.delete(p)", path)
    assert button.is_disabled() and control(win, "web.reveal.0").is_disabled()
    win.evaluate("desktop.files.undo()")
    assert button.is_enabled()
    win.evaluate("([p,n])=>desktop.files.rename(p,n)", [path, NAME])
    win.evaluate("p=>desktop.files.write(p,'同名的另一份文件')", path)
    assert NAME in button.inner_text()
    current = chat(win, "web", "state")["downloads"][0]
    assert current["ref"] == original["ref"] and read(win, current["path"]) == TEXT
    menu(win, "web.downloads.0", "copy")
    assert win.evaluate("desktop.clipboard.read().name") == NAME
    return current


def run(page):
    s = Studio(
        page, ["w11", "xp"], shoot=True, qq_accounts=PROFILES, wechat_accounts=PROFILES
    )
    win = s.select("w11")
    current = download(win)
    chat(win, "wechat", "open", id="b")
    paste(win, "wechat")
    control(win, "wechat.pick.cancel").click()
    assert not thread(win, "wechat", "b")["messages"]
    paste(win, "wechat")
    control(win, "wechat.pick.send").click()
    moved = win.evaluate("p=>desktop.files.move(p,'D:/存档.txt').path", current["path"])
    assert chat(win, "web", "state")["downloads"][0]["path"] == moved
    print("PASS download, rename, replace old path, cancel, send and move")

    xp = s.select("xp")
    chat(xp, "wechat", "open", id="a")
    wait_for(xp, "wechat", "a", "[文件] " + NAME)
    (msg,) = thread(xp, "wechat", "a")["messages"]
    uid = msg["uid"]
    control(xp, "wechat.accept." + uid).click()
    local = chat(xp, "wechat", "media", id=msg["attachment"]["id"])["path"]
    assert read(xp, local) == TEXT
    menu(xp, "wechat.file." + uid, "copy")
    chat(xp, "qq", "open", id="a")
    paste(xp, "qq")
    control(xp, "qq.pick.send").click()
    assert read(xp, local) == TEXT
    print("PASS XP WeChat save, copy and QQ reply")

    s.select("w11")
    chat(win, "qq", "open", id="b")
    wait_for(win, "qq", "b", "[文件] " + NAME)
    (msg,) = thread(win, "qq", "b")["messages"]
    uid = msg["uid"]
    control(win, "qq.download." + uid).click()
    card = "qq.file." + uid
    control(win, card).wait_for()
    received = chat(win, "qq", "media", id=msg["attachment"]["id"])["path"]
    assert read(win, received) == TEXT and received == current["path"]
    assert win.evaluate("p=>desktop.files.stat(p).id", received) != current["ref"]["id"]
    menu(win, card, "copy")
    chat(win, "gpt", "launch")
    paste(win, "gpt")
    chip = "gpt.file." + NAME
    control(win, chip).wait_for()
    assert chat(win, "gpt", "state") == []
    control(win, chip).click(button="right")
    control(win, "attachment.menu.reveal").wait_for()
    page.screenshot(path=OUT / "draft-menu.png")
    control(win, "attachment.menu.reveal").click()
    win.wait_for_function("n=>desktop.explorer().some(v=>v.selected===n)", arg=NAME)
    chat(win, "gpt", "launch")
    menu(win, chip, "open")
    win.wait_for_function("t=>desktop.apps.send('note','state')?.text===t", arg=TEXT)
    assert chat(win, "note", "state")["path"] == received
    assert read(win, moved) == read(win, received) == read(xp, local) == TEXT
    assert chat(win, "gpt", "state") == []
    print("PASS Win11 QQ download, GPT draft, reveal, open and three independent files")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(
            viewport=SIZE, color_scheme="dark", locale="zh-CN", service_workers="block"
        )
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack))
        try:
            run(page)
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print(errors)
            raise
        finally:
            browser.close()
