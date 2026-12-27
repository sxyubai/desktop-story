"""B batch: real controls in both shells at two viewports, including the remote guest."""
from qq_file_check import OUT,app,story,click,sync_playwright
from studio import FILM,Studio,SYSTEMS,run_actions
import json

with sync_playwright() as pw:
    profiles=json.loads((FILM/"stories/studio/studio-qq-group.json").read_text(encoding="utf-8-sig"))[1]["qqAccounts"]
    profiles["w11"]["contacts"] += [dict(id="test"+str(i),name="测试会话"+str(i)) for i in range(15)]
    browser=pw.chromium.launch(channel="msedge")
    page=browser.new_page(viewport={"width":1280,"height":720},locale="zh-CN",color_scheme="dark",service_workers="block")
    page.set_default_timeout(6000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e.stack))
    s=Studio(page,SYSTEMS,shoot=True,qq_accounts=profiles)
    win,xp=s.frames["w11"],s.frames["xp"]
    def snap(label):
        page.wait_for_timeout(380)
        page.screenshot(path=OUT/(label+'.png'))
    def item(f,key):
        return story(f).locator('[data-control="'+key+'"]').first
    app(win,"open",id="dad")
    snap("nt-private")
    search=item(win,"qq.search")
    search.fill("相馆")
    assert not item(win,"chat.dad").is_visible()
    item(win,"chat.family").click(button="right")
    win.locator('[data-control="chat.family.pin"]:visible').click()
    search.fill("")
    assert item(win,"chat.family").evaluate("el=>el.style.top")=="3px"
    click(win,"chat.family")
    assert app(win,"state")["selected"]=="family"
    app(win,"incoming",groupId="family",text="柜台还有几张照片。",**{"from":"mom"})
    msg=app(win,"send",text="我来收。")
    snap("nt-group")
    story(win).get_by_text("我来收。",exact=True).last.click(button="right")
    click(win,"qq.recall."+msg)
    assert app(win,"state")["dialogs"][-1]["messages"][-1]["withdrawn"]
    app(win,"contact",id="new",name="林老师")
    app(win,"incoming",text="下午见。",**{"from":"new"})
    click(win,"chat.new")
    app(win,"contact",id="new",name="林老师（相馆）")
    app(win,"contact",id="new",remove=True)
    assert not item(win,"chat.new").is_visible()
    app(win,"contact",id="new",name="林老师")
    assert app(win,"state")["dialogs"][-1]["messages"][0]["text"]=="下午见。"
    app(win,"clear",id="new")
    assert not app(win,"state")["dialogs"][-1]["messages"]
    app(win,"open",id="family")
    run_actions(page,[{"app":"remote"},{"remote":"xp"},{"app":"qq","verb":"open","data":{"id":"man"}}],studio=s)
    snap("remote-private")
    click(xp,"qq.friends")
    snap("remote-friends")
    click(xp,"friends.group.groups")
    assert not item(xp,"chat.family").is_visible()
    click(xp,"friends.group.groups")
    item(xp,"chat.family").dblclick()
    assert app(xp,"state")["selected"]=="family"
    app(xp,"send",text="已经收起来了。")
    snap("remote-group")
    offers=[]
    for name in ["相馆招募简章（2026年秋季校园招聘）.docx","相馆工作安排.docx"]:
        xp.evaluate("p=>desktop.files.write(p,'document fixture')","D:/"+name)
        offer=app(xp,"sendFile",path="D:/"+name)
        offers.append(offer["uid"])
    s.select("w11")
    app(win,"open",id="family")
    click(win,"qq.download."+offer["uid"])
    item(win,"qq.file."+offer["uid"]).wait_for(state="visible")
    snap("nt-group-files")
    cards=story(win).locator('[data-kind="file"]:visible')
    assert cards.count()==2
    first,second=[cards.nth(i).bounding_box() for i in range(2)]
    assert second["y"]>first["y"]+first["height"]+12
    click(win,"qq.download."+offers[0])
    item(win,"qq.file."+offers[0]).wait_for(state="visible")
    win.evaluate("desktop.apps.send('gpt','launch')")
    page.wait_for_timeout(400)
    app(win,"open",id="family")
    page.wait_for_timeout(380)
    run_actions(page,[{"target":"qq.title","dx":235,"duration":.62}],studio=s)
    for index,uid in enumerate(offers+[offers[0]]):
        run_actions(page,[{"target":"qq.file."+uid,"dragTo":"gpt"}],studio=s)
        page.wait_for_timeout(390)
        if index<2:
            app(win,"open",id="family")
            page.wait_for_timeout(380)
    chips=story(win).locator('[data-control="gpt.removeFile"]')
    assert chips.count()==2
    snap("group-draft")
    chips.first.click()
    assert chips.count()==1
    click(win,"gpt.send")
    history=win.evaluate("desktop.apps.send('gpt','state')")
    assert len(history)==1 and history[0]["files"]==["相馆工作安排.docx"],history
    for width,height in [(1280,720),(1920,1080)]:
        page.set_viewport_size({"width":width,"height":height})
        for os,peer in [("xp","man"),("w11","dad")]:
            f=s.select(os)
            for cid in [peer,"family"]:
                app(f,"open",id=cid)
                snap(os+"-"+cid+"-"+str(width))
                if cid=="family":
                    assert "旧照片扫好" in item(f,"qq.group.announcement").inner_text()
                    if os=="xp" and f.evaluate("!!desktop.qqSkin"):
                        for edition in ("2006","2008"):
                            app(f,"version",mode=edition,show="none")
                            assert item(f,"qq.group.members").is_visible()
                            assert not story(f).locator(".qq-im-show:visible").count()
                        app(f,"version",mode="auto",show="both")
    for os in SYSTEMS:
        f=s.select(os)
        app(f,"open",id="family")
        f.evaluate("""()=>{for(let i=0;i<26;i++)desktop.apps.send('qq','incoming',{groupId:'family',from:'mom',text:'底片编号 '+i})}""")
        log=story(f).locator("#qq-proof").evaluate_handle("""root=>root.querySelector('#chat-list')||[...root.querySelectorAll('div')].find(el=>el.clientHeight>300&&el.scrollHeight>el.clientHeight+100&&getComputedStyle(el).overflowY==='auto'&&el.textContent.includes('底片编号'))""")
        log.evaluate("el=>el.scrollTop=68")
        app(f,"incoming",text="还有一张。",groupId="family",**{"from":"mom"})
        assert log.evaluate("el=>Math.abs(el.scrollTop-68)<2")
        click(f,"qq.input")
        page.keyboard.insert_text("一")
        page.keyboard.press("Shift+Enter")
        page.keyboard.insert_text("二")
        item(f,"qq.input").evaluate("el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true}))")
        assert '二' in app(f,"state")["dialogs"][len(profiles[os]["contacts"])]["draft"]
        page.keyboard.press("Enter")
        click(f,"qq.min")
        app(f,"open",id="family")
        assert f.evaluate("desktop.snapshot().windows[0].id")=="qq"
    assert not errors,errors
    print("PASS: UI, groups, archive, search, pin, recall, scrolling, IME, two resolutions, remote")
    browser.close()
