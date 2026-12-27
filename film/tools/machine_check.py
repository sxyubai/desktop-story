"""Isolated same-OS machines, network, clock, windows and session tests."""
from studio import Studio, run_actions, FILM, sync_playwright


def app(f,application,verb,**data):
    return f.evaluate("([a,v,d])=>desktop.apps.send(a,v,d)",[application,verb,data])


def main():
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="msedge")
        p=b.new_page(viewport={"width":1280,"height":720},color_scheme="dark",service_workers="block",locale="zh-CN")
        p.set_default_timeout(12000)
        errors=[]
        p.on("pageerror",lambda e:errors.append(e.stack))
        accounts={"w11":dict(id="a",name="小安",contacts=[{"id":"b","name":"小白"}]),
                  "desk":dict(id="b",name="小白",contacts=[{"id":"a","name":"小安"}])}
        computers={"desk":dict(os="w11",user="小白",clock="2019-10-11T08:30:00",rate=0,theme="light"),
                   "w11":dict(os="w11",user="小安",clock="2026-12-20T20:12:00")}
        s=Studio(p,["w11","xp","desk"],computers=computers,wechat_accounts=accounts,shoot=True)
        w,x,d=s.frames.values()
        assert len({frame.evaluate("location.origin") for frame in s.frames.values()})==3
        assert d.evaluate("desktop.theme.current()")=="light" and w.evaluate("desktop.theme.current()")=="dark"
        assert d.evaluate("new Date().getFullYear()")==2019
        assert w.evaluate("new Date().getFullYear()")==2026
        assert d.evaluate("document.querySelector('iframe[name=story]').contentWindow.Date.now()===Date.now()")
        for f in (w,d):
            f.evaluate("desktop.files.write('D:/note.txt',desktop.files.machineId)")
        assert d.evaluate("new TextDecoder().decode(desktop.files.read('D:/note.txt'))")=="desk"
        for name in ("xp","desk","w11"):
            p.keyboard.press("F9")
            p.wait_for_function("n=>studio.active===n",arg=name)
        run_actions(p,[{"network":{"online":False,"latency":220,"kbps":16},"machine":"desk"},
                       {"app":"wechat","verb":"send","data":{"text":"first"}},
                       {"app":"wechat","verb":"sendFile","data":{"path":"D:/note.txt"}}],studio=s)
        p.wait_for_function("studio.network.state('desk').pending===2")
        def messages():
            return app(d,"wechat","state")["dialogs"][0]["messages"]
        assert not messages()
        s.network("desk",{"online":True})
        p.wait_for_timeout(40)
        assert not messages()
        d.wait_for_function("desktop.apps.send('wechat','state').dialogs[0].messages.length===2")
        assert [m["text"] for m in messages()]==["first","[文件] note.txt"]
        assert messages()[0]["time"]=="08:30"
        d.wait_for_function("desktop.network.pending===0")
        s.select("desk")
        run_actions(p,[{"app":"wechat"},{"app":"machine","verb":"lock"},{"check":{"phase":"locked"}}],studio=s)
        p.screenshot(path=FILM/"out/studio/machine-lock.png")
        p.keyboard.press("Enter")
        d.locator('[data-control="machine.login"]').click()
        d.wait_for_function("desktop.machine.active()")
        app(d,"machine","fail",app="wechat",kind="hang")
        d.locator('[data-control="machine.recover"]').click()
        app(d,"machine","fail",app="wechat",kind="crash")
        d.locator('[data-control="machine.relaunch"]').click()
        assert d.evaluate("desktop.windows.front()")== "wechat"
        app(d,"machine","shutdown",duration=45)
        p.wait_for_function("studio.phases.get('desk')==='off'")
        assert p.locator("#powerOn").is_visible()
        app(w,"wechat","send",text="later")
        p.wait_for_function("studio.network.state('desk').pending===1")
        assert len(messages())==2
        p.keyboard.press("Enter")
        d.wait_for_function("desktop.machine.state().phase==='login'")
        assert not p.locator("#powerOn").is_visible()
        app(d,"machine","login")
        d.wait_for_function("desktop.apps.send('wechat','state').dialogs[0].messages.length===3")
        assert messages()[-1]["text"]=="later"
        app(d,"machine","restart",duration=50,autoLogin=True)
        d.wait_for_function("desktop.machine.active()")
        assert len(messages())==3
        s.select("w11")
        run_actions(p,[{"app":"remote"},{"remote":"xp"},{"remote":"host"}],studio=s)
        s.network("xp",{"online":False})
        p.wait_for_function("!studio.remote")
        s.network("xp",{"online":True})
        p.wait_for_function("!!studio.remote")
        assert not errors,errors
        print("PASS 3 virtual PCs, F9, independent clocks, FIFO, power, lost link, crash and restore")
        b.close()


if __name__=="__main__":
    main()
