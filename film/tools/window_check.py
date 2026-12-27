"""Run against both real desktop shells. Save screenshots outside Git."""
from studio import FILM, SYSTEMS, Studio, sync_playwright

out = FILM / "out/studio/windows"
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(color_scheme="dark", locale="zh-CN", service_workers="block")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    studio = Studio(page, SYSTEMS)
    for name in SYSTEMS:
        frame = studio.select(name)
        page.set_default_timeout(3000)

        def click(key):
            frame.locator(f'[data-control="{key}"]').first.click()
            page.wait_for_timeout(320)

        def check(*order):
            page.wait_for_timeout(180)
            wins = frame.evaluate("desktop.snapshot().windows")
            assert [v['app'] for v in wins] == list(order), wins
            return wins

        frame.locator('[data-control="desktop.files"]').first.dblclick()
        page.wait_for_timeout(600)
        for app in ('qq','music'):
            frame.evaluate("id=>desktop.apps.send(id,'launch')",app)
            page.wait_for_timeout(320)
        wins = check('music','qq','files')
        page.screenshot(path=out/f'{name}.png')
        layout = frame.evaluate('desktop.saveLayout()')
        for key,dx,dy in [('title',65,28),('resize',35,18)]:
            box = frame.locator(f'[data-control="music.{key}"]').bounding_box()
            x,y = box['x']+40 if key=='title' else box['x']+9,box['y']+10
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=8)
            page.mouse.up()
        moved = check('music','qq','files')[0]['box']
        assert moved == [135,153,475,308], moved
        click('music.max')
        assert check('music','qq','files')[0]['box'][2]==1280
        click('music.min')
        check('qq','files')
        click('task.music')
        assert check('music','qq','files')[0]['box'][2]==1280
        click('music.max')
        # The XP client's normal title starts below y=45. Hit an exposed
        # part of each actual window, away from its system buttons.
        front,chat,_=check('music','qq','files')
        x,y,w,h=chat['box']
        mx,my,mw,mh=front['box']
        assert not (mx<=x+w*.5<mx+mw and my<=y+13<my+mh)
        page.mouse.click(x+w*.5,y+13)
        check('qq','music','files')
        page.mouse.click(mx+30,my+15)
        check('music','qq','files')
        click('task.files')
        layers = check('files','music','qq')
        assert 'music.close' not in frame.evaluate('desktop.snapshot().controls')
        page.screenshot(path=out/f'{name}-files.png')
        click('task.qq')
        check('qq','files','music')
        frame.evaluate('v=>desktop.restoreLayout(v)',layout)
        assert check('music','qq','files') == wins
        print(name,'passed',flush=True)
    for name in SYSTEMS:
        frame=studio.select(name)
        check('music','qq','files')
    assert not errors,errors
    browser.close()
