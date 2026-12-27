"""Render both XP QQ editions on a temporary machine, never on real role data."""
import json
from qq_file_check import app, story, click
from studio import FILM, Studio, sync_playwright

OUT = FILM / "out/studio/xp-materials/qq"
REFERENCE = FILM.parent / "references/xp-materials/QQ2006/preview.png"
POSITIONS = {"qqLogin":(54,277), "qqLogging":(530,44), "qq":(826,140), "qqPanel":(1514,46)}


def reference_layout(page,x,d):
    """Temporarily arrange four live windows at the supplied reference coordinates."""
    old=d.evaluate("""()=>{const {stack,windows}=desktop.snapshot();return {stack,windows}}""")
    page.mouse.move(1810,905)
    x.evaluate("""()=>{
      const bg=document.createElement('div')
      bg.id='referenceLayout'
      // Same 2560 x 1440 background crop as the original 1809 x 825 preview.
      bg.style.cssText='position:fixed;top:0;left:0;z-index:89999;width:1809px;height:825px;background:url(/story/site/assets/xp/local/qq2006/img/bg.jpeg) -187px -165px/2560px 1440px;pointer-events:none'
      document.body.append(bg)
    }""")
    try:
        d.evaluate("""positions=>{
          const windows={}
          for(const [id,[x,y]] of Object.entries(positions))windows[id]={x,y,closed:false,max:false}
          desktop.restoreLayout({stack:Object.keys(positions),windows})
        }""",POSITIONS)
        x.evaluate("desktop.saveLayout()")
        page.wait_for_timeout(550)
        for name,(left,top) in POSITIONS.items():
            rect=d.locator('[data-app="'+name+'"]').bounding_box()
            assert abs(rect['x']-left)<1 and abs(rect['y']-top)<1,(name,rect)
        page.screenshot(path=OUT/'four-windows-2006.png',clip=dict(x=0,y=0,width=1809,height=825))
    finally:
        d.evaluate("old=>desktop.restoreLayout(old)",old)
        x.evaluate("document.getElementById('referenceLayout').remove();desktop.saveLayout()")
    if REFERENCE.is_file():
        import numpy as np
        from PIL import Image
        actual=np.asarray(Image.open(OUT/'four-windows-2006.png').convert('RGB'),dtype='int16')
        ref=np.asarray(Image.open(REFERENCE).convert('RGB'),dtype='int16')
        assert actual.shape==ref.shape
        metrics={}
        for name,(w,h) in zip(POSITIONS,[(414,317),(238,725),(625,575),(238,725)]):
            x0,y0=POSITIONS[name]
            area=np.s_[y0:y0+h,x0:x0+w]
            diff=np.abs(actual[area]-ref[area])
            metrics[name]=dict(rect=[x0,y0,w,h],meanAbsoluteChannelDifference=round(float(diff.mean()),3))
            print(name, 'mean abs RGB delta',round(diff.mean(),2),flush=True)
        (OUT/'reference-difference.json').write_text(json.dumps(metrics,indent=2),encoding='utf8')
        # Keep reporting the full chat delta. Its reference contains a sidebar
        # that the current production explicitly hides, so check layout below.
        for name,limit in {"qqLogin":14,"qqLogging":10,"qqPanel":14}.items():
            assert metrics[name]["meanAbsoluteChannelDifference"]<limit,(name,metrics[name])


def check_comparison(browser):
    if not REFERENCE.is_file():
        return
    page=browser.new_page(viewport={"width":1280,"height":800})
    page.set_default_timeout(6000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e.stack))
    page.goto((FILM/"site/qq-preview/compare.html").as_uri())
    page.wait_for_function("[...document.images].every(img=>img.naturalWidth===1809 && img.naturalHeight===825)")
    assert not page.locator("#problem").is_visible()
    slider=page.locator('input[type="range"]')
    for key in ("登录","登录中","私聊","好友面板","四窗全景"):
        page.get_by_role("button",name=key,exact=True).click()
        assert page.evaluate("""()=>{
          const [left,right]=[...document.images].map(i=>i.getBoundingClientRect())
          const view=document.getElementById('view').getBoundingClientRect()
          return left.x===right.x&&left.y===right.y&&left.width===right.width&&
            left.x<=view.x&&left.y<=view.y&&left.right>=view.right-.1&&left.bottom>=view.bottom-.1
        }"""),key
    page.get_by_role("button",name="只看原图").click()
    assert slider.input_value()=="100"
    page.get_by_role("button",name="只看实拍").click()
    assert slider.input_value()=="0"
    page.get_by_role("button",name="左右对照").click()
    rect=slider.bounding_box()
    page.mouse.move(rect["x"]+rect["width"]/2,rect["y"]+rect["height"]/2)
    page.mouse.down()
    page.mouse.move(rect["x"]+rect["width"]*.72,rect["y"]+rect["height"]/2,steps=8)
    page.mouse.up()
    assert 69<float(slider.input_value())<74
    page.screenshot(path=OUT/"compare.png")
    page.get_by_role("button",name="好友面板").click()
    page.get_by_role("button",name="放大两倍").click()
    assert page.locator("#view").bounding_box()["width"]==476
    page.get_by_role("button",name="原尺寸").click()
    assert page.locator("#view").bounding_box()["width"]==238
    assert not errors,errors
    page.close()


def sample():
    # Recreate the supplied reference's visible contact rows, only in this fixture.
    contacts = [dict(id="3453674",name="メ乖乖女ソ",avatar=97,
                     space=dict(summary="若无法为你撑起晴空，那我便陪你共沐风雨",
                                diary=48,diaryComments=169,album=12,albumComments=23,favorites=62),
                     signature="为了躲开所有结局的可能，你连开始都直接按了暂停键",
                     messages=[dict(at=0,mine=True,time="20:37:01",text="在吗？"),
                               dict(at=0,mine=False,time="20:37:08",text="原来你也在网上冲浪啊~")])]
    contacts += [dict(id=f"friend{i}",name=f"老朋友 {i}",online=i<=18) for i in range(1,26)]
    for i,(face,name,signature) in enumerate([
        (16,"阿辉","人生沟坎多因能力不足，门槛高低全凭实力"),(22,"哎哟喂","我爱吃红烧肉"),
        (5,"小王子","我珍忄昔、祢鳪忄董"),(7,"happy",""),(9,"木子","你也在网上冲浪啊"),
        (11,"灰","有事请留言"),(18,"爱拼才会赢","我还年轻，所以我可以"),(100,"最深的记忆","把你留在心中"),
        (15,"文文",""),(20,"小路",""),(27,"晓宁",""),(30,"贝贝",""),(31,"晨光","")
    ]):
        contacts.append(dict(id="home"+str(i),avatar=face,name=name,signature=signature,friendGroup="家人",
                             vip=i==1,music=i in (1,2,5),mobile=i in (1,3,5,7),online=i<6))
    return dict(id="localtest",name="痴情梦丶",avatar=50,seconds=True,contacts=contacts,
                collapsedGroups=["f0"])


def run():
    OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="msedge",headless=True)
        page=browser.new_page(viewport={"width":1920,"height":1080},locale="zh-CN",service_workers="block")
        errors=[]
        page.on("pageerror",lambda exc:errors.append(exc.stack))
        page.on("response",lambda res:errors.append(res.url) if res.status>=400 and "/assets/xp/" in res.url else None)
        page.on("requestfailed",lambda req:errors.append(req.url) if any(part in req.url for part in
                ("/assets/xp/","/qq-preview/")) else None)
        page.set_default_timeout(8000)
        s=Studio(page,["xp"],qq_accounts={"xp":sample()},clocks={"xp":"2006-07-18T20:37:09"})
        x=s.current()
        d=story(x)

        def settle():
            page.wait_for_timeout(365)
            d.evaluate("document.fonts.ready.then(()=>true)")

        def visible_window(name):
            return d.locator('[data-app="'+name+'"]:visible')

        def snap(name,key):
            settle()
            item=visible_window(key)
            item.wait_for(state="visible")
            rect=item.bounding_box()
            print(key,item.evaluate("e=>[e.style.transform,e.offsetWidth,e.offsetHeight,e.parentElement.parentElement.style.transform]"),flush=True)
            assert rect["x"]>=0 and rect["y"]>=0 and rect["x"]+rect["width"]<=1921 and rect["y"]+rect["height"]<=1051,rect
            page.screenshot(path=OUT/(name+".png"),clip=rect)
            return rect

        def clock(year):
            x.evaluate("t=>desktop.apps.send('machine','clock',{time:t})",f"{year}-06-07T20:37:00")

        assert app(x,"version")["actual"]=="2006"
        x.evaluate("desktop.apps.send('machine','clock',{time:'2007-12-31T23:59:59.600',rate:1})")
        x.wait_for_function("desktop.qqSkin.version().actual==='2008'",timeout=3000)
        clock(2006)
        assert app(x,"version")["actual"]=="2006"
        x.locator('[data-control="desktop.qq"]').dblclick()
        info=snap("panel-2006","qqPanel")
        print(info,flush=True)
        assert abs(info["width"]-237.5)<1 and abs(info["height"]-725)<1
        track=d.locator('.xp-track')
        assert track.is_visible()
        top=d.locator('.xp-thumb').bounding_box()['y']
        track.locator('.xp-down').click()
        d.wait_for_function("y=>document.querySelector('.xp-thumb').getBoundingClientRect().top>y",arg=top)
        track.locator('.xp-up').click()
        d.wait_for_function("()=>document.querySelector('.qq-friend-list').scrollTop===0")
        assert not d.locator('[data-control="chat.3453674"]').is_visible()
        click(x,"friends.group.f0")
        d.locator('[data-control="chat.3453674"]').dblclick()
        click(x,"friends.group.f0")
        assert app(x,"state")["selected"]=="3453674"
        info=snap("chat-2006","qq")
        assert abs(info["width"]-625)<1 and abs(info["height"]-575)<1
        assert d.locator("#chat-list").get_by_text("在吗？").count()==1
        assert app(x,"version")["show"]=="none"
        assert not d.locator('.qq-im-side').is_visible()
        assert d.locator('#chat-draft').bounding_box()['width']>580
        page.screenshot(path=OUT/"desktop-2006.png")
        reference_layout(page,x,d)
        x.evaluate("desktop.apps.send('role','configure',{qqShow:'2008'})")
        assert not d.locator('.qq-im-side').is_visible()
        snap("chat-2006-collapsed","qq")
        app(x,"draft",text="记得带伞。")
        messages=app(x,"state")
        clock(2008)
        assert app(x,"version")["actual"]=="2008"
        snap("panel-2008","qqPanel");snap("chat-2008","qq")
        assert app(x,"version")["show"]=="none"
        assert not d.locator('.qq-im-side').is_visible()
        assert d.locator('#chat-draft').bounding_box()['width']>580
        assert '交谈中' in d.locator('.qq-im .qq-title-text').inner_text()
        assert not d.locator('.qq-panel .qq-im-show').count()
        page.screenshot(path=OUT/"desktop-2008.png")
        search=d.locator('.qq-panel .xp-find')
        results=d.locator('.qq-panel [data-conversation]:visible')
        search.fill("哎哟喂")
        assert results.count()==1 and results.first.get_attribute("data-conversation")=="home1"
        assert d.locator('[data-friend-group="f1"]').count()==1
        search.fill("3453674")
        assert results.count()==1 and results.first.get_attribute("data-conversation")=="3453674"
        search.press("Escape")
        assert not search.input_value() and not d.locator('[data-control="chat.3453674"]').is_visible()
        click(x,"qqPanel.recent")
        assert results.count()==1 and results.first.get_attribute("data-conversation")=="3453674"
        click(x,"qqPanel.friends")
        assert results.count()==13
        app(x,"login")
        snap("login-2008","qqLogin")
        click(x,"qqLogin.status")
        menu=d.locator('.xp-status-list')
        assert menu.is_visible() and menu.get_by_role('option').count()==6
        snap("login-status-2008","qqLogin")
        click(x,"qqLogin.status.5")
        assert not menu.is_visible() and d.locator("#qq-login-hide").is_checked()
        click(x,"qqLogin.status")
        click(x,"qqLogin.status.2")
        assert not menu.is_visible() and d.locator(".xp-login-status").inner_text()=="忙碌"
        click(x,"qqLogin.enter")
        snap("logging-2008","qqLogging")
        click(x,"qqLogging.cancel")
        assert '在线' in d.locator('.qq-panel #qq-num').inner_text()
        click(x,"qqLogin.enter")
        visible_window("qqLogging").wait_for(state="hidden",timeout=4000)
        assert '忙碌' in d.locator('.qq-panel #qq-num').inner_text()
        assert messages==app(x,"state")
        x.evaluate("desktop.apps.send('role','configure',{qqVersion:'2006'})")
        assert app(x,"version")["actual"]=="2006"
        x.evaluate("window.frozen=desktop.session.save();frozen.state.personalization.qqShow='both'")
        app(x,"version",mode="2008")
        x.evaluate("desktop.session.load(frozen)")
        assert app(x,"version")["mode"]=="2006"
        assert app(x,"version")["show"]=="none" and not d.locator('.qq-im-side').is_visible()
        assert d.locator("#chat-draft").inner_text()=="记得带伞。"
        click(x,"qq.close")
        click(x,"qqPanel.close")
        app(x,"login")
        snap("login-2006","qqLogin")
        assert not d.locator('input[type=password]').count()
        click(x,"qqLogin.account")
        click(x,"qqLogin.enter")
        snap("logging-2006","qqLogging")
        click(x,"qqLogging.cancel")
        visible_window("qqLogin").wait_for()
        click(x,"qqLogin.enter")
        visible_window("qqPanel").wait_for()
        assert not visible_window("qqLogin").count() and not visible_window("qqLogging").count()
        assert not errors,errors
        check_comparison(browser)
        browser.close()
        print("PASS: independent QQ windows, edition, login, saved state, draft and profile")


if __name__=="__main__":
    run()
