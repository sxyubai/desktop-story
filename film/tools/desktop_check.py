"""Exercise the actual offline page with native input and the virtual clock. No film output."""

from pathlib import Path

from playwright.sync_api import sync_playwright

PAGE = Path(__file__).resolve().parents[1] / "site/桌面预览.html"


def check(p, width, height):
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_viewport_size({"width": width, "height": height})
    p.set_default_timeout(3500)
    p.goto(PAGE.as_uri())
    p.wait_for_selector("body[data-ready]")

    def target(key):
        return p.locator(f'[data-control="{key}"]').first

    def click(key):
        target(key).click()

    def drag(key, x, y):
        r = target(key).bounding_box()
        a, b = r["x"] + r["width"] * 0.35, r["y"] + r["height"] / 2
        p.mouse.move(a, b)
        p.mouse.down()
        p.mouse.move(a + x * width / 1920, b + y * width / 1920, steps=8)
        p.mouse.up()

    def snapshot():
        return p.evaluate("""()=>{
          const s=desktop.snapshot()
          for(const w of Object.values(s.windows)){
            delete w.opened;w.x=Math.round(w.x);w.y=Math.round(w.y)
          }
          for(const m of Object.values(s.messages).flat())delete m.at
          delete s.noticeUntil
          const boxes=[...document.querySelectorAll('[data-app]')].map(el=>{
            const r=el.getBoundingClientRect()
            return [el.dataset.app,Math.round(r.x),Math.round(r.y),el.style.display,el.style.zIndex]
          })
          return {s,boxes,chat:document.querySelector('#qq-proof').innerText,
            thread:document.querySelector('#gpt-thread').innerText}
        }""")

    drag("qq.title", -180, 30)
    click("chat.yao")
    click("qq.input")
    p.keyboard.insert_text("首条")
    click("chat.mom")
    click("qq.input")
    p.keyboard.insert_text("另一份草稿")
    click("chat.yao")
    assert target("qq.input").inner_text() == "首条"
    click("qq.send")
    click("task.shop")
    click("shop.mark")
    click("shop.input")
    p.keyboard.insert_text("十点半")
    p.keyboard.press("Enter")
    click("task.scan")
    drag("scan.crop", -24, 0)
    click("task.gpt")
    drag("gpt.title", -60, -30)
    click("gpt.max")
    click("gpt.max")
    click("task.files")
    target("files.audio").drag_to(target("gpt.input"))
    click("gpt.input")
    p.keyboard.insert_text("请试听")
    p.keyboard.press("Enter")
    click("gpt.min")
    click("files.close")
    click("task.qq")
    p.wait_for_timeout(170)
    real = snapshot()
    assert real["s"]["attached"] and real["s"]["thread"] == ["请试听"]
    assert real["s"]["width"] == 931 and real["s"]["drafts"]["mom"] == "另一份草稿"
    assert real["s"]["messages"]["yao"][-1]["text"] == "首条"
    assert real["s"]["marked"] and real["s"]["posted"] == "十点半"
    assert real["s"]["windows"]["qq"]["x"] == 397
    p.keyboard.press("F8")
    p.wait_for_selector("body.automatic", state="attached")
    p.keyboard.press("Escape")
    assert snapshot() == real
    if width == 1280:
        p.click(".tb-start")
        p.click("#check-desktop")
        p.wait_for_selector("body.automatic", state="attached")
        p.wait_for_selector("body.automatic", state="detached", timeout=13000)
        assert snapshot() == real
    actions = [
        "qq.title",
        "chat.yao",
        "qq.input",
        ("qq.input", "首条"),
        "chat.mom",
        "qq.input",
        ("qq.input", "另一份草稿"),
        "chat.yao",
        "qq.send",
        "task.shop",
        "shop.mark",
        "shop.input",
        ("shop.input", "十点半"),
        "shop.send",
        "task.scan",
        "scan.crop",
        "task.gpt",
        "gpt.title",
        "gpt.max",
        "gpt.max",
        "task.files",
        "files.audio",
        "gpt.input",
        ("gpt.input", "请试听"),
        "gpt.send",
        "gpt.min",
        "files.close",
        "task.qq",
    ]
    steps = []
    for i, k in enumerate(actions):
        a = {"at": i + 1}
        if isinstance(k, tuple):
            k, a["text"] = k
        a["target"] = k
        if k in ("shop.send", "gpt.send"):
            a["keyboard"] = True
        if k in ("qq.title", "scan.crop", "gpt.title"):
            a["dx"], a["dy"] = {
                "qq.title": (-180, 30),
                "scan.crop": (-24, 0),
                "gpt.title": (-60, -30),
            }[k]
            a["duration"] = 0.5
        if k == "files.audio":
            a.update(drop="gpt.input", duration=0.5)
        steps.append(a)
    p.evaluate("steps=>desktop.load(steps)", steps)
    p.evaluate("desktop.seek(29)")
    virtual = snapshot()
    for key in real:
        assert real[key] == virtual[key], (key, real[key], virtual[key])
    p.evaluate("desktop.seek(1.25)")
    assert 397 < snapshot()["s"]["windows"]["qq"]["x"] < 577
    p.evaluate("desktop.seek(0)")
    assert not snapshot()["s"]["messages"]["yao"]
    p.evaluate("desktop.seek(29)")
    assert snapshot() == virtual
    blocked = p.evaluate("""()=>{try{desktop.load([{at:1,target:'scan.preview'}])}
      catch(e){return e.message}return ''}""")
    assert "遮挡" in blocked, blocked
    motion = p.evaluate("""() => {
      desktop.load([1,2,3].map(at=>({at,target:'task.gpt'})).concat({at:4,target:'task.qq'}))
      const app=document.querySelector('[data-app=gpt]')
      return [1,1.2,2.05,2.11,2.16,3.04,3.12,3.24,4,3.04].map(t=>{
        desktop.seek(t)
        const r=app.getBoundingClientRect()
        return [r.width,r.y,getComputedStyle(app).opacity,document.querySelector('[data-app=qq]').getBoundingClientRect().width]
      })
    }""")
    widths = [row[0] for row in motion]
    assert all(row[2] == "1" for row in motion)
    assert .95 < widths[0]/widths[1] < .99
    assert widths[1] > widths[2] > widths[3] > widths[4] == 0
    assert 0 < widths[5] < widths[6] < widths[7] == widths[1]
    assert motion[5][1] > motion[6][1] > motion[7][1]
    assert motion[5] == motion[-1] and motion[8][3] == motion[7][3]
    assert not errors, errors
    print(
        width,
        height,
        "native = scripted; drag, drafts, attachment, seek, occlusion passed",
    )


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        for width, height in [(1920, 1080), (1280, 800)]:
            page = browser.new_page()
            check(page, width, height)
            page.close()
        browser.close()
