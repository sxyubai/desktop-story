"""报平安 01: 七秒. Run after ping_voice.ps1. No external requests."""
import json,sys,subprocess,random,base64,concurrent.futures,os
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile
from playwright.sync_api import sync_playwright
import audio
root=Path(__file__).resolve().parents[1]
site=root/'site'
out=root/'out/ping/v04'
out.mkdir(exist_ok=True,parents=True)
ff=str(root/'tools/bin/ffmpeg.exe')
R=48000
def load(name):
    sr,a=wavfile.read(out.parent/(name+'.wav'))
    x=signal.resample_poly(a.astype(float),320,147)
    return x/max(abs(x))
def speed(x,s):
    return np.interp(np.arange(0,len(x),s),np.arange(len(x)),x)
def wav(path,x):
    wavfile.write(path,R,(np.clip(x,-.99,.99)*32767).astype('int16'))
rng=np.random.default_rng(77)
def archive():
    # Shape the scratch father's voice phrase by phrase. Silence and radio remain independent.
    mix=rng.normal(0,.016,R*7)
    def put(a,t,v):
        i=int(R*t); n=min(len(a),len(mix)-i)
        mix[i:i+n]+=a[:n]*v
    d=load('dad')
    for i,j,t,s in [(.09,1.12,.21,1.08),(1.2,2.23,1.33,.97),(2.3,3.86,2.5,.95)]:
        put(speed(d[int(i*R):int(j*R)],s),t,.71)
    put(speed(load('off'),.86),4.55,.66)
    fm=load('fm')
    put(fm,5.48,.21)
    put(fm[int(R*1.84):],0,.074)
    z=signal.sosfilt(signal.butter(3,[210,3650],btype='bandpass',fs=R,output='sos'),mix)
    z=np.tanh(z*2.3)
    wav(out/'爸爸唱歌_2008.wav',z)
    return z
clip=archive()
def sound(events):
    audio.mix=np.zeros(R*90,dtype='f')
    g=random.Random(32)
    audio.add(signal.lfilter([.06],[1,-.96],rng.normal(size=len(audio.mix))),0,.016)
    audio.add(clip,68.5,.48)
    audio.add(clip[int(R*3):int(R*5)],76.4,.42)
    for t in [11.8,17.45,40]:
        audio.add(audio.make_qq(),t,.07)
    for t in [26.1,26.31,55.06,55.27]:
        audio.add(audio.tone(1150,.1,.05),t,.084)
    for t in [23.76,53.04]:
        u=np.arange(int(R*1.96))/R
        audio.add(np.sin(2*np.pi*(160*u+6*u*u))*np.sin(u*1.6),t,.017)
    banks={}
    for k in ['key','enter']:
        a=np.frombuffer(subprocess.check_output([ff,'-loglevel','error','-i',str(root/'assets_audio_src/take3'/(k+'.mp3')),'-ac','1','-ar','48000','-f','f32le','-']),np.float32)
        banks[k]=a[max(0,np.argmax(abs(a)>.1*max(abs(a)))-30):]/max(abs(a))
    for t,k in events:
        if k=='click': audio.add_mouse_sample(t,.15,g)
        else:
            audio.add_key_sample(t,.076,'long' if k=='enter' else 'letter',g)
            audio.add(speed(banks[k],g.uniform(.87,1.13)),t,g.uniform(.05,.083))
    a=audio.mix
    a[-9600:]*=np.linspace(1,0,9600)
    wav(out/'mix.wav',np.stack([a,a],axis=1)*1.14)
def render(index,preview=False):
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='msedge',args=['--disable-background-timer-throttling','--disable-extensions'])
        p=b.new_page(viewport={'width':2560,'height':1440},device_scale_factor=1)
        p.on('pageerror',lambda e:print(str(e),flush=True))
        p.goto((site/'index.html').as_uri()+'?t=0')
        for f in ['qq-preview/windows.js','ping/open.js']:p.add_script_tag(path=str(site/f))
        ev=p.evaluate('args=>pilot(...args)',[json.loads((site/'qq-preview/tiles.json').read_text()),json.loads((root/'stories/ping_01_qq.json').read_text(encoding='utf-8-sig')),np.abs(clip).reshape(700,-1).max(1).tolist()])
        if index==0:sound(ev); (out/'events.json').write_text(json.dumps(ev))
        c=p.context.new_cdp_session(p)
        if preview:
            from PIL import Image
            import io
            sheet=Image.new('RGB',(1440,270*6))
            indices=[1,9,15.3,19,22,28,32,37,42,47,54.9,57,59,64,70,77,84,88]
        else:
            proc=subprocess.Popen([ff,'-y','-loglevel','error','-threads','2','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-threads','3','-crf','15','-pix_fmt','yuv420p',str(out/f'chunk{index}.mp4')],stdin=subprocess.PIPE)
            indices=range(index*450,(index+1)*450)
        last=None
        for j,i in enumerate(indices):
            t=i if preview else i/30
            state=p.evaluate('t=>__setTime(t)',t)
            if last!=state:
                data=base64.b64decode(c.send('Page.captureScreenshot',{'format':'jpeg','quality':96,'optimizeForSpeed':True})['data'])
                last=state
                if j==0:
                    from PIL import Image
                    import io
                    assert Image.open(io.BytesIO(data)).size==(2560,1440)
            if preview:
                sheet.paste(Image.open(io.BytesIO(data)).resize((480,270),1),(j%3*480,j//3*270))
            else:proc.stdin.write(data)
        b.close()
        if preview:sheet.save(out/'check.jpg',quality=94)
        else:
            proc.stdin.close()
            if proc.wait():raise RuntimeError('encode failed')
            print('done',index,flush=True)
if __name__=='__main__':
    if '--check' in sys.argv:render(0,True)
    else:
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            list(pool.map(render,[int(x) for x in sys.argv[1:]] or range(6)))
        (out/'list.txt').write_text(''.join(f"file 'chunk{i}.mp4'\n" for i in range(6)))
        subprocess.run([ff,'-y','-loglevel','error','-f','concat','-safe','0','-i',str(out/'list.txt'),'-i',str(out/'mix.wav'),'-c:v','copy','-c:a','aac','-b:a','224k','-movflags','+faststart',str(out/'七秒_试拍04.mp4')],check=True)
