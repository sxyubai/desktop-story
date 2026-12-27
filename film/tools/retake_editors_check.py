"""Exercise actual nested QQ, GPT and XP controls with fictional lines and local files."""

from pathlib import Path
from tempfile import TemporaryDirectory

from manual_record import Take
from retake import Player, Shelf, settings
from studio import FILM, Studio, install_cursor, run_actions, sync_playwright
from studio_cast import read_json
from studio_direction import Director
from studio_tape import install

OUT = FILM / "out/studio/manager-check"


def control(frame, target):
    where = (
        next(f for f in frame.child_frames if f.name == "story")
        if target.startswith(("qq.", "gpt."))
        else frame
    )
    return where.locator(f'[data-control="{target}"]:visible').first


def input_test(b, temp):
    errors = []
    p = b.new_page(
        viewport={"width": 1366, "height": 768},
        color_scheme="dark",
        locale="zh-CN",
        service_workers="block",
    )
    p.set_default_timeout(8500)
    p.on("pageerror", lambda e: errors.append(str(e)))
    profiles = read_json(FILM / "stories/studio/studio-qq.json")[1]["qqAccounts"]
    s = Studio(p, ["w11", "xp"], shoot=True, qq_accounts=profiles, film_copy=True)
    install_cursor(p, True)
    shelf = Shelf(temp)
    p.replay_studio = s
    take = Take(p, shelf.new("manual"))
    take.start()
    assert not take.track_error, take.track_error
    try:
        run_actions(
            p,
            [
                {"app": "qq", "verb": "open", "data": {"id": "dad"}},
                {"wait": 500},
                {"app": "qq", "verb": "draft", "data": {"text": "周五见。"}},
                {"wait": 250},
                {"app": "qq", "verb": "send"},
                {"app": "gpt"},
                {"wait": 600},
                {"target": "gpt.input"},
                {"text": "看看这张图。"},
                {"key": "Enter"},
                {"system": "xp"},
                {"app": "qq", "verb": "open", "data": {"id": "man"}},
                {"wait": 640},
                {"target": "qq.input"},
                {"type": "没问题。"},
                {"key": "Enter"},
                {"wait": 300},
            ],
            studio=s,
        )
    finally:
        take.stop()
    tape = shelf.read(take.path.parent.name)
    lines = [e for e in tape["events"] if e["kind"] in ("text", "send")]
    print([(e["device"], e["target"], e.get("text")) for e in lines], flush=True)
    assert [e.get("text") for e in lines] == [
        "周五见。",
        None,
        "看看这张图。",
        None,
        "没",
        "没问",
        "没问题",
        "没问题。",
        None,
    ], lines
    assert any(e["kind"] == "select" and e["device"] == "xp" for e in tape["events"])
    p.context.close()
    p = b.new_page(
        viewport=tape["baseline"]["viewport"],
        color_scheme="dark",
        locale="zh-CN",
        service_workers="block",
    )
    p.set_default_timeout(8500)
    p.on("pageerror", lambda e: errors.append(str(e)))
    s = Studio(p, list(tape["configs"]), shoot=True, computers=tape["configs"], film_copy=True)
    install_cursor(p, True)
    install(s)
    director = Director(p, s, None)
    director.resume(tape["baseline"])
    player = Player(s, director)
    player.arm([dict(e, seq=i) for i, e in enumerate(lines)], settings({}))
    for name, app, expect in (
        ("w11", "qq", "周五见。"),
        ("w11", "gpt", "看看这张图。"),
        ("xp", "qq", "没问题。"),
    ):
        frame = s.select(name)
        if app == "qq":
            frame.evaluate("id=>desktop.apps.send('qq','open',{id})", "dad" if name == "w11" else "man")
        else:
            frame.evaluate("desktop.apps.send('gpt','launch')")
        p.wait_for_timeout(500)
        editor = control(frame, app + ".input")
        editor.click()
        p.keyboard.press("Enter")
        for i in range(len(expect) + 2):
            p.keyboard.press("a")
            actual = editor.inner_text()
            assert actual == expect[: i + 1], (name, app, actual, i, expect)
        p.screenshot(path=OUT / f"rhythm-{app}-{name}.png")
        p.keyboard.press("Enter")
        p.wait_for_timeout(200)
        assert not editor.inner_text().strip()
        if app == "qq":
            assert (
                frame.evaluate("desktop.apps.send('qq','state').dialogs[0].messages.at(-1).text")
                == expect
            )
        else:
            assert frame.evaluate("desktop.snapshot().thread.at(-1)") == expect
    frame = s.select("w11")
    frame.evaluate("desktop.icons.get('desktop.note').launch()")
    p.wait_for_timeout(450)
    editor = control(frame, "note.input")
    editor.click()
    frame.evaluate("""()=>desktop.tape.arm({settings:{typing:'rhythm',enter:true},
        events:[{kind:'text',target:'note.input',text:'见'}, {kind:'text',target:'note.input',text:'见面'}]})""")
    p.keyboard.press("a")
    p.keyboard.press("Space")
    p.keyboard.press("a")
    assert frame.evaluate("desktop.snapshot().note") == "见面"
    control(frame, "note.close").click()
    control(frame, "note.confirm.discard").click()
    p.wait_for_timeout(290)
    frame.evaluate("""()=>{
      desktop.apps.send('wechat','launch')
      desktop.tape.arm({settings:{typing:'rhythm',enter:true},events:[
        {kind:'text',target:'wechat.search',text:'文件',before:'',insert:'文件',after:''}]})
    }""")
    p.wait_for_timeout(350)
    search = control(frame, "wechat.search")
    search.click()
    p.keyboard.press("a")
    assert search.input_value() == "文"
    p.keyboard.press("a")
    assert search.input_value() == "文件"
    control(frame, "wechat.min").click()
    frame.evaluate("""()=>{
      desktop.story.action({target:'gpt.min'})
      desktop.story.action({target:'qq.min'})
      desktop.files.write('C:/Users/许满/Desktop/原名.txt','sample')
      desktop.tape.arm({settings:{typing:'rhythm',enter:true},events:[
        {kind:'text',target:'files.name',text:'新名.txt',before:'',insert:'新名',after:'.txt'},
        {kind:'send',target:'files.name'}]})
    }""")
    p.wait_for_timeout(360)
    control(frame, "desktop.item.原名.txt").click()
    p.keyboard.press("F2")
    p.keyboard.press("z")
    assert control(frame, "files.name").input_value() == "新.txt"
    p.keyboard.press("z")
    p.keyboard.press("Enter")
    assert frame.evaluate("desktop.files.exists('C:/Users/许满/Desktop/新名.txt')")
    assert not errors, errors
    print(
        "PASS nested QQ on XP and Win11, GPT paste, named app actions, Note, search, file rename and machine switching",
        flush=True,
    )
    p.context.close()


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        try:
            input_test(browser, Path(folder))
        finally:
            browser.close()
