"""Compare the live 2006/08 chat grids at desktop and film scale. No real account or files."""
from studio import FILM, Studio, sync_playwright
out=FILM/'out/studio/xp-materials/qq'
msgs=['你再不睡，明天写错了没有人能看出来。','好好好 我现在就睡','东子 凯哥 我明天就进去找你们啊','你先顾好你自己','哈哈 睡了睡了']
members=[{'id':str(i),'name':name,'avatar':(i+6)*2} for i,name in enumerate(['晨光','小雨','夜猫','阿凯','月亮','东子','飞侠','阿南'])]
group={'id':'old','name':'技术交流群','ownerId':'1','members':members,'messages':[{'from':str(i%3+1),'text':text,'time':time} for i,(text,time) in enumerate(zip(msgs,['00:41:05','00:41:09','00:41:13','00:41:15','00:42:10']))]}
profile={**members[0],'groups':[group],'seconds':True}
def start(b,scale=1):
    p=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=scale,locale='zh-CN',service_workers='block')
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack))
    x=Studio(p,['xp'],qq_accounts={'xp':profile},clocks={'xp':'2008-04-20T00:42:12'},shoot=True).current()
    q=next(f for f in x.child_frames if f.name=='story')
    x.evaluate("desktop.apps.send('qq','open',{id:'old'})")
    p.wait_for_timeout(600)
    q.evaluate('document.fonts.ready.then(()=>true)')
    return p,x,q,errors

def check(b,scale):
    p,x,q,errors=start(b,scale)
    try:
        root=q.locator('#qq-proof')
        assert root.locator('.xp-message').all_text_contents()==msgs
        x.evaluate("desktop.apps.send('qq','draft',{text:'明早见。'})")
        for year in ('2008','2006'):
            x.evaluate("y=>desktop.apps.send('role','configure',{qqVersion:y})",year)
            p.wait_for_timeout(420)
            assert root.get_attribute('data-edition')==year
            metrics=root.evaluate("""el=>['.xp-message','li p:first-child','li p:first-child span','.xp-member span:nth-child(2)',
                '.xp-heading','.qq-im-chat-send','.qq-title-text'].map(k=>{
                const e=el.querySelector(k),s=getComputedStyle(e)
                return [k,s.fontFamily,s.fontSize,Math.round(e.getBoundingClientRect().height)]
            })""")
            print(year,scale,metrics,flush=True)
            assert all(('"XP Chat"' if i==2 else '"XP UI"') in m[1] for i,m in enumerate(metrics)),metrics
            assert len(set(root.locator('.qq-im-chat-msg-list li p:first-child').evaluate_all(
                "ns=>ns.map(n=>getComputedStyle(n).color)")))==3
            assert all(m[2]=='12px' for m in metrics[:6]),metrics
            assert q.evaluate('document.fonts.check(\'12px "XP UI"\', "好好好我现在就睡")')
            assert root.locator('#chat-draft').inner_text()=='明早见。'
            box=root.bounding_box()
            assert abs(box['width']-625)<1,box
            p.screenshot(path=out/f'group-font-{year}-{scale}x.png',clip=box)
        assert not errors,errors
    finally:
        p.close()

if __name__=='__main__':
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='msedge')
        try:
            for scale in (1,2):
                check(b,scale)
        finally:
            b.close()
    print('PASS XP 2006/08 chat, names, timestamps, members, draft. 12px, desktop and filming scales.')
