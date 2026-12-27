"""Cross-shell application routing, live file references and explicit remote transfer."""
from studio import Studio, SYSTEMS, run_actions, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(color_scheme="dark", locale="zh-CN", service_workers="block")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    studio = Studio(page, SYSTEMS, shoot=True)
    xp, win = studio.frames["xp"], studio.frames["w11"]
    def run(*steps):
        run_actions(page, list(steps), studio=studio)
    xp.evaluate("desktop.files.link('D:/录音.WAV','dad2008')")
    ref = xp.evaluate("desktop.apps.reference(desktop.files.stat('D:/录音.WAV'))")
    assert not win.evaluate("desktop.files.exists('D:/录音.WAV')")
    assert win.evaluate("""ref=>{try{desktop.apps.lookup({ref})}catch(e){return e.message}}""",ref)=="文件属于另一台电脑"
    studio.select("w11")
    run({"app":"remote"},{"wait":500},{"remote":"xp"},
        {"app":"system","verb":"open","data":{"path":"D:/录音.WAV"},"expect":"music"},
        {"app":"music","verb":"stop"},
        {"transfer":{"source":"xp","path":"D:/录音.WAV","destination":"D:/录音.WAV"}})
    for frame in [xp,win]:
        assert frame.evaluate("desktop.files.read('D:/录音.WAV').length")==672044
    for name in SYSTEMS:
        frame=studio.select(name)
        frame.evaluate("""()=>{
          window.events=[]
          desktop.apps.subscribe(e=>events.push(e.action))
          desktop.files.write('D:/说明.TXT','测试')
        }""")
        run({"app":"music"},{"app":"music"},
            {"app":"system","verb":"open","data":{"path":"D:/录音.WAV"},"expect":"music"})
        assert frame.evaluate("desktop.snapshot().windows[0].id")=="music"
        assert frame.evaluate("desktop.music.state().count")==1
        frame.evaluate("desktop.files.rename('D:/录音.WAV','新录音.wav')")
        frame.locator('[data-control="music.reveal"]').dblclick()
        frame.wait_for_function("desktop.explorer().some(v=>v.selected==='新录音.wav')")
        assert frame.evaluate("events.includes('reveal')")
        run({"app":"music","verb":"stop"},
            {"app":"system","verb":"open","data":{"path":"D:/说明.TXT"},"expect":"note"})
        frame.wait_for_function("desktop.apps.send('note','state')?.text==='测试'")
        frame.evaluate("desktop.apps.send('text','open',{path:'D:/说明.TXT'})")
        assert frame.locator(".zf-text").inner_text()=="测试"
        frame.locator('[data-control="files.ok"]').click()
        frame.evaluate("desktop.files.delete('D:/新录音.wav')")
        assert frame.evaluate("""()=>{try{desktop.apps.send('music','reveal')}catch(e){return e.message}}""")=="文件已移除"
        print(name,"OK",flush=True)
    assert not errors,errors
    browser.close()
