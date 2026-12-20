"""Check pilot DOM at each frame, then decode the encoded video."""
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from scipy.io import wavfile
import numpy as np
root=Path(__file__).resolve().parents[1]
site=root/'site'
out=root/'out/ping/unified'
ff=str(root/'tools/bin/ffmpeg.exe')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge')
    p=b.new_page(viewport={'width':2560,'height':1440},device_scale_factor=1)
    p.goto((site/'桌面预览.html').as_uri()+'?driver')
    events=p.evaluate('()=>bootDesktop(undefined,true)')
    assert [at for at,kind in events if kind in ('recording','replay')]==[68.5,76.4]
    assert [at for at,kind in events if kind=='scan']==[23.76,53.04]
    info=p.evaluate("""()=>{
      let ime=document.querySelector('#ime-modern'),visible=0,cut=[],errors=[]
      let prev,peak=0,streamEnd,still=0
      const rows=[...document.querySelectorAll('[data-conversation]')]
      if(rows.map(n=>n.dataset.conversation).join(',')!=='mom,yao')throw Error('unexpected QQ rows')
      for(let i=0;i<2700;i++){
        __setTime(i/30)
        const m=new DOMMatrix(document.querySelector('#camera').style.transform)
        if(prev){
          let delta=0
          for(let x of [0,1920])for(let y of [0,1080])
            delta=Math.max(delta,Math.hypot(m.e-prev.e+x*(m.a-prev.a),m.f-prev.f+y*(m.d-prev.d)))
          if(delta<.001)still++
          peak=Math.max(peak,delta)
        }
        prev=m
        if(i%3===0)for(const el of document.querySelectorAll('[data-kind=text]')){
          const b=el.getBoundingClientRect(),l=el.firstChild.getBoundingClientRect()
          if(!b.width)continue
          if(Math.abs((b.top+b.bottom-l.top-l.bottom)/2)>1||Math.abs(b.left+b.right-l.left-l.right)>2||l.width>b.width)errors.push(i)
        }
        if(i===390&&!rows[0].innerText.includes('十点半'))errors.push(i)
        if(i===540&&(!rows[1].innerText.includes('明早自己搬')||rows[1].offsetTop!==3))errors.push(i)
        if(i>2350&&!streamEnd&&document.body.innerText.includes('还是后来截短。'))streamEnd=i/30
        if(ime.style.display==='block'){
          visible++
          let r=ime.getBoundingClientRect()
          if(r.top<0||r.left<0||r.right>2560||r.bottom>1440)cut.push(i)
          if(!ime.querySelector('.sel')||ime.innerText.includes('undefined'))errors.push(i)
        }
      }
      const expected=JSON.stringify(desktop.snapshot())
      const end=desktop.snapshot()
      if(end.thread[1]!=='我爸停的地方，是不是剪掉了一截？'||!end.attached||end.width!==931||
         end.gpt!=='我当时以为他明天还会接着唱。'||end.messages.yao.length!==5)errors.push('end')
      for(const t of [57.5,13,68.35,0,2699/30])__setTime(t)
      if(JSON.stringify(desktop.snapshot())!==expected)errors.push('seek')
      return {visible,cut,errors,peak,still,streamEnd}
    }""")
    print(info)
    assert info['peak']<12 and info['streamEnd']<79.6 and not info['errors'] and not info['cut']
    b.close()
movie=out/'七秒_引擎测试.mp4'
if movie.exists():
    args=[ff,'-v','error','-xerror','-i',str(movie)]
    data=subprocess.check_output(args+['-vf','scale=160:90','-pix_fmt','gray','-f','rawvideo','-'])
    frames=np.frombuffer(data,np.uint8).reshape(-1,90,160)
    print(len(frames),'frames. Darkest frame mean:',frames.mean(axis=(1,2)).min())
    assert len(frames)==2700 and frames.mean(axis=(1,2)).min()>8
    pcm=np.frombuffer(subprocess.check_output(args+['-vn','-f','f32le','-']),np.float32).reshape(-1,2)
    print('audio seconds',len(pcm)/48000,'peak',abs(pcm).max())
    sr,x=wavfile.read(out/'爸爸唱歌_2008.wav')
    assert len(x)==7*sr
    for start,lo,hi in [(68.5,0,7),(76.4,3,5)]:
        n=int(sr*start)
        corr=np.corrcoef(pcm[n:n+sr*(hi-lo),0],x[lo*sr:hi*sr])[0,1]
        print(start,'s correlation',corr)
        assert corr>.93
    assert not info['cut'] and not info['errors']
