from studio import Studio, remember_notepad, sync_playwright, FILM
from tempfile import TemporaryDirectory
from pathlib import Path

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    path=Path(tmp)/'note.json'
    def open_page(width=1707,height=912):
        global p,f
        p=browser.new_page(viewport=dict(width=width,height=height),device_scale_factor=1.5,
                           color_scheme='dark',locale='zh-CN',service_workers='block')
        p.on('pageerror', lambda e: print(e))
        p.set_default_timeout(8000)
        remember_notepad(p,path)
        f=Studio(p,['w11']).current()
    def click(key):
        el=f.locator(f'[data-control="{key}"]').first
        el.dblclick() if key=='desktop.note' else el.click()
        p.wait_for_timeout(370)
    def box():
        r=f.evaluate('desktop.snapshot().windows[0].box')
        print(r,flush=True)
        return r
    def drag(sel,dx,dy):
        r=f.locator(sel).first.bounding_box()
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+dx,y+dy,steps=8)
        p.mouse.up()
        p.wait_for_timeout(350)
    open_page()
    click('desktop.note')
    assert box()==[273,285,491,320]
    out=FILM/'out/studio/windows'
    out.mkdir(exist_ok=True,parents=True)
    p.screenshot(path=out/'note.png')
    drag('[data-control="note.title"]',120,64)
    drag('#notepadApp [data-vec="1,1"]',90,60)
    last=box()
    assert last==[393,349,581,380]
    click('note.max')
    assert box()==[0,0,1707,864]
    click('note.max')
    assert box()==last
    click('note.close')
    click('task.note')
    assert box()==last
    click('note.close')
    assert path.exists()
    p.close()
    open_page()
    click('desktop.note')
    assert box()==last
    click('note.max')
    click('note.close')
    p.close()
    open_page(840,550)
    click('task.note')
    assert box()==[0,0,840,502]
    click('note.max')
    assert box()==[259,122,581,380]
    browser.close()
