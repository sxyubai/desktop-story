from pathlib import Path
import json
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'out/ime-preview'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    page=browser.new_page(viewport={'width':1920,'height':1080})
    page.goto((root/'site/index.html').as_uri()+'?t=36.96')
    for script in ['qq-preview/windows.js','ime-preview/classic.js']:
        page.add_script_tag(path=str(root/'site'/script))
    tiles=json.loads((root/'site/qq-preview/tiles.json').read_text())
    for name,draft,py,words in [
        ('close','同','xue','学血雪穴削薛谑靴'),
        ('qq','同','xue','学血雪穴削薛谑靴'),
        ('bie','','bie','别憋瘪蹩瞥'),
        ('qu','别','qu','去取区趣曲'),
        ('done','别去','','')]:
        page.evaluate("""async ([name,tiles,draft,pinyin,words])=>{
          let parent,caret,scale
          if(name==='close'){
            parent=document.createElement('div')
            parent.style.cssText='position:fixed;inset:0;background:white;z-index:99999'
            document.body.append(parent)
            parent.innerHTML='<div style="position:absolute;top:177px;width:100%;height:90px;background:#d8e1f8"></div><div style="position:absolute;top:38px;left:52px;width:1400px;height:108px;border:4px solid #80a1bc;padding-left:10px;font:72px/100px Microsoft YaHei"><span style="display:inline-block;height:73px;line-height:73px;vertical-align:middle;border-right:5px solid black">'+draft+'</span></div>'
            caret=parent.querySelector('span')
            caret=parent.lastChild.appendChild(document.createElement("span"));caret.style.cssText="display:inline-block;height:0;position:absolute;bottom:-4px"
            scale=3.25
          }else{
            await qqPreview('xp-private',tiles,{draft})
            parent=document.querySelector('#qq-proof')
            caret=parent.querySelector('[data-role=composition-anchor]')
            scale=2.35
          }
          const layer=classicComposition(parent,caret,{pinyin,candidates:[...words],scale})
          if(!!layer!==!!pinyin)throw Error('Composition visibility')
          if(layer&&layer.getBoundingClientRect().right>parent.getBoundingClientRect().right)throw Error('overflow')
          if(name==='close')parent.id='close-proof'
        }""",[name,tiles,draft,py,words])
        if name=='close':
            page.screenshot(path=str(out/'close.png'),clip={'x':0,'y':0,'width':1360,'height':416})
            page.evaluate("document.querySelector('#close-proof').remove()")
        else:
            page.screenshot(path=str(out/(name+'.png')))
            page.screenshot(path=str(out/(name+'-input.png')),clip={'x':395,'y':647,'width':1130,'height':336})
    browser.close()

