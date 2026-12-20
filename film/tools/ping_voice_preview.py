"""Standalone QQNT voice UI proof. Requires mom.wav from ping_voice.ps1."""
import subprocess, json,base64
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'out/ping'
site=root/'site'
ff=str(root/'tools/bin/ffmpeg.exe')
rate,a=wavfile.read(out/'mom.wav')
a=abs(a.astype(float))
rows=json.loads((root/'stories/ping_01_qq.json').read_text(encoding='utf-8-sig'))
rows[0]['messages']=[dict(at=0,play=1,duration=len(a)/rate,voice=round(len(a)/rate),samples=[v.max()/a.max() for v in np.array_split(a,140)]),rows[0]['messages'][-1]]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge')
    p=b.new_page(viewport={'width':1920,'height':1080})
    p.goto((site/'index.html').as_uri()+'?t=0')
    p.add_script_tag(path=str(site/'qq-preview/windows.js'))
    p.evaluate("""async ([tiles,conversations])=>{
      await qqPreview('nt-private',tiles,{me:'许满',conversations})
      const root=document.querySelector('#qq-proof'),cam=document.querySelector('#camera')
      cam.replaceChildren(root);document.querySelector('#stage').replaceChildren(cam)
      root.style.cssText+=';top:0;left:0;transform:scale(1.78)'
      cam.style.transform='none'
      const mouse=document.createElement('div')
      mouse.style.cssText='position:absolute;z-index:999;top:490px;left:1035px'
      mouse.innerHTML='<svg width="29" height="36"><path stroke="black" stroke-width="2" fill="white" d="M2 2V30L9 23L15 34L20 31L14 20H24Z"/></svg>'
      cam.append(mouse)
      window.tick=t=>{
        root.renderChat('mom',t)
        mouse.style.transform='translate('+Math.round(240*Math.min(1,Math.max(0,(t-1.2)/.7)))+'px,'+Math.round(135*Math.min(1,Math.max(0,(t-1.2)/.7)))+'px) scale('+(t>=1&&t<1.12?.82:1)+')'
      }
    }""",[json.loads((site/'qq-preview/tiles.json').read_text()),rows])
    c=p.context.new_cdp_session(p)
    proc=subprocess.Popen([ff,'-y','-loglevel','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-i',str(out/'mom.wav'),'-af','adelay=1000,apad','-t','16','-c:a','aac','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p',str(out/'QQ语音校样.mp4')],stdin=subprocess.PIPE)
    for i in range(480):
        p.evaluate('t=>tick(t)',i/30)
        frame=base64.b64decode(c.send('Page.captureScreenshot',{'format':'jpeg','quality':96})['data'])
        proc.stdin.write(frame)
        if i in [0,180,470]: (out/f'voice{i}.jpg').write_bytes(frame)
    proc.stdin.close()
    assert proc.wait()==0
    b.close()
