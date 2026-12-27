"""Focus, split view and simultaneous input across native, managed and story windows."""
from studio import FILM, SYSTEMS, Studio, sync_playwright

OUT = FILM / "out/studio/window-input"


def exercise(page, frame):
    name = frame.name

    def control(key):
        return frame.locator(f'[data-control="{key}"]:visible').first

    def front():
        return frame.evaluate("desktop.snapshot().windows.find(w=>w.focused)?.app")

    def wait(app):
        frame.wait_for_function("id=>desktop.snapshot().windows.find(w=>w.focused)?.app===id", arg=app)

    def geometry(app):
        return frame.evaluate("app=>desktop.snapshot().windows.find(w=>w.app===app)?.box", app)

    def shortcut(direction):
        page.keyboard.press("Control+Alt+Arrow" + direction)
        page.wait_for_timeout(175)

    def cycle(expected, reverse=False):
        page.keyboard.press("Control+Shift+F6" if reverse else "Control+F6")
        page.wait_for_timeout(260)
        assert front() == expected, (name, expected, front(), frame.evaluate("desktop.snapshot().windows"))

    def verify(app, x):
        box = geometry(app)
        assert abs(box[0] - x) <= 3 and abs(box[1]) <= 3, (app, box)
        assert abs(box[2] - 640) <= 4 and 664 <= box[3] <= 695, (app, box)

    frame.evaluate("desktop.files.write('D:/test.txt','safe')")
    control("desktop.files").dblclick()
    control("files.side.D").click()
    control("files.item.test.txt").click()
    wait("files")
    page.wait_for_timeout(400)
    original = geometry("files")
    shortcut("Left")
    verify("files", 0)
    shortcut("Right")
    verify("files", 640)
    shortcut("Down")
    page.wait_for_timeout(420)
    assert geometry("files") == original, (name, original, geometry("files"))
    shortcut("Left")
    verify("files", 0)
    frame.evaluate("desktop.apps.send('note','launch')")
    wait("note")
    control("note.input").click()
    page.keyboard.insert_text("记事本草稿")
    page.keyboard.press("Delete")
    frame.wait_for_function("desktop.snapshot().note==='记事本草稿'")
    shortcut("Right")
    verify("note", 640)
    assert not frame.locator("dialog[open]").count()
    page.screenshot(path=OUT / f"{name}-files-note.png")

    frame.evaluate("desktop.apps.send('wechat','launch')")
    wait("wechat")
    control("wechat.input").click()
    page.keyboard.insert_text("消息草稿")
    page.keyboard.press("Delete")
    assert control("wechat.input").input_value() == "消息草稿"
    shortcut("Right")
    verify("wechat", 640)
    assert frame.evaluate("desktop.files.exists('D:/test.txt')&&!desktop.files.trash().length")
    # An extra click may change the selection but cannot steal a text edit.
    frame.evaluate("""desktop.pointers.input({id:'extra',type:'click',target:'files.item.test.txt'})""")
    page.keyboard.insert_text("继续")
    assert control("wechat.input").input_value() == "消息草稿继续"
    frame.evaluate("desktop.pointers.clear()")
    control("wechat.input").click()
    page.screenshot(path=OUT / f"{name}-files-chat.png")
    cycle("files")
    page.keyboard.press("Control+l")
    assert control("files.address").evaluate("el=>document.activeElement===el"), frame.evaluate("""()=>({
      focus:document.activeElement.outerHTML.slice(0,140),windows:desktop.snapshot().windows,
      files:desktop.explorer(),active:desktop.apps.send('files','selection'),
      layers:[...document.querySelectorAll('.window[data-app],.floatTab[data-app]')].map(w=>
        [w.dataset.app,w.dataset.hide,w.dataset.max,w.style.zIndex,desktop.windows.inFront(w)])
    })""")
    page.keyboard.press("Escape")
    cycle("note")
    page.keyboard.insert_text("追加")
    assert frame.evaluate("desktop.snapshot().note") == "记事本草稿追加"
    cycle("wechat")
    page.keyboard.insert_text("追加")
    assert control("wechat.input").input_value() == "消息草稿继续追加"
    cycle("note", True)
    control("note.close").click()
    control("note.confirm.cancel").wait_for()
    page.keyboard.press("Control+F6")
    assert front() == "note" and control("note.confirm.cancel").is_visible()
    control("note.confirm.discard").click()
    frame.wait_for_function("!desktop.snapshot().windows.some(w=>w.app==='note')")
    print(name, "native, managed, modal, draft and shortcut isolation PASS", flush=True)

    frame.evaluate("desktop.apps.send('qq','launch')")
    wait("qq")
    page.wait_for_timeout(470)
    story = next(f for f in frame.child_frames if f.name == "story")
    story.locator('[data-control="qq.input"]:visible').first.click()
    before = geometry("qq")
    shortcut("Left")
    box = geometry("qq")
    assert 0 <= box[0] and abs(box[1]) <= 2 and box[0] + box[2] <= 641, box
    saved = frame.evaluate("desktop.saveLayout()")
    page.screenshot(path=OUT / f"{name}-split.png")
    shortcut("Down")
    assert geometry("qq") == before, (before, geometry("qq"))
    frame.evaluate("l=>desktop.restoreLayout(l)", saved)
    assert geometry("qq") == box
    page.set_viewport_size({"width": 1366, "height": 768})
    page.wait_for_timeout(460)
    assert geometry("qq")[0] + geometry("qq")[2] <= 684
    assert abs(geometry("wechat")[0] - 683) <= 2
    page.set_viewport_size({"width": 1280, "height": 720})
    page.wait_for_timeout(300)
    print(name, "story split, resize and restore PASS", flush=True)


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(locale="zh-CN", color_scheme="dark", service_workers="block")
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
        try:
            studio = Studio(page, SYSTEMS)
            page.set_default_timeout(7000)
            for name in SYSTEMS:
                exercise(page, studio.select(name))
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print(errors, flush=True)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
