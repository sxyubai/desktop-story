"""Render three browser states inside the existing film stage, using local assets only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, base64, json, argparse

film = Path(__file__).resolve().parents[1]
src = film / 'site/browser-preview'
out = film / 'out/browser-preview'
out.mkdir(exist_ok=True, parents=True)

def extract(page):
    refs = [next(Path(os.environ['TEMP']).glob(f'codex-clipboard-{key}*.png'))
            for key in ('011fbf91','984e3a52','ad035723')]
    urls = ['data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode() for path in refs]
    tiles, atlas = page.evaluate("""async urls=>{
      const imgs=await Promise.all(urls.map(async u=>{let im=new Image();im.src=u;await im.decode();return im}))
      const c=document.createElement('canvas');c.width=2560;c.height=4400
      const g=c.getContext('2d'), tiles={}
      let x=0,y=0,h=0
      function tile(name,i,l,t,w,z){
        if(x+w>2560){x=0;y+=h+3;h=0}
        if(y+z>4400)throw Error(name)
        tiles[name]=[x,y,w,z];g.drawImage(imgs[i],l,t,w,z,x,y,w,z)
        x+=w+3;h=Math.max(z,h)
      }
      // Four exposed parts of the landscape. The suggestion panel is live HTML.
      tile('sky',1,63,111,2491,188)
      tile('west',1,63,299,515,733)
      tile('east',1,2040,299,514,733)
      tile('field',1,63,1032,2491,330)
      tile('back',1,0,0,111,59);tile('backOn',2,0,0,111,59)
      tile('tools',2,1737,6,210,45);tile('avatar',1,2085,12,36,36)
      tile('controls',1,2130,0,430,58);tile('magnify',1,122,14,32,32)
      tile('lock',2,122,14,32,32);tile('star',2,1687,15,32,32)
      tile('bookmarkMenu',1,72,62,61,43);tile('folder',1,142,68,32,32)
      tile('tabs',1,0,69,60,207);tile('tabsOn',2,0,69,60,207)
      tile('find',1,1965,311,45,45);tile('recent',1,588,398,29,30)
      tile('trend',1,1343,439,36,32);tile('ms',2,116,112,36,36)
      tile('plus',2,307,98,62,62);tile('inputTools',2,1476,105,148,46)
      tile('nav',2,309,184,850,57);tile('account',2,2251,98,230,68)
      tile('related',2,1450,433,44,41);tile('logo',2,301,358,45,45)
      tile('logos',2,300,274,107,48);tile('scroll',2,2532,62,22,1298)
      tile('ie',0,28,14,31,31);tile('ieCtrl',0,1109,10,113,38)
      tile('flag',0,1162,55,60,32);tile('ieTools',0,208,91,489,57)
      tile('go',0,1099,153,123,34);tile('favicon',0,112,156,29,27)
      tile('xpScroll',0,1198,191,26,937);tile('status',0,29,1134,1193,33)
      tile('profile',0,130,478,64,64)
      return [tiles,c.toDataURL().split(',')[1]]
    }""", urls)
    (src/'atlas.png').write_bytes(base64.b64decode(atlas))
    (src/'tiles.json').write_text(json.dumps(tiles,indent=1))

parser=argparse.ArgumentParser()
parser.add_argument('--extract',action='store_true')
parser.add_argument('--bookmarks',type=Path,default=film/'stories/gu-bei.bookmarks.json')
parser.add_argument('--examples',action='store_true')
args=parser.parse_args()
folders=json.loads(args.bookmarks.read_text(encoding='utf-8-sig'))
if not isinstance(folders,list) or not all(isinstance(x,str) and x.strip() for x in folders):
    parser.error('Expected a JSON array of folder names')
tiles=json.loads((src/'tiles.json').read_text()) if not args.extract else None
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    page=browser.new_page(viewport={'width':1920,'height':1080})
    if args.extract:
        extract(page)
        tiles=json.loads((src/'tiles.json').read_text())
    page.goto((film/'site/index.html').as_uri()+'?t=1')
    page.add_script_tag(path=str(src/'windows.js'))
    for mode in ['ie-space','edge-home','edge-results']:
        page.evaluate("""async ([mode,tiles,bookmarks])=>{
          __setTime(mode==='ie-space'?36.96:1)
          await browserPreview(mode,tiles,{bookmarks})
          await document.fonts.ready
        }""",[mode,tiles,folders])
        assert '验证你的身份' not in page.locator('#browser-proof').inner_text()
        if mode.startswith('edge'):
            assert page.locator('[data-role=profile]').count()==1
            page.screenshot(path=str(out/(mode+'-toolbar.png')),clip={'x':1335,'y':0,'width':585,'height':46})
        page.screenshot(path=str(out/(mode+'.png')))
        page.locator('#browser-proof').screenshot(path=str(out/(mode+'-window.png')))
    if args.examples:
        for key,items in [('short',folders[:3]),('more',folders+['邮箱','网盘','出行']),('empty',[]),('overflow',['收藏目录'+str(i) for i in range(40)])]:
            page.evaluate("([t,bookmarks])=>browserPreview('edge-home',t,{bookmarks})",[tiles,items])
            page.screenshot(path=str(out/('favorites-'+key+'.png')),clip={'x':0,'y':45,'width':1920,'height':37})
    page.goto((out/'edge-home.png').as_uri())
    page.screenshot(path=str(out/'favorites.png'),clip={'x':0,'y':0,'width':1920,'height':82})
    browser.close()

