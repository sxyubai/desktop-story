from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os,base64,json,subprocess,numpy as np,concurrent.futures,time,random
from PIL import Image
root=Path(__file__).resolve().parents[1]
site=root/'site'
out=root/'out/take3'
frames=out/'frames'
frames.mkdir(exist_ok=True,parents=True)
ff=str(root/'tools/bin/ffmpeg.exe')
rhythm=[.94,1.06,.98,.96,1.04,1,.96,1.09,.97,1.02,.96,.94,.92,1.06]
def render(bounds):
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--disable-background-timer-throttling'])
  p=b.new_page(viewport={'width':1920,'height':1080})
  p.goto((site/'index.html').as_uri()+'?t=1')
  if '--extract' in sys.argv:
   ref=next(Path(os.environ['TEMP']).glob('codex-clipboard-ac0f6789*.png'))
   for key,r in dict(menu=[0,0,466,54],buttons=[2334,0,226,54],sidebar=[0,55,389,360],actions=[2390,68,154,40]).items():
    data=p.evaluate("""async ([src,x,y,w,h])=>{let a=new Image();a.src=src;await a.decode();let c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(a,x,y,w,h,0,0,w,h);return c.toDataURL().split(',')[1]}""",['data:image/png;base64,'+base64.b64encode(ref.read_bytes()).decode(),*r])
    (site/'take3'/(key+'.png')).write_bytes(base64.b64decode(data))
  for f in ['qq-preview/windows.js','take3/live.js']:p.add_script_tag(path=str(site/f))
  p.evaluate('r=>window.rhythm=r',rhythm)
  p.evaluate('tiles=>take3(tiles)',json.loads((site/'qq-preview/tiles.json').read_text()))
  c=p.context.new_cdp_session(p)
  for i in bounds:
   p.evaluate('t=>__setTime(t)',i/25)
   a=c.send('Page.captureScreenshot',{'format':'jpeg','quality':97,'optimizeForSpeed':True})
   (frames/f'{i:04}.jpg').write_bytes(base64.b64decode(a['data']))
  b.close()
def sheet(indices,name):
 a=Image.new('RGB',(1440,270*((len(indices)+2)//3)))
 for j,i in enumerate(indices):a.paste(Image.open(frames/f'{i:04}.jpg').resize((480,270),1),(j%3*480,j//3*270))
 a.save(out/name)
def sound():
 import audio
 rng=np.random.default_rng(14)
 def load(key):
  raw=subprocess.check_output([ff,'-loglevel','error','-i',str(root/'assets_audio_src/take3'/(key+'.mp3')),'-ac','1','-ar','48000','-f','f32le','-'])
  a=np.frombuffer(raw,np.float32);return a[np.argmax(abs(a)>.1*abs(a).max())-30:]/abs(a).max()
 key,enter=map(load,['key','enter'])
 orig=audio.add_key_sample
 def soft(t,gain,kind,bank):
  orig(t,gain*.105,kind,bank)
  a=enter if kind=='long' else key
  speed=rng.uniform(.85,1.17)
  audio.add(np.interp(np.arange(0,len(a),speed),np.arange(len(a)),a),t,gain*rng.uniform(.115,.17))
 audio.add_key_sample=soft
 data=json.loads((root/'out/compiled/sfx_events.json').read_text(encoding='utf8'))
 beats=json.loads((root/'stories/ep01_first60.json').read_text(encoding='utf8'))['beats']
 for beat,k in zip([v for v in beats if v['act']=='ime'],rhythm):
  for e in data['events']:
   if e.get('tag','').startswith(('ime:','ime_legacy:')) and beat['at']<=e['at']<beat['selectAt']:
    e['at']=round(beat['at']+(e['at']-beat['at'])*k,4)
 for e in data['events']:
  e['gain']=e.get('gain',1)*dict(mouse=.55,qq_msg=.68,glitch=.5,boot=.75).get(e['kind'],1)
 (out/'events.json').write_text(json.dumps(data),encoding='utf8')
 audio.main(str(out/'events.json'),str(out/'mix.wav'))
if __name__=='__main__':
 idx=[100,163,178,252,413,513,559,690,783,834,861,890,955,1043,1324,1337,1353,1426]
 if '--full' in sys.argv:
  sound()
  with concurrent.futures.ProcessPoolExecutor(4) as pool:
   for i in pool.map(render,[range(j,j+75) for j in range(0,1500,75)]):print('75 frames',flush=True)
  subprocess.run([ff,'-y','-loglevel','error','-framerate','25','-i',str(frames/'%04d.jpg'),'-i',str(out/'mix.wav'),'-c:v','libx264','-crf','14','-preset','fast','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',str(out/'YouThere-60.mp4')],check=True)
 else:
  sound();render(idx)
 sheet(idx,'review.jpg')
