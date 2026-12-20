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
        page.keyboard.press('F8')
        page.wait_for_function('n=>studio.active===n',arg=other,timeout=2500)
    page.keyboard.press('F9')
    page.wait_for_function('()=>window.__studioDone',timeout=2500)
    print('OK F8 F9')
    browser.close()
