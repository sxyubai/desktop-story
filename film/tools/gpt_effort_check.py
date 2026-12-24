"""Exercise the Codex effort picker in an isolated stage or the native --check session."""
import sys

from studio_paths import FILM


def check_effort(stage):
    p = stage.page
    story = next(f for f in stage.child_frames if f.name == "story")
    find = story.locator
    out = FILM / "out/studio/gpt-effort"
    out.mkdir(parents=True, exist_ok=True)
    native = getattr(sys, "frozen", False)
    prefix = "native-" if native else "studio-"

    def g(op, **data):
        return stage.evaluate("([op,d])=>desktop.apps.send('gpt',op,d)", [op, data])

    if native:
        for name in ("gpt_view", "codex_view", "codex_effort"):
            for ext in ("js", "css"):
                path = f"ping/{name}.{ext}"
                src = story.evaluate("""async path => (await fetch(path,{cache:"no-store"}))
                    .headers.get("X-Xingmang-View")""", path)
                assert src == "embedded", (path, src)
        print("PASS six embedded GPT resources", flush=True)

    g("launch")
    g("appearance", mode="codex", skin="default")
    g("effort", level="high", fast=False, open=False)
    p.wait_for_timeout(440)
    chip, picker = find(".gpt-engine"), find(".cx-picker")
    track, field = find(".cx-track"), find(".cx-particles")
    flash, infinity = find(".cx-flash"), find(".cx-infinity")
    chip.click(timeout=4500)
    p.wait_for_timeout(260)
    assert picker.is_visible() and not field.is_visible()
    assert find(".cx-tick").count() == 6
    bounds = find(".cx-ticks").bounding_box()
    y = bounds["y"] + bounds["height"] / 2

    def move(stop):
        p.mouse.move(bounds["x"] + bounds["width"] * stop / 5, y)

    def at(level, title):
        assert g("effort")["level"] == level, g("effort")
        assert find(".cx-label").inner_text() == title
        assert picker.get_attribute("data-level") == level
        assert find(".cx-heading strong").inner_text() == title

    def verify(name, palette):
        p.mouse.move(10, 10)
        p.wait_for_timeout(320)
        assert field.is_visible(), name
        data = field.evaluate("""async canvas=>{
          const c=canvas.getContext('2d')
          const before=canvas.toDataURL()
          // Sample the background even if a bright dot crosses the middle.
          const sample=x=>Array.from({length:17},(_,i)=>Array.from(c.getImageData(x,4+i*4,1,1).data))
            .sort((a,b)=>a[2]-b[2])[8]
          const rgb=[sample(16),sample(442)]
          await new Promise(resolve=>setTimeout(resolve,190))
          return {rgb,moving:before!==canvas.toDataURL()}
        }""")
        assert data["moving"], name
        left, right = data["rgb"]
        if palette == "blue":
            assert left[3] < 255, data  # The solid blue base is drawn by CSS.
        else:
            assert left[3] == right[3] == 255, data
            assert (left[2] > 196) == (palette == "ultra"), data
        box = picker.bounding_box()
        assert abs((box["height"]/box["width"])*381 - (180 if palette=="ultra" else 144)) < 2
        assert abs(find(".cx-ticks").bounding_box()["y"] + bounds["height"]/2 - y) < 2
        picker.screenshot(path=out / (prefix + name + ".png"), timeout=4500)
        print("PASS", name, data, flush=True)

    for index, (level, title) in enumerate(zip(
        ("low", "medium", "high", "veryHigh", "max", "ultra"),
        ("轻度", "中", "高", "极高", "Max", "Ultra"),
    )):
        before = g("effort")["level"]
        move(index)
        p.mouse.down()
        p.wait_for_timeout(110)
        assert find(".cx-heading strong").inner_text() == title, (index, picker.inner_text())
        assert g("effort")["level"] == before
        p.mouse.up()
        at(level, title)
        if level == "max":
            assert not field.is_visible()
    assert find(".cx-warning").is_visible()
    verify("ultra", "ultra")
    infinity.click()
    at("persistent", "Persistent")
    assert find(".cx-sub").inner_text() == "使用额度消耗更快"
    verify("persistent-transition", "persistent")
    story.wait_for_function("document.querySelector('.cx-sub').innerText.includes('GPT-6.3 Astra')", timeout=3500)
    verify("persistent", "persistent")
    flash.hover()
    find(".cx-flash .cx-tip").wait_for(state="visible", timeout=2200)
    flash.click()
    assert flash.get_attribute("aria-pressed") == "true"
    assert find(".cx-engine-flash").is_visible()
    verify("persistent-fast", "persistent")
    saved = stage.evaluate("desktop.gptSession.save()")
    assert saved["preferences"]["previous"] == "ultra" and saved["preferences"]["fast"]
    infinity.click()
    at("ultra", "Ultra")
    verify("ultra-fast", "ultra")
    track.focus()
    p.keyboard.press("ArrowLeft")
    at("max", "Max")
    verify("max-fast", "blue")
    p.keyboard.press("ArrowLeft")
    at("veryHigh", "极高")
    verify("veryHigh-fast", "blue")
    move(3)
    p.mouse.down()
    move(5)
    p.wait_for_timeout(130)
    assert picker.get_attribute("data-level") == "ultra"
    assert find(".cx-label").inner_text() == "极高"
    p.keyboard.press("Escape")
    p.mouse.up()
    assert not picker.is_visible() and g("effort")["level"] == "veryHigh"
    stage.evaluate("data=>desktop.gptSession.load(data)", saved)
    chip.click()
    at("persistent", "Persistent")
    assert g("effort")["fast"]
    infinity.click()
    at("ultra", "Ultra")
    saved["preferences"].pop("fast")
    stage.evaluate("data=>desktop.gptSession.load(data)", saved)
    assert not g("effort")["fast"] and not picker.is_visible()
    g("effort", level="ultra", fast=True, open=True)
    p.mouse.move(10, 10)
    print("PASS six stops, preview, restore, cancel, fast and Persistent", flush=True)


if __name__ == "__main__":
    from studio import Studio, sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        try:
            page = browser.new_page(viewport={"width": 2560, "height": 1440}, locale="zh-CN", color_scheme="dark",
                                    service_workers="block", reduced_motion="no-preference")
            page.set_default_timeout(6000)
            errors = []
            page.on("pageerror", lambda e: errors.append(e.stack))
            check_effort(Studio(page, ["w11"], shoot=True).frames["w11"])
            assert not errors, errors
        finally:
            browser.close()
