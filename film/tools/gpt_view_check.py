"""Exercise both local chat layouts in the production Studio, using only virtual files."""
from pathlib import Path
import json

from asset_bridge import write_asset
from studio import FILM, Studio, sync_playwright


OUT=FILM/"out/studio/gpt-screen"
OUT.mkdir(exist_ok=True,parents=True)


def check(p):
    p.set_default_timeout(12000)
    errors=[]
    p.on("pageerror",lambda exc:errors.append(exc.stack))
    studio=Studio(p,["w11"],shoot=True)
    w=studio.frames["w11"]
    f=next(child for child in w.child_frames if child.name=="story")
    def g(op,**data):
        return w.evaluate("([op,data])=>desktop.apps.send('gpt',op,data)",[op,data])
    def key(control):
        return f.locator('[data-control="gpt.'+control+'"]')
    def snap(name):
        p.wait_for_timeout(350)
        f.locator("#gpt-window").screenshot(path=OUT/(name+".png"))
    def done():
        w.wait_for_function("desktop.apps.send('gpt','state').at(-1)?.status==='done'")
    def attach(path):
        w.evaluate("path=>desktop.apps.send('clipboard','copy',{paths:[path]})",path)
        key('input').click()
        p.keyboard.press("Control+v")
    def geometry():
        return f.evaluate("""()=>{const box=s=>{
          const n=document.querySelector(s),r=n.getBoundingClientRect(),w=document.querySelector('#gpt-window').getBoundingClientRect()
          return [r.x-w.x,r.y-w.y,r.width,r.height].map(Math.round)
        };return Object.fromEntries(['#gpt-window','.gpt-side','.gpt-thread','.gpt-turn','.gpt-compose','.gpt-native','.gpt-top'].map(k=>[k,box(k)]))}""")
    assert g("appearance")=="codex"
    g("appearance",mode="chatgpt")
    f.locator('.gptw-title').dispatch_event('click')
    assert g("appearance")=="codex"
    g("appearance",mode="chatgpt")
    g("launch")
    p.wait_for_timeout(420)
    g("newChat")
    snap("chatgpt-start")
    assert f.locator('.gpt-welcome').is_visible()
    # The effort selector belongs to the Codex shell, matching the reference.
    assert not f.locator('.gpt-engine').is_visible()
    # Conversation rows expose the reference context menu. Only delete mutates state.
    row=f.locator('[data-control="gpt.chat.1"]')
    row.click(button='right')
    assert w.locator('[data-control="gpt-chat.menu.delete"]').is_visible()
    w.locator('[data-control="gpt-chat.menu.delete"]').click()
    assert not f.locator('[data-control="gpt.chat.1"]').count()
    w.evaluate("desktop.files.link('D:/试音.wav','dad2008')")
    attach("D:/试音.wav")
    assert key('removeFile').count()==1
    key('input').fill('最后一句话说完，录音还在继续吗？')
    snap('chatgpt-draft')
    key('send').click()
    assert [m['role'] for m in g('state')]==['user']
    assert not key('wave.1').count() and not w.evaluate('desktop.clips.state()')
    reply="**说话声停下时，录音还在继续。**\n\n仔细听，后面还有一小段背景声。至于这份文件为什么到这里就停了，仅凭这一段还判断不了。"
    g("reply",text=reply,cps=600,delayMs=150)
    done()
    snap('chatgpt-thread')
    key('copy.1').click()
    assert w.evaluate("desktop.clipboard.read().text")==reply
    key('input').fill('我还没说完')
    key('new').click()
    key('chat.6').click()
    assert key('input').inner_text()=='我还没说完'
    assert f.locator(".gpt-sent-files .gpt-file-label").first.inner_text().startswith("试音.wav")
    key('collapse').click()
    assert not f.locator('.gpt-side').is_visible()
    key('expand').click()
    f.locator('.gpt-find').click()
    key('filter').fill("背景声")
    assert f.locator('.gpt-recent .gpt-side-item').count()==1
    p.keyboard.press("Escape")
    assert not key('filter').is_visible()
    key('new').click()
    key("min").click()
    p.wait_for_timeout(400)
    p.mouse.click(1050,450,button="right")
    w.locator('[data-control="desktop.menu.gptMode"]').click()
    assert g('appearance')=='codex'
    g("launch")
    p.wait_for_timeout(350)
    g("rename",title="核对毕业照")
    g("ask",text="请看看照片下面的小字。")
    g("reply",text="我先查看原图，确认要印的字有没有被裁掉。",cps=400)
    done()
    write_asset(w,(FILM/"site/ping/class.png").read_bytes(),'D:/毕业照.png')
    g('activity',text='已查看 1 张图像',path='D:/毕业照.png')
    g("reply",text="照片下沿能看到校名和照相馆的电话。最右边的黑线在白边上，裁的时候要避开最后一个数字。",cps=400)
    done()
    attach("D:/毕业照.png")
    g("ask",text="把号码也留着。")
    g("reply",text="好，我会保留照片下方的整行字。等你确认校样以后，再交给店里。",cps=400)
    done()
    g('activity',text='已编辑一个文件')
    g("reply",text="校样放好了。",delayMs=32000)
    assert f.locator('.gpt-progress').is_visible()
    assert f.locator('.gpt-image img').count()==1
    assert len(f.locator('[data-reply-time]').last.get_attribute('data-reply-time'))==5
    waiting=w.evaluate("desktop.gptSession.save()")
    assert not any(m['role']=='assistant' and not m['text'] for _,c in waiting['chats'] for m in c['history'])
    snap("codex-window")
    report={'window':geometry()}
    key('max').click()
    snap("codex-max")
    report['max']=geometry()
    for name,record in report.items():
        print(name,record,flush=True)
        assert abs(record['.gpt-side'][2]-388)<=2
        assert abs(record['.gpt-turn'][2]-1104)<=2
        assert abs(record['.gpt-compose'][2]-1104)<=2
        assert abs(record['.gpt-compose'][3]-147)<=2
        assert record['.gpt-native'][0]<35
    # The virtual Windows taskbar is 48px. Reuse the actual dock path to test a 72px taskbar too.
    w.evaluate("desktop.story.dock('gpt',{x:0,y:0,width:2560,height:1368})")
    snap('codex-2560x1368')
    report['reference']=geometry()
    assert report['reference']['#gpt-window'][2:]==[2560,1368]
    w.evaluate("desktop.story.dock('gpt',null)")
    key("send").click()
    assert not f.locator('.gpt-progress').is_visible()
    assert g('state')[-1]['role']=='activity'
    key("panel").click()
    assert not f.locator('.gpt-side').is_visible()
    key("panel").click()
    key("max").click()
    key("input").fill("保留这个草稿")
    g("reply",text="标题\n\n"+("请核对最后一行的数字。\n\n"*24),cps=125)
    f.wait_for_function("document.querySelector('#gpt-thread').scrollTop>150")
    f.locator('#gpt-thread').evaluate("n=>n.scrollTop=0")
    done()
    assert f.locator("#gpt-thread").evaluate("n=>n.scrollTop")==0
    saved=w.evaluate("desktop.gptSession.save()")
    g("appearance",mode="chatgpt")
    g("newChat")
    w.evaluate("data=>desktop.gptSession.load(data)",saved)
    assert g('appearance')=="codex" and key('input').inner_text()=="保留这个草稿"
    assert f.locator('.gpt-log-image img').count()==1
    g("appearance",mode="chatgpt")
    assert not f.locator('.gpt-activity').first.is_visible()
    g("appearance",mode="codex")
    assert f.locator('.gpt-activity').first.is_visible()
    g("appearance",mode="chatgpt")
    key('input').fill("一二三四五六七八九十"*76)
    assert f.locator('.gpt-input').evaluate("n=>n.scrollHeight>n.clientHeight")
    key('new').click()
    g("ask",text="请列两项")
    g("reply",text="## 核查\n- **人数**\n- `张数`\n\n<img src=x onerror=alert(1)>",cps=500)
    done()
    assert f.locator('.gpt-answer li').count()==2 and f.locator('.gpt-answer img').count()==0
    # Output cards remain connected to the virtual disk. A video card opens the
    # local viewer and an artifact row reveals the same file in Explorer.
    demo=FILM/'assets_media/reference/demo_08.mp4'
    if demo.is_file():
        w.evaluate("desktop.files.mkdir('D:/核对')")
        write_asset(w,demo.read_bytes(),'D:/核对/demo_08.mp4')
        w.evaluate("desktop.files.write('D:/核对/timeline.js','// test output')")
        g('appearance',mode='codex')
        g('output',path='D:/核对/demo_08.mp4',detail='MP4 视频 · 15 秒',artifacts=[{'path':'D:/核对/timeline.js','detail':'JavaScript'}])
        card=f.locator('[data-control="gpt.output.demo_08.mp4"]')
        assert card.count()==1
        assert card.is_visible()
        card.click()
        w.wait_for_function("""()=>{const v=desktop.apps.send('video','state')
            return v.name==='demo_08.mp4' && Math.abs(v.duration-15)<0.05}""")
        assert w.locator('[data-app="video"] video').is_visible()
        w.locator('[data-control="video.play"]').click()
        w.wait_for_function("""()=>{const v=desktop.apps.send('video','state')
            return v.playing && v.seconds>0.25}""")
        w.locator('[data-control="video.pause"]').click()
        w.locator('[data-control="video.close"]').click()
        key('artifact.timeline.js').click()
        w.wait_for_function("()=>desktop.explorer().some(v=>v.selected==='timeline.js')")
        print('PASS Codex output → 15s video playback, artifact → Explorer selection',flush=True)
    assert not errors,errors
    (OUT/'geometry.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print("PASS ChatGPT + Codex, image, attachment, text, stop, scroll, restore, exact reference sizes")


if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="msedge")
        try:
            check(b.new_page(viewport={"width":2560,"height":1440},color_scheme="dark",locale="zh-CN",service_workers="block"))
        finally:
            b.close()
