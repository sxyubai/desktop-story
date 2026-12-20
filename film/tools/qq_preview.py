from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os,base64,sys
root=Path(__file__).resolve().parents[1]
src=root/'site/qq-preview'
out=root/'out/qq-preview'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True)
 p=b.new_page(viewport={'width':1920,'height':1080})
 p.on("pageerror",lambda e:print(e))
 if '--extract' in sys.argv:
  files=[next(Path(os.environ['TEMP']).glob('codex-clipboard-'+k+'*.png')) for k in ['c24406','3c889b','40c3a5','78415a','441108','1a93a8']]
  data=p.evaluate('''async urls=>{
   const pics=await Promise.all(urls.map(async url=>{let i=new Image;i.src=url;await i.decode();return i}))
   const tiles={},c=document.createElement('canvas');c.width=1800;c.height=2200
   const ctx=c.getContext('2d');let x=2,y=2,h=0
   function a(key,i,l,t,w,z){
    if(x+w>1798){x=2;y+=h+4;h=0}
    if(y+z>2200)throw Error(key)
    ctx.drawImage(pics[i],l,t,w,z,x,y,w,z);tiles[key]=[x,y,w,z];x+=w+4;h=Math.max(z,h)
   }
   a('note',0,24,15,47,54);a('buttons',0,1213,14,170,58)
   ;[44,249,446,647,885].forEach((l,i)=>a('op'+i,0,l,96,81,83))
   a('edit',0,39,766,580,58);a('qq',1,50,219,66,67)
   for(let i=0;i<5;i++)a('old'+i,1,1150,661+71*i,58,58)
   a('tabhead',2,44,19,51,51);a('tabbar',2,29,137,1010,105);a('tabctrl',2,1086,14,251,51);a('tabedit',2,53,802,300,56);a('scroll',2,912,336,42,454)
   for(let i=0;i<5;i++)a('rain'+i,2,990,659+i*55,44,44)
   a('my',3,29,65,84,86);a('sun',3,350,61,73,72);a('level',3,123,111,103,31);a('online',3,128,71,40,28);a('rail',3,26,198,50,275);a('pctrl',3,269,22,151,30);a('bottom',3,24,815,401,98)
   ;[274,348,453,560,634].forEach((v,i)=>a('p'+i,3,96,v,64,64))
   a('brand',4,10,12,61,33);a('vip',4,235,14,70,30);a('topctrl',4,1298,9,380,40);a('nav',4,11,72,62,470);a('navfoot',4,16,1026,57,161)
   a('search',4,99,75,342,45);a('mute',4,414,189,26,25)
   for(let i=0;i<9;i++)a('n'+i,4,100,154+i*96,60,60)
   a('face',4,487,193,48,48);a('self',4,1603,286,48,48)
   a('header',4,1334,79,330,40);a('gheader',5,1334,79,330,40)
   a('tools',4,485,996,431,38);a('gtools',5,485,996,431,38);a('clock',4,1615,998,36,34);a('send',4,1506,1134,149,56)
   for(let i=0;i<18;i++)a('m'+i,5,1429,306+i*48,30,30)
   a('cat',5,487,535,48,48);a('gold',4,636,189,36,58);{let [u,v]=tiles.gold;ctx.drawImage(pics[4],624,215,1,27,u,v+26,12,27)}
   a('tl',4,1487,276,30,24);a('tr',4,1564,276,36,26);a('bl',4,1487,326,26,28);a('br',4,1564,326,36,26)
   return [tiles,c.toDataURL().split(',')[1]]
  }''',['data:image/png;base64,'+base64.b64encode(f.read_bytes()).decode() for f in files])
  (src/'atlas.png').write_bytes(base64.b64decode(data[1]))
  (src/'tiles.json').write_text(json.dumps(data[0]))
 p.goto((root/'site/index.html').as_uri()+'?t=1')
 p.add_script_tag(path=str(src/'windows.js'))
 for skin in (['classic','2008'] if '--all' in sys.argv else ['2008' if '--2008' in sys.argv else 'classic']):
  archive=skin=='2008'
  target=out/skin
  target.mkdir(exist_ok=True)
  if archive:p.add_script_tag(path=str(src/'2008/skin.js'))
  for kind in ['private','group','panel','together']+([] if archive else ['nt-private','nt-group']):
   mode=kind if kind.startswith('nt') else ('xp08-' if archive else 'xp-')+kind
   dest=out if kind.startswith('nt') else target
   p.evaluate('''async ([mode,tiles])=>{
    document.querySelector('#pair-panel')?.remove()
    __setTime(mode.startsWith("nt")?1:36.96)
    if(mode.endsWith('together')){
     await qqPreview(mode.replace('together','panel'),tiles)
     const panel=document.querySelector('#qq-proof')
     panel.id='pair-panel'
     await qqPreview(mode.replace('together','private'),tiles)
     document.querySelector('#qq-proof').style.left='239px'
    }else await qqPreview(mode,tiles)
    await document.fonts.ready
   }''',[mode,json.loads((src/'tiles.json').read_text())])
   p.screenshot(path=str(dest/(kind+'.png')))
   if kind!='together':p.locator('#qq-proof').screenshot(path=str(dest/(kind+'-window.png')))
 if '--all' in sys.argv:
  p.goto(out.as_uri()+'/')
  p.set_viewport_size({'width':1440,'height':810})
  p.set_content('<body style="margin:0;font-size:0">'+''.join('<img width="720" src="'+(out/skin/(scene+'.png')).as_uri()+'">' for skin in ['classic','2008'] for scene in ['together','group']))
  p.screenshot(path=str(out/'skins.png'))
 b.close()
