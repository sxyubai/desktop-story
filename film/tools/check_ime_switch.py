from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'out/ime-preview'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge')
    p=b.new_page(viewport={'width':1920,'height':1080})
    p.on('pageerror',lambda e:print(e))
    for mode in ['legacy','classic','story']:
        p.goto((root/'site/index.html').as_uri()+'?t=1&xpIme='+mode)
        if mode=='story':
            p.evaluate("TL.ime.find(i=>i.target==='xpqq').scheme='classic'")
        for t in [53.45,54.1,54.6,53.45]:
            p.evaluate('t=>__setTime(t)',t)
            classic=mode=='classic' or mode=='story' and t<53.84
            assert p.locator('.classic-composition').is_visible()==(classic and t<54.35)
            assert p.locator('#ime-legacy-cand').is_visible()==(not classic and t<54.35)
            assert p.locator('#ime-legacy-state').is_visible()!=classic
            if t==54.6:assert p.locator('#qqc-input').inner_text()=='别去'
            if t==54.1 and mode!='story':
                r=p.locator('#qqc-input').bounding_box()
                print(mode,r)
                p.screenshot(path=str(out/(mode+'-live.png')),clip={'x':max(0,r['x']-5),'y':r['y']-54,'width':min(r['width']+10,1240),'height':280})
    b.close()
