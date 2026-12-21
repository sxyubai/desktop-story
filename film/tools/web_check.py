"""Exercise scripted search, download, navigation, clipboard and preferences."""
from studio import FILM, Studio, sync_playwright, run_actions, SYSTEMS

out=FILM/"out/studio/web"
out.mkdir(parents=True,exist_ok=True)
pages=[
    dict(url="https://archive.example/notes",title="资料登记 · 老校舍",source="旧址资料馆",
         text="## 存档时间\n2008 年 10 月 23 日，原始记录有一份附件。",keywords=["广播站"],
         links=[dict(title="查阅值班表",url="https://archive.example/schedule")]),
    dict(url="https://archive.example/schedule",title="校舍管理处 · 值班表",source="旧址资料馆　/　往年公告",
         text="## 十月值班表\n- 21 日，实验楼\n- 22 日，图书室\n- **23 日，广播站**\n\n原始文件请见下方。",
         downloads=[dict(name="值班表.txt",text="10月23日，广播站")])
]

with sync_playwright() as pw:
    b=pw.chromium.launch(channel="msedge")
    p=b.new_page(color_scheme="dark",locale="zh-CN",service_workers="block")
    errors=[]
    p.on("pageerror",lambda e:errors.append(e.stack))
    s=Studio(p,SYSTEMS,shoot=True)
    p.set_default_timeout(6000)
    for system in SYSTEMS:
        f=s.select(system)
        def item(key):
            return f.locator(f'[data-control="{key}"]:visible').first
        def app(verb,**data):
            return f.evaluate("([verb,data])=>desktop.apps.send('web',verb,data)",[verb,data])
        app('configure',pages=pages)
        item('desktop.browser').dblclick()
        item('web.address').fill("广播站")
        item('web.address').press("Enter")
        item('web.result.0').click()
        item('web.link.0').click()
        item('web.favorite').click()
        assert len(app("state")["marks"])==1
        item("web.back").click()
        assert item("web.address").input_value()==pages[0]["url"]
        item("web.forward").click()
        item("web.new").click()
        item("web.mark.0").click()
        assert len(app("state")["tabs"])==2
        item("web.download.0").click()
        entry=app("state")["downloads"][0]
        assert f.evaluate("path=>new TextDecoder().decode(desktop.files.read(path))",entry["path"])=="10月23日，广播站"
        item("web.downloads.0").click(button="right")
        item("attachment.menu.copy").click()
        assert f.evaluate("desktop.clipboard.read().name")=="值班表.txt"
        item('web.dismiss').click()
        p.screenshot(path=out/(system+"-page.png"))
        item("web.history").click()
        assert len(app("state")["history"])==4
        item("web.history.1").click()
        state=f.evaluate("desktop.session.save()")
        item("web.closeTab.2").click()
        assert len(app("state")["tabs"])==1
        f.evaluate("s=>desktop.session.load(s)",state)
        assert len(app("state")["tabs"])==2
        print(system,"PASS offline browsing and downloads")
    assert not errors,errors
    b.close()
