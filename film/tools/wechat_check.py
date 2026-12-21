"""Interactive WeChat checks, including native themes and real channel isolation."""
from studio import FILM, Studio, sync_playwright, run_actions
import json
from tempfile import TemporaryDirectory
from pathlib import Path

OUT=FILM/"out/studio"
OUT.mkdir(exist_ok=True,parents=True)
actions=json.loads((FILM/"stories/studio/wechat-preview.json").read_text(encoding="utf-8-sig"))
profiles=actions[1]["wechatAccounts"]
profiles["xp"]={"id":"yao","name":"林遥","contacts":[{"id":"man","name":"许满"}],
                "groups":[profiles["w11"]["groups"][2]]}
qq={os:dict(id=p["id"],name=p["name"],contacts=[p["contacts"][0]]) for os,p in profiles.items()}


def control(f,key):
    return f.locator('[data-control="wechat.'+key+'"]').first


def app(f,v="state",**data):
    return f.evaluate("([v,d])=>desktop.apps.send('wechat',v,d)",[v,data])


def wait(f,n,id="man"):
    f.wait_for_function("""([n,id])=>desktop.apps.send('wechat','state').dialogs
                        .find(d=>d.id===id).messages.length>=n""",arg=[n,id])


def main():
    with sync_playwright() as pw,TemporaryDirectory() as tmp:
        b=pw.chromium.launch(channel="msedge")
        page=b.new_page(viewport={"width":1280,"height":720},device_scale_factor=1.5,
                        color_scheme="dark",locale="zh-CN",service_workers="block")
        page.set_default_timeout(6000)
        errors=[]
        page.on("pageerror",lambda e:errors.append(e.stack))
        s=Studio(page,["w11","xp"],shoot=True,wechat_accounts=profiles,qq_accounts=qq)
        w,x=s.frames.values()
        run_actions(page,actions,studio=s)
        wx=w.locator('[data-app="wechat"]')
        page.wait_for_timeout(400)
        for mode,path in (("dark","dark"),("light","default")):
            w.evaluate("m=>desktop.theme.set(m)",mode)
            w.wait_for_function("s=>document.querySelector('.background').style.backgroundImage.includes('/'+s+'/')",arg=path)
            page.wait_for_timeout(380)
            wx.screenshot(path=OUT/f"wechat-{mode}.png")
            page.screenshot(path=OUT/f"wechat-desktop-{mode}.png",scale="css")
            assert w.locator(".wx-group").last.locator(".wx-face").count()==9
            assert w.locator(".wx-group").last.evaluate("el=>el.scrollHeight<=el.clientHeight+1")
            assert wx.evaluate("el=>el.scrollWidth===el.clientWidth")
        control(w,"input").fill("草稿 ABC")
        control(w,"menu").click()
        control(w,"menu.dark").click()
        assert w.evaluate("desktop.theme.current()")=="dark"
        assert control(w,"input").input_value()=="草稿 ABC"
        control(w,"emoji").click()
        control(w,"emoji.0").click()
        control(w,"send").click()
        wait(x,1)
        assert app(x)["dialogs"][0]["messages"][0]["text"]=="草稿 ABC😊"
        assert not x.evaluate("desktop.apps.send('qq','state').dialogs[0].messages.length")
        control(w,"history").click()
        control(w,"historySearch").fill("草稿")
        assert w.locator(".wx-thread article").count()==1
        control(w,"historyClose").click()
        control(w,"contacts").click()
        control(w,"search").fill("周末摄影")
        control(w,"chat.club").click()
        control(w,"members").click()
        assert w.locator(".wx-members .wx-face").count()==9
        control(w,"input").fill("一起去")
        control(w,"input").press("Enter")
        wait(x,2,"club")
        app(w,"open",id="yao")
        control(w,"scissors").click()
        page.mouse.move(20,40)
        page.mouse.down()
        page.mouse.move(140,130,steps=6)
        page.mouse.up()
        control(w,"pick.send").click()
        wait(x,2)
        shot=app(x)["dialogs"][0]["messages"][-1]
        assert shot["attachment"]["type"]=="image"
        s.select("xp")
        app(x,"launch")
        control(x,"accept."+shot["uid"]).click()
        path=app(x,"media",id=shot["attachment"]["id"])["path"]
        assert x.evaluate("p=>desktop.files.read(p).toBase64()",path)==w.evaluate("desktop.files.read('D:/截图/截图 001.png').toBase64()")
        x.evaluate("desktop.files.write('D:/笔记.txt','内容')")
        x.evaluate("desktop.apps.send('clipboard','copy',{paths:['D:/笔记.txt']})")
        control(x,"input").press("Control+v")
        control(x,"pick.send").click()
        count=len(profiles["w11"]["contacts"][0]["messages"])+3
        wait(w,count,"yao")
        page.screenshot(path=OUT/"wechat-xp.png",scale="css")
        s.select("w11")
        m=app(w)["dialogs"][0]["messages"][-1]
        control(w,"accept."+m["uid"]).click()
        assert w.evaluate("new TextDecoder().decode(desktop.files.read('C:/Users/许满/Downloads/笔记.txt'))")=="内容"
        w.evaluate("desktop.files.link('D:/sample.wav','dad2008')")
        app(w,"sendVoice",path="D:/sample.wav")
        wait(x,4)
        s.select("xp")
        voice=app(x)["dialogs"][0]["messages"][-1]
        control(x,"voice."+voice["uid"]).click()
        x.wait_for_function("desktop.clips.state()?.playing")
        x.evaluate("desktop.clips.stop()")
        s.select("w11")
        control(w,"pin").click()
        w.evaluate("desktop.apps.send('web','launch')")
        assert w.evaluate("desktop.snapshot().windows[0].app==='wechat' && desktop.windows.front()==='web'")
        control(w,"pin").click()
        w.evaluate("desktop.windows.close('web')")
        control(w,"input").fill("存档草稿")
        s.disk_snapshot("test",directory=Path(tmp),frame=w,session=True)
        app(w,"draft",text="改动")
        w.evaluate("desktop.theme.set('light')")
        s.disk_snapshot("test",directory=Path(tmp),frame=w,load=True,session=True)
        assert control(w,"input").input_value()=="存档草稿" and w.evaluate("desktop.theme.current()")=="dark"
        control(w,"min").click()
        app(w,"incoming",**{"from":"yao","text":"隐藏时到达的新消息"})
        w.locator('[data-control="task.wechat"]').click()
        w.wait_for_function("()=>{const t=document.querySelector('.wx-thread');return t.clientHeight&&t.scrollHeight-t.scrollTop-t.clientHeight<2}")
        control(w,"max").click()
        control(w,"max").click()
        assert wx.bounding_box()["width"]==822
        assert not errors,errors
        b.close()
        print("OK WeChat, dual themes, group, history, snip, files, voice, pin, save/load")


if __name__=="__main__":
    main()
