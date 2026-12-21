"""A viewer connects by role. Reordering, reopening and editing must not cross accounts."""
from studio import FILM, Studio, sync_playwright, run_actions
import json
from tempfile import TemporaryDirectory
from pathlib import Path

cast=json.loads((FILM/"stories/studio/cast-demo.json").read_text(encoding="utf-8-sig"))
computers={name:dict(c,role=name) for name,c in cast.items()}


def main():
    errors=[]
    with sync_playwright() as pw,TemporaryDirectory() as tmp:
        for attempt in (0,1):
            b=pw.chromium.launch(channel="msedge")
            p=b.new_page(viewport={"width":1280,"height":720},color_scheme="dark",locale="zh-CN",service_workers="block")
            p.set_default_timeout(12000)
            p.on("pageerror",lambda e:errors.append(e.stack))
            order=list(computers)
            if attempt:
                order.reverse()
            s=Studio(p,order,computers=computers,role_directory=Path(tmp),shoot=False)
            m,y,c=[s.frames[n] for n in ("man","yao","chen")]
            def run(*steps):
                run_actions(p,list(steps),studio=s)
            def state(f):
                return f.evaluate("desktop.role.state()")
            assert m.evaluate("desktop.files.desktop")==r"C:\Users\许满\Desktop"
            assert y.evaluate("desktop.files.desktop")==r"C:\Users\林遥\Desktop"
            assert c.evaluate("desktop.files.desktop")==r"C:\Documents and Settings\陈川\桌面"
            assert m.locator('[data-control="desktop.gpt"]').count()==1
            assert y.locator('[data-control="desktop.gpt"]').count()==0
            assert y.evaluate("desktop.qqSession.save().mailbox.name")=="林遥"
            assert c.evaluate("desktop.qqSession.save().mailbox.name")=="陈川"
            assert y.evaluate("""document.querySelector('iframe[name=story]').contentDocument
                .querySelector('[data-prop="gpt.userName"]').textContent""")=="林遥"
            if not attempt:
                try:
                    assert state(y)["theme"]=="light"
                    def menu(f,key):
                        f.locator(f'[data-control="desktop.menu.{key}"]:visible').first.click(timeout=3500)
                    m.locator('[data-control="desktop.music"]').click(button="right")
                    menu(m,"hide")
                    assert "desktop.music" in state(m)["hidden"] and "desktop.music" not in state(y)["hidden"]
                    p.mouse.click(920,350,button="right")
                    menu(m,"switch.yao")
                    p.wait_for_function("studio.active==='yao'")
                    y.evaluate("""async()=>{
                        const bytes=await (await fetch('/story/site/assets/w11_wallpaper.jpg')).arrayBuffer()
                        desktop.files.write('D:/home.jpg',new Uint8Array(bytes))
                    }""")
                    p.mouse.click(920,350,button="right")
                    menu(y,"background")
                    for key in ("item.D","item.home.jpg","ok"):
                        y.locator(f'[data-control="role.wallpaper.{key}"]').click(timeout=4000)
                    assert state(y)["wallpaper"]==r"D:\home.jpg"
                    y.evaluate("""()=>{
                        const disk=desktop.files
                        disk.rename('D:/home.jpg','coast.jpg')
                        disk.mkdir('D:/set')
                        disk.move('D:/coast.jpg','D:/set/coast.jpg')
                        disk.write('D:/home.jpg','replacement')
                    }""")
                    assert state(y)["wallpaper"]==r"D:\set\coast.jpg"
                    assert not m.evaluate("desktop.files.exists('D:/home.jpg')")
                    p.keyboard.press("F9")
                    p.wait_for_function("studio.active==='chen'")
                    p.keyboard.press("F9")
                    p.wait_for_function("studio.active==='man'")
                    p.mouse.click(920,350)
                    p.keyboard.press("F8")
                    m.wait_for_function("desktop.notifications.state().records.some(v=>v.id==='role')",timeout=3500)
                    m.evaluate("notePreference.load({normal:{x:292,y:112,width:550,height:400},full:false})")
                    run({"connect":"yao"},{"remote":"yao"},{"check":{"system":"w11"}},
                        {"file":"write","args":["D:/note.txt","属于林遥"]},
                        {"app":"wechat","verb":"draft","data":{"text":"私有草稿"}},
                        {"remote":"host"},{"shareRemote":True})
                    assert p.evaluate("studio.remote.guest")== "yao"
                    m.evaluate("desktop.apps.send('clipboard','text',{text:'远程文字'})")
                    y.wait_for_function("desktop.clipboard.read()?.text==='远程文字'")
                    # This corner is inside both the projected desktop and the host notification.
                    m.evaluate("desktop.notifications.push({title:'已保存',message:'测试通知'})")
                    p.wait_for_function("document.elementFromPoint(1010,605)===systems.get('man')",timeout=3000)
                    p.screenshot(path=FILM/"out/studio/roles-notice.png")
                    m.evaluate("desktop.apps.send('notifications','clear')")
                    p.wait_for_function("document.elementFromPoint(1010,605)===systems.get('yao')",timeout=3000)
                    assert p.evaluate("studio.sharing()")
                    p.screenshot(path=FILM/"out/studio/roles-remote.png")
                    m.locator('[data-control="remote.target"]').select_option("chen")
                    p.wait_for_function("studio.remote.guest==='chen'")
                    assert not p.evaluate("studio.sharing()")
                    assert not c.evaluate("desktop.clipboard.read()")
                    y.wait_for_function("!desktop.clipboard.read()")
                    run({"remote":"guest"},{"check":{"system":"xp"}},{"remote":"host"},
                        {"connect":"yao"},{"transfer":{"source":"yao","path":"D:/note.txt","destination":"D:/copy.txt"}})
                    assert not m.evaluate("desktop.files.exists('D:/note.txt')")
                    run({"system":"chen"},{"connect":"man"},{"remote":"guest"},{"check":{"system":"w11"}},
                        {"remote":"host"},{"app":"remote","verb":"disconnect"})
                    run({"system":"man"},{"app":"remote","verb":"disconnect"},
                        {"app":"role","verb":"configure","data":{"wallpaper":"#163862","quiet":True,
                         "icons":{"positions":[["desktop.qq",[364,96]]]}}},{"saveRole":True},
                        {"system":"yao"},{"saveRole":True},{"system":"chen"},{"saveRole":True})
                    run({"app":"role","verb":"configure","data":{"wallpaper":"#123456"}})
                    p.wait_for_timeout(900)
                    assert len(list(Path(tmp).glob("*.json")))==3
                    assert json.loads(s.role_path("chen").read_text(encoding="utf8"))["state"]["personalization"]["wallpaper"]=="#123456"
                finally:
                    print(errors)
            else:
                assert state(m)["wallpaper"]=="#163862" and state(m)["quiet"] and state(m)["theme"]=="dark"
                assert state(y)["wallpaper"]==r"D:\set\coast.jpg" and not state(y)["quiet"] and state(y)["theme"]=="light"
                assert y.evaluate("""async()=>{
                    const image=new Image()
                    image.src=document.querySelector('.zf-desk').style.backgroundImage.slice(5,-2)
                    await image.decode()
                    return image.naturalWidth>500
                }""")
                y.evaluate("desktop.files.delete('D:/set/coast.jpg')")
                assert state(y)["wallpaper"]=="system"
                assert state(c)["wallpaper"]=="#123456"
                assert "desktop.music" in state(m)["hidden"] and "desktop.music" not in state(y)["hidden"]
                assert m.evaluate("notePreference.save().normal.width")==550
                assert y.evaluate("notePreference.save().normal.width")==491
                run({"system":"man"},{"target":"desktop.note","double":True},{"wait":480})
                assert m.evaluate("desktop.snapshot().windows.find(w=>w.app==='note').box")==[292,112,550,400]
                assert state(m)["icons"]["positions"]==[["desktop.qq",[364,96]]]
                assert y.evaluate("desktop.apps.send('wechat','state').dialogs[0].draft")== "私有草稿"
                assert m.evaluate("desktop.apps.send('wechat','state').dialogs[0].draft")== ""
                assert y.evaluate("new TextDecoder().decode(desktop.files.read('D:/note.txt'))")=="属于林遥"
                assert not c.evaluate("desktop.files.exists('D:/note.txt')")
            assert not errors,errors
            b.close()
    print("PASS role data reopens in new order, Win11→Win11, XP→Win11, switch and isolation")


if __name__=="__main__":
    main()
