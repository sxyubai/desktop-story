"""Independent virtual pointers plus the real mouse on two disposable systems."""
import json

from studio import FILM, SYSTEMS, Studio, run_actions, sync_playwright

OUT = FILM / "out/studio/pointers"


def event(device, kind, target, at=0, **options):
    return dict(id=device, type=kind, at=at, target=target, **options)


def exercise(page, studio, name):
    f = studio.select(name)

    def run(events, keep=False):
        run_actions(page, [dict(pointers=events, keep=keep)], studio=studio)

    def cursor_state():
        return f.evaluate("desktop.pointers.state()")

    def item(name):
        return f.locator(f'[data-control="{name}"]:visible').first

    def selected():
        return f.evaluate("desktop.apps.send('files','selection',{desktop:true})")

    def clear():
        run([])
        assert cursor_state() == []

    def inject(device, kind, target):
        f.evaluate("""([id,type,target])=>desktop.pointers.input({id,type,target})""", [device, kind, target])

    assert cursor_state() == []
    f.evaluate("""()=>{
      const fs=desktop.files
      for(const dir of ['A','B'])fs.mkdir(fs.desktop+'/'+dir)
      for(const file of ['one','two','three'])fs.write(fs.desktop+'/'+file+'.txt',file)
      window.pointerEvents=[]
      for(const k of ['click','dblclick'])document.addEventListener(k,e=>{
        if(e.studioPointer)pointerEvents.push([e.studioPointer,e.type,e.detail,
          e.target.closest('[data-control]')?.dataset.control])
      },true)
    }""")
    one, two, three = ["desktop.item." + n + ".txt" for n in ("one", "two", "three")]
    a, b = "desktop.item.A", "desktop.item.B"
    run([event("A", "click", one), event("B", "click", one)], True)
    assert selected() == ["one.txt"]
    assert f.evaluate("window.pointerEvents") == [["A", "click", 1, one], ["B", "click", 1, one]]
    assert not f.evaluate("desktop.snapshot().windows.length")
    assert len({p["pointerId"] for p in cursor_state()}) == 2
    clear()
    print(name, "independent clicks PASS", flush=True)
    run([event("A", "down", one), event("B", "down", two), event("A", "move", a, 60),
         event("B", "move", b, 60), event("A", "up", a, 120), event("B", "up", b, 120)], True)
    assert f.evaluate("""()=>{
        const fs=desktop.files,d=fs.desktop
        return fs.exists(d+'/A/one.txt')&&fs.exists(d+'/B/two.txt')&&!fs.exists(d+'/A/two.txt')&&
          !fs.exists(d+'/B/one.txt')&&!fs.exists(d+'/one.txt')&&!fs.exists(d+'/two.txt')
    }"""), f.evaluate("desktop.drag.result()")
    assert all(p["buttons"] == 0 for p in cursor_state())
    f.evaluate("()=>{desktop.files.undo();desktop.files.undo()}")
    clear()
    run([event("A", "down", three), event("A", "move", a, 20), event("B", "down", three, 30),
         event("B", "move", b, 60), event("A", "cancel", a, 80), event("B", "up", b, 100)])
    assert f.evaluate("""()=>{const f=desktop.files;return !f.exists(f.desktop+'/A/three.txt')&&
        f.exists(f.desktop+'/B/three.txt')}""")
    print(name, "parallel file drags and per-device cancel PASS", flush=True)
    # Hold a virtual drag and physically click elsewhere. The physical release is independent.
    inject("ghost", "down", two)
    inject("ghost", "move", a)
    item(one).click()
    assert cursor_state()[0]["buttons"] == 1
    assert selected() == ["one.txt"]
    inject("ghost", "up", a)
    assert f.evaluate("desktop.files.exists(desktop.files.desktop+'/A/two.txt')")
    f.evaluate("desktop.files.undo()")
    clear()

    # Play a local demo track in the right part of the screen.
    item("desktop.music").dblclick()
    f.wait_for_function("desktop.snapshot().windows[0]?.app==='music'")
    f.evaluate("""()=>{
        const layout=desktop.saveLayout()
        Object.assign(layout.layout.windows.find(w=>w.id==='music').bounds,{x:775,y:70})
        desktop.restoreLayout(layout)
        const fs=desktop.files,item=fs.link('D:/demo.wav','dad2008')
        desktop.apps.open({path:item.path})
    }""")
    f.wait_for_function("desktop.music.state().playing")
    for theme in (("dark", "light") if name == "w11" else ("classic",)):
        if name == "w11":
            f.evaluate("v=>desktop.theme.set(v)", theme)
        if not f.evaluate("desktop.music.state().playing"):
            item("music.play").click()
            f.wait_for_function("desktop.music.state().playing")
        run([event("ghost", "move", one), event("ai", "move", "music.play"),
             event("ghost", "click", two, 90), event("ai", "click", "music.play", 90)], True)
        f.wait_for_function("!desktop.music.state().playing")
        assert selected() == ["two.txt"]
        assert {p["id"] for p in cursor_state()} == {"ghost", "ai"}
        assert len({p["x"] for p in cursor_state()}) == 2
        page.screenshot(path=OUT / f"{name}-{theme}.png")
        clear()
    item("music.close").click()
    print(name, "real mouse plus virtual drag, simultaneous selection and pause PASS", flush=True)

    page.mouse.click(900, 430, button="right")
    item("desktop.menu.pointer").click()
    assert cursor_state()[0]["source"] == "keyboard"
    page.keyboard.press("Control+Alt+m")
    assert not cursor_state()
    page.keyboard.press("Control+Alt+m")
    assert cursor_state()[0]["id"] == "keyboard"
    x = cursor_state()[0]["x"]
    page.keyboard.press("Numpad6")
    assert cursor_state()[0]["x"] > x
    page.keyboard.down("Numpad5")
    assert cursor_state()[0]["buttons"] == 1
    page.keyboard.up("Numpad5")
    assert cursor_state()[0]["buttons"] == 0
    page.keyboard.press("Control+Alt+m")
    assert cursor_state() == []
    run([event("ghost", "dblclick", "desktop.note")])
    f.wait_for_function("desktop.snapshot().windows[0]?.app==='note'")
    item("note.close").click()
    f.wait_for_function("!desktop.snapshot().windows.length")
    assert not f.evaluate("desktop.drag.preview()")
    assert not f.locator("[data-pointer-hover]").count()
    print(name, "keyboard and double-click PASS", flush=True)
    demo = json.loads((FILM / "stories/studio/multi-pointer.json").read_text(encoding="utf8"))
    run_actions(page, demo, studio=studio)
    assert not cursor_state()
    item("files.close").click()
    f.wait_for_function("!desktop.snapshot().windows.length")
    print(name, "two smooth trajectories in Explorer PASS", flush=True)


def remote_check(page, studio):
    for host, guest in (("w11", "xp"), ("xp", "w11")):
        local = studio.select(host)
        remote = studio.frames[guest]
        run_actions(page, [{"connect": guest}, {"remote": guest}, {"pointers": [
            event("remote-a", "click", "desktop.item.one.txt"),
            event("remote-b", "click", "desktop.item.two.txt"),
        ], "keep": True}], studio=studio)
        assert local.evaluate("desktop.pointers.state()") == []
        positions = remote.evaluate("desktop.pointers.state()")
        view = page.evaluate("studio.remote")
        for p in positions:
            box = remote.locator(f'[data-studio-pointer="{p["id"]}"]').bounding_box()
            assert abs(box["x"] - view["left"] - p["x"] * view["scale"]) < 2
            assert abs(box["y"] - view["top"] - p["y"] * view["scale"]) < 2
        assert len(positions) == 2 and all(p["source"] == "script" for p in positions)
        assert remote.evaluate("desktop.apps.send('files','selection',{desktop:true})") == ["two.txt"]
        page.screenshot(path=OUT / f"{host}-remote-{guest}.png")
        remote.evaluate("desktop.pointers.clear()")
        local.evaluate("desktop.apps.send('remote','disconnect')")
        page.wait_for_function("!studio.remote")
        print(host, "->", guest, "remote projection and independent pointer state PASS", flush=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(locale="zh-CN", service_workers="block", color_scheme="dark")
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
        try:
            studio = Studio(page, SYSTEMS)
            page.set_default_timeout(6500)
            for name in SYSTEMS:
                exercise(page, studio, name)
            remote_check(page, studio)
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print(errors, flush=True)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
