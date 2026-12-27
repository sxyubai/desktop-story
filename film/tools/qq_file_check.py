"""End-to-end attachment tests. Only temporary Studio virtual disks are modified."""
from studio import Studio, SYSTEMS, FILM, sync_playwright, run_actions
from playwright.sync_api import Error
import json

OUT=FILM/"out/studio/qq253"
OUT.mkdir(exist_ok=True,parents=True)
PROFILES=json.loads((FILM/"stories/studio/studio-qq.json").read_text(encoding="utf-8-sig"))[1]["qqAccounts"]

def app(frame,verb,**data):
    return frame.evaluate("([v,d])=>desktop.apps.send('qq',v,d)",[verb,data])

def story(frame):
    return next(f for f in frame.child_frames if f.name=="story")

def click(frame,key):
    story(frame).locator('[data-control="'+key+'"]:visible').first.click(timeout=6500)

def reject(fn,reason):
    try:
        fn()
    except Error as e:
        assert reason in str(e),e
    else:
        raise AssertionError("Expected refusal "+reason)

def prepare(pw):
    browser=pw.chromium.launch(channel="msedge")
    page=browser.new_page(viewport={"width":1280,"height":720},color_scheme="dark",locale="zh-CN",service_workers="block")
    page.set_default_timeout(9000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e.stack))
    s=Studio(page,SYSTEMS,shoot=True,qq_accounts=PROFILES,
             clocks={"xp":"2008-10-23T20:17:00","w11":"2026-10-23T20:31:00"})
    win,xp=s.frames["w11"],s.frames["xp"]
    xp.evaluate("desktop.files.link('D:/晚安.wav','dad2008')")
    return browser,page,s,win,xp,errors

def wait_count(frame,count):
    frame.wait_for_function("n=>desktop.apps.send('qq','state').dialogs[0].messages.length>=n",arg=count)

if __name__=="__main__":
    with sync_playwright() as pw:
        browser,page,s,win,xp,errors=prepare(pw)
        src="D:/晚安.wav"
        before=xp.evaluate("desktop.files.read('D:/晚安.wav').toBase64()")
        run_actions(page,[{"app":"remote"},{"remote":"xp"},{"app":"qq"}],studio=s)
        click(xp,"qq.chooseFile")
        click(xp,"qq.pick.cancel")
        assert not app(xp,"state")["dialogs"][0]["messages"]
        click(xp,"qq.chooseFile")
        from urllib.parse import quote
        for name in ("D","晚安.wav"):
            click(xp,"qq.pick.item."+quote(name))
        click(xp,"qq.pick.send")
        refusal=app(xp,"state")["dialogs"][0]["messages"][-1]["attachment"]
        wait_count(win,1)
        app(win,"reject",id=refusal["id"])
        reject(lambda:app(win,"accept",id=refusal["id"]),"已处理")
        dest="C:/Users/许满/Downloads/晚安.wav"
        assert not win.evaluate("p=>desktop.files.exists(p)",dest)
        win.evaluate("desktop.files.write('D:/已有.wav','保留')")
        offer=app(xp,"sendFile",path=src)
        wait_count(win,2)
        xp.evaluate("desktop.files.delete('D:/晚安.wav')")
        reject(lambda:app(win,"accept",id=offer["id"],path="D:/已有.wav"),"同名")
        assert win.evaluate("new TextDecoder().decode(desktop.files.read('D:/已有.wav'))")=="保留"
        win.evaluate("desktop.apps.send('gpt','launch')")
        page.wait_for_timeout(400)
        app(win,"open",id="dad")
        page.wait_for_timeout(420)
        page.screenshot(path=OUT/"pending.png")
        assert story(win).locator('[data-control^="qq.inspect."]').count()==0
        assert not win.evaluate("p=>desktop.files.exists(p)",dest)
        download=story(win).locator('[data-control="qq.download.'+offer["uid"]+'"]')
        download.dblclick(delay=30)
        page.wait_for_timeout(450)
        assert not win.evaluate("p=>desktop.files.exists(p)",dest)
        click(win,"qq.download."+offer["uid"])
        story(win).locator('[data-control="qq.file.'+offer["uid"]+'"]').wait_for(state="visible")
        assert win.evaluate("p=>desktop.files.read(p).toBase64()",dest)==before
        card=story(win).locator('[data-control="qq.file.'+offer["uid"]+'"]')
        assert "已下载" in card.inner_text() and "GPT" not in card.inner_text()
        page.screenshot(path=OUT/"file.png")
        # Dropping on the QQ conversation list must not create a GPT draft.
        card.hover()
        page.mouse.down()
        page.mouse.move(485,245,steps=12)
        page.mouse.up()
        assert story(win).locator('[data-control="gpt.removeFile"]').count()==0
        run_actions(page,[{"target":"qq.title","dx":375,"duration":.7},{"target":"qq.file."+offer["uid"],"dragTo":"gpt","duration":.85}],studio=s)
        page.wait_for_timeout(480)
        page.screenshot(path=OUT/"drop.png")
        assert win.evaluate("desktop.apps.send('gpt','state')")==[]
        click(win,"gpt.removeFile")
        assert story(win).locator('[data-control="gpt.removeFile"]').count()==0
        app(win,"open",id="dad")
        page.wait_for_timeout(400)
        run_actions(page,[{"target":"qq.file."+offer["uid"],"dragTo":"gpt"}],studio=s)
        page.wait_for_timeout(450)
        click(win,"gpt.input")
        page.keyboard.insert_text("看看这段录音")
        click(win,"gpt.send")
        page.wait_for_timeout(500)
        history=win.evaluate("desktop.apps.send('gpt','state')")
        assert history[0]["file"]=="晚安.wav" and history[0]["text"]=="看看这段录音",history
        assert len(history)==1 and not story(win).locator('[data-control="gpt.wave.1"]').count()
        win.evaluate("desktop.apps.send('gpt','inspectAudio',{lastAttachment:true})")
        history=win.evaluate("desktop.apps.send('gpt','state')")
        assert history[-1]["result"]["seconds"]==7
        win.evaluate("desktop.apps.send('gpt','reply',{text:'录音共七秒。',cps:80})")
        win.wait_for_function("desktop.apps.send('gpt','state').at(-1).status==='done'")
        page.screenshot(path=OUT/"gpt.png")
        click(win,"gpt.audio.1")
        win.wait_for_function("desktop.clips.state()?.playing")
        click(win,"gpt.wave.1")
        assert 3.35<win.evaluate("desktop.clips.state().position")<4.6
        win.evaluate("desktop.apps.send('gpt','newChat')")
        assert win.evaluate("desktop.apps.send('gpt','state')")==[]
        assert app(win,"openFile",id=offer["id"])=="music"
        win.wait_for_function("desktop.music.state().playing")
        app(win,"reveal",id=offer["id"])
        win.wait_for_function("desktop.explorer().some(v=>v.selected==='晚安.wav')")
        # An app card exported onto the same drive must create a separate local file.
        assert win.evaluate("p=>desktop.files.read(p).toBase64()",dest)==before
        win.locator('[data-control="files.close"]:visible').first.click()
        app(win,"open",id="dad")
        page.wait_for_timeout(520)
        run_actions(page,[{"target":"qq.file."+offer["uid"],"dragTo":"desktop.grid","effect":"copy"}],studio=s)
        assert win.evaluate("""path=>{
          const f=desktop.files,p=f.desktop+'/晚安.wav'
          return f.stat(p).id!==f.stat(path).id&&f.read(p).toBase64()===f.read(path).toBase64()
        }""",dest)
        assert not errors,errors
        print("PASS attachment, duplicate/refuse, source deletion, byte equality, GPT, player, Explorer")
        browser.close()
