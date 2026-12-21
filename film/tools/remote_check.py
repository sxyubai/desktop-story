"""Integration checks for a single persistent XP guest on a Win11 desktop."""
from studio import FILM, Studio, SYSTEMS, install_cursor, run_actions, sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge",headless=True)
    page=browser.new_page(viewport={"width":1280,"height":720},color_scheme="dark",
                          locale="zh-CN",service_workers="block")
    page.set_default_timeout(25000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    s=Studio(page,SYSTEMS,clocks={"xp":"2008-10-23T20:17:00","w11":"2026-10-23T20:17:00"})
    for name,year in [("xp",2008),("w11",2026)]:
        assert s.frames[name].evaluate("new Date().getFullYear()")==year
    install_cursor(page,True)
    out=FILM/"out/studio/remote"
    out.mkdir(exist_ok=True,parents=True)
    def run(*actions):
        run_actions(page,list(actions),studio=s)
    def click(key):
        run({"target":key},{"wait":280})
    try:
        click("task.remote")
        print("view",page.evaluate("studio.remote"),flush=True)
        run({"remote":"xp"},{"target":"desktop.note","double":True},{"wait":650},
            {"target":"note.input"},{"text":"这台电脑还开着。"},{"wait":450})
        print("note",s.frames["xp"].evaluate("desktop.snapshot().note"),flush=True)
        page.screenshot(path=out/"connected.png")
        page.keyboard.press("F9")
        page.wait_for_function("studio.active==='xp'")
        assert s.current().evaluate("desktop.snapshot().note")=="这台电脑还开着。"
        page.keyboard.press("F9")
        page.wait_for_function("!!studio.remote")
        click("remote.max")
        assert page.evaluate("studio.remote.scale")>.8
        click("remote.max")
        click("task.music")
        assert s.current().evaluate("desktop.snapshot().windows[0].app")=="music"
        page.screenshot(path=out/"overlap.png")
        click("music.close")
        click("remote.min")
        assert not page.evaluate("studio.remote")
        s.frames["xp"].evaluate("desktop.files.write('D:/test.txt','后台')")
        click("task.remote")
        run({"linkUp":False})
        assert not page.evaluate("studio.remote")
        run({"linkUp":True})
        click("remote.close")
        assert not page.evaluate("studio.remote")
        click("task.remote")
        run({"remote":"xp"},{"check":{"note":"这台电脑还开着。"}},
            {"file":"exists","args":["D:/test.txt"],"expect":True},
            {"remote":"host"},{"file":"exists","args":["D:/test.txt"],"expect":False})
        run({"transfer":{"source":"xp","path":"D:/test.txt","destination":"D:/收到.txt"}})
        assert s.current().evaluate("new TextDecoder().decode(desktop.files.read('D:/收到.txt'))")=="后台"
        run({"target":"remote.resize","dx":-105,"dy":-68},{"wait":250})
        assert page.evaluate("studio.remote.scale")<.75
        run({"target":"remote.title","dx":42,"dy":18},{"wait":250},
            {"remote":"xp"},{"target":"note.input"},{"key":"End"},{"text":"收到"},
            {"check":{"note":"这台电脑还开着。收到"}})
        page.keyboard.press("F10")
        page.wait_for_function("window.__studioDone")
        assert not errors,errors
        print("PASS")
    finally:
        page.screenshot(path=out/"last.png")
        print(errors,flush=True)
        browser.close()
