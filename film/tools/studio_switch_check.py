from studio import Studio, SYSTEMS, run_actions, sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge",headless=True)
    ctx=browser.new_context(no_viewport=True,color_scheme="dark",locale="zh-CN",service_workers="block")
    page=ctx.new_page()
    studio=Studio(page,SYSTEMS)
    page.evaluate("window.__recording=true")
    for name,other in [('w11','xp'),('xp','w11')]:
        assert studio.current().evaluate('desktop.snapshot().os')==name
        run_actions(page,[{'target':'task.qq'},{'wait':450},{'target':'qq.input'}],studio=studio)
        story=next(f for f in studio.current().child_frames if f.name=='story')
        assert story.evaluate('''()=>document.dispatchEvent(new KeyboardEvent("keydown",
            {key:"F8",bubbles:true,cancelable:true}))''')
        page.keyboard.press('F9')
        page.wait_for_function('n=>studio.active===n',arg=other,timeout=2500)
        assert page.evaluate('!window.__studioDone')
    page.keyboard.press('F10')
    page.wait_for_function('()=>window.__studioDone',timeout=2500)
    print('OK F9 F10')
    browser.close()
