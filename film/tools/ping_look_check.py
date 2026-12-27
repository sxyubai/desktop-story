"""Check the two dark input surfaces and the QQ card over an active XP desktop."""
import json
from playwright.sync_api import sync_playwright

from capture_master import film_browser
from studio import FILM, Studio, install_cursor, run_actions

OUT = FILM/"out/studio/ping-look"


def skin(panel, spelling):
    actual = panel.evaluate("""panel=>{
        const doc=panel.ownerDocument, w=doc.defaultView, el=panel.querySelector('.sg-pinyin')
        const style=w.getComputedStyle(panel)
        return [el.textContent,w.getComputedStyle(el,'::before').content,
                w.getComputedStyle(panel,'::after').content,style.backgroundColor,
                panel.querySelectorAll('.sg-item').length,
                w.getComputedStyle(panel.querySelector('.sg-item.sel')).color]
    }""")
    assert actual == [spelling+"|","none",'"S"', "rgb(43, 43, 46)",5,"rgb(255, 138, 61)"], actual


def check(page):
    setup = json.loads((FILM/"stories/ping_01_name.json").read_text(encoding="utf8"))["setup"]
    computers = next(a["computers"] for a in setup if "computers" in a)
    assert not any(c.get("role") for c in computers.values())
    stage = Studio(page, ["w11","xp"], computers=computers, shoot=True)
    install_cursor(page, True)
    host = stage.frames["w11"]
    story = next(f for f in host.child_frames if f.name=="story")

    def run(*steps):
        run_actions(page, list(steps), studio=stage)

    def shot(name):
        page.wait_for_timeout(200)
        page.screenshot(path=OUT/(name+".png"))

    def compose(target, committed, py="", options=None):
        host.evaluate("data=>desktop.director.compose(data)",dict(target=target,text=committed,
                      py=py,options=options or [],highlight=None))

    run({"app":"gpt"},{"wait":750},{"target":"gpt.input"})
    compose("gpt.input","我当时以为他","mingtian",["明天","明田"])
    skin(story.locator("#ime-modern"),"ming'tian")
    assert story.locator('[data-control="gpt.input"]').get_attribute('data-ime-spelling') == "ming'tian"
    # The folded corner must no longer belong to the iframe. An interior
    # point just under the radius should still hit the ChatGPT window.
    assert host.evaluate("""()=>{
        const frame=document.querySelector('iframe[name=story]')
        const r=frame.contentDocument.querySelector('[data-app=gpt]').getBoundingClientRect()
        return [[1,1],[-1,1],[1,-1],[-1,-1]].every(([a,b])=>{
          const hit=k=>document.elementFromPoint((a>0?r.left:r.right)+a*k,(b>0?r.top:r.bottom)+b*k)
          return hit(.5)!==frame&&hit(9)===frame
        })
    }""")
    shot("GPT输入")
    compose("gpt.input","我当时以为他明天")
    assert not story.locator('[data-ime-spelling]').count()
    run({"target":"gpt.min"},{"wait":600},*setup,{"target":"task.note"},{"wait":860},{"target":"note.input"})
    compose("note.input","周","yao",["遥","姚"])
    skin(host.locator(".machine-ime"),"yao")
    shot("记事本输入")
    compose("note.input","周遥")
    assert not host.locator('.machine-preedit,.machine-ime').count()
    run({"app":"qq","verb":"incoming","data":{"from":"yao","text":"十四岁换了两回学校。几月份？"}})
    toast=host.locator(".sys-activity.qq-toast:visible")
    assert toast.locator(".toast-title").inner_text()=="遥哥·修图"
    assert toast.locator(".toast-av img").evaluate("img=>img.complete && img.naturalWidth>0 && img.src.endsWith('/ping/yao.png')")
    shot("QQ通知")
    box=toast.bounding_box()
    assert page.evaluate("""({x,y})=>document.elementFromPoint(x+.5,y+.5)===systems.get('xp')
                       &&document.elementFromPoint(x+10,y+10)===systems.get('w11')""",box)
    toast.locator(".toast-x").click()
    toast.wait_for(state="hidden")
    assert not toast.count()
    page.wait_for_timeout(100)
    assert page.evaluate("({x,y})=>document.elementFromPoint(x+10,y+10)===systems.get('xp')",box)
    assert host.evaluate("desktop.snapshot().note")== "周遥"
    assert not host.evaluate("desktop.snapshot().windows.some(win=>win.app==='qq')")
    print("PASS dark preedit, candidates, GPT corners, QQ toast, XP projection, dismiss",flush=True)


if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser = film_browser(pw)
        page = browser.new_page(viewport={"width":1280,"height":720}, device_scale_factor=2,
                                locale="zh-CN",color_scheme="dark",service_workers="block")
        page.set_default_timeout(10000)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        try:
            check(page)
            assert not errors,errors
        finally:
            browser.close()
