from studio import FILM, SYSTEMS, Studio, sync_playwright

out = FILM / "out/studio/icons"
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(color_scheme="dark", locale="zh-CN", service_workers="block")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    studio = Studio(page, SYSTEMS)
    for name in SYSTEMS:
        frame = studio.select(name)
        page.wait_for_timeout(600)
        page.screenshot(path=out/f"{name}.png")
        page.set_default_timeout(5000)
        assert not frame.locator(".story-task:visible").count()
        frame.evaluate("desktop.files.write(desktop.files.desktop+'/布局检查.txt','test')")
        frame.locator('[data-control="desktop.item.布局检查.txt"]').wait_for()
        assert frame.locator(".zf-shortcut").count() == (2 if name=="xp" else 6)
        assert frame.evaluate("Array.from(document.querySelectorAll('.zf-shortcut img')).every(i=>i.naturalWidth>0)")
        for w,h in [(1366,768),(1280,720)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.wait_for_timeout(320)
            assert frame.evaluate("""()=>{
              const boxes=[...document.querySelectorAll('.dskApp,#desktop [fs-id],.zf-desk .zf-item')]
                .map(e=>e.getBoundingClientRect()).filter(r=>r.width)
              return boxes.every((r,i)=>r.bottom<=innerHeight-30&&boxes.slice(i+1).every(b=>
                r.right<=b.left||r.left>=b.right||r.bottom<=b.top||r.top>=b.bottom))
            }"""),name
        def control(key):
            return frame.locator(f'[data-control="{key}"]')
        control("desktop.qq").dblclick()
        page.wait_for_timeout(650)
        story=next(f for f in frame.child_frames if f.name=="story")
        story.locator('[data-control="qq.input"]').first.click()
        frame.evaluate("desktop.compose({target:'qq.input',text:'',py:'chang',options:['唱','长']})")
        assert len(frame.evaluate("desktop.snapshot().ime.options"))>=5
        selector=".classic-composition>div:nth-child(2)>span" if name=="xp" else "#sogou-cands .sg-item"
        assert story.locator(selector+":visible").count()>=5
        page.screenshot(path=out/f"{name}-ime.png")
        control("task.qq").click()
        page.wait_for_timeout(420)
        assert control("task.qq").is_visible() and not frame.evaluate("desktop.snapshot().windows")
        control("task.qq").click()
        page.wait_for_timeout(450)
        assert frame.evaluate("desktop.snapshot().windows[0]?.app")=="qq"
        close=story.locator('[data-control="qq.close"]:visible').first
        assert close.bounding_box()["width"]>15
        close.click()
        control("task.qq").wait_for(state="hidden")
        control("desktop.music").dblclick()
        control("task.music").wait_for(state="visible")
        control("music.close").click()
        control("task.music").wait_for(state="hidden")
        if name=="w11":
            control("desktop.gpt").dblclick()
            page.wait_for_timeout(500)
            story.locator('[data-control="gpt.input"]').first.click()
            frame.evaluate("desktop.compose({target:'gpt.input',text:'我当时以为他明天还会接着',py:'chang',options:['唱','长']})")
            assert story.locator(selector+":visible").count()>=5
            page.screenshot(path=out/"gpt-ime.png")
        print(name,"PASS")
    assert not errors, errors
    browser.close()
