"""Observe both interactive desktops in disposable machines, without a script or recorder.

This is a diagnostic, not a pass/fail suite. Retain observations even when a
feature changes. Use the focused *_check.py suites for regression assertions.
"""
import json
from datetime import datetime

from studio import FILM, SYSTEMS, Studio, sync_playwright


def inspect(page, frame, folder):
    name = frame.name

    def control(key):
        return frame.locator(f'[data-control="{key}"]:visible').first

    def shot(label):
        page.screenshot(path=folder / f"{name}-{label}.png")

    def windows():
        return frame.evaluate("desktop.snapshot().windows.map(w=>w.app)")

    def task_buttons():
        return frame.evaluate("""()=>Array.from(document.querySelectorAll('[data-control^="task."]'))
            .filter(el=>el.offsetWidth).map(el=>el.dataset.control)""")

    def close_front():
        front = windows()
        if front:
            control(front[0] + ".close").click()
        elif control("files.ok").count():
            control("files.ok").click()
        frame.wait_for_function("!desktop.snapshot().windows.length && !document.querySelector('dialog[open]')")

    def modal():
        return frame.evaluate("document.querySelector('dialog[open]')?.innerText || null")

    data = frame.evaluate("""()=>({
        apps:desktop.apps.list(), icons:desktop.icons.entries().map(({id,name})=>({id,name})),
        defaults:desktop.apps.defaults(), sections:Object.keys(desktop.session.save().state)
    })""")
    data["initialTasks"] = task_buttons()
    data["browser"] = {}
    for key in ("task.browser", "desktop.browser"):
        if key not in data["initialTasks"] and key.startswith("task."):
            continue
        if key.startswith("task."):
            control(key).click()
        else:
            control(key).dblclick()
        frame.wait_for_function("desktop.snapshot().windows.length>0")
        page.wait_for_timeout(350)  # Let the shell opening animation finish before capture.
        data["browser"][key] = {"windows": windows(), "tasks": task_buttons()}
        shot(key)
        close_front()

    data["openWith"] = frame.evaluate("""()=>{
        const fs=desktop.files
        const txt=fs.write(fs.desktop+'/audit.txt','示例内容')
        fs.mkdir('D:/audit')
        fs.write('D:/audit/alpha.txt','alpha')
        fs.write('D:/audit/beta.txt','beta')
        const unknown=fs.write('D:/audit/other.xyz','other')
        return {txt:desktop.apps.choices(txt),xyz:desktop.apps.choices(unknown)}
    }""")
    control("desktop.item.audit.txt").dblclick()
    frame.wait_for_function("document.querySelector('dialog[open]') || desktop.snapshot().windows.length")
    data["openText"] = {"windows": windows(), "dialog": modal()}
    shot("text")
    close_front()

    control("desktop.files").dblclick()
    control("files.side.D").click()
    control("files.item.audit").dblclick()
    control("files.item.alpha.txt").click()
    arrow = "ArrowRight" if name == "w11" else "ArrowDown"
    keys = data["explorerKeys"] = {}
    for key in (arrow, "Control+l", "Alt+ArrowUp"):
        # Return to the same selection so one working shortcut cannot mask another.
        control("files.item.alpha.txt").click()
        page.keyboard.press(key)
        keys[key] = frame.evaluate("""()=>{
            const {path,selected}=desktop.explorer().at(-1)
            return {path,selected,focus:document.activeElement.dataset.control}
        }""")
    if not control("files.item.alpha.txt").count():
        control("files.side.D").click()
        control("files.item.audit").dblclick()
    control("files.item.alpha.txt").click()
    page.keyboard.press("Control+c")
    page.keyboard.press("Control+v")
    data["sameFolder"] = {
        "dialog": modal(),
        "names": frame.evaluate("desktop.files.list('D:/audit').map(file=>file.name)"),
    }
    if modal():
        page.keyboard.press("Escape")
    control("files.item.other.xyz").click(button="right")
    choice = control("files.menu.openWith")
    data["unknownOpenWithEnabled"] = bool(choice.count() and choice.is_enabled())
    if data["unknownOpenWithEnabled"]:
        choice.click()
        data["unknownOpenWithDialog"] = modal()
        shot("unknown")
    page.keyboard.press("Escape")
    control("files.close").click()
    frame.wait_for_function("!desktop.snapshot().windows.length")

    control("desktop.note").dblclick()
    if name == "xp":
        # Close after the iframe has initialized but before its delayed focus.
        frame.wait_for_function("""()=>!!document.querySelector('iframe[src*="notepad"]')
            ?.contentWindow?.editor""")
        page.wait_for_timeout(100)
    control("note.close").click()
    page.wait_for_timeout(800)  # Include callbacks scheduled by the XP editor on load.
    data["afterClosingNote"] = windows()
    data["crowdedDesktop"] = frame.evaluate("""()=>{
        const fs=desktop.files
        fs.importFiles(fs.desktop,Array.from({length:110},(_,i)=>({
          name:'doc'+i+'.txt',bytes:new TextEncoder().encode('sample')
        })))
        const grid=document.querySelector('.zf-desk')
        const items=Array.from(grid.querySelectorAll('.zf-item'))
        const outside=items.filter(el=>{
            const r=el.getBoundingClientRect()
            return r.x>=innerWidth||r.y>=innerHeight||r.right<=0||r.bottom<=0
        })
        const reached=new Set()
        for(let x=0;x<=grid.scrollWidth;x+=Math.floor(grid.clientWidth/2)){
            grid.scrollLeft=x
            for(const item of items){
                const r=item.getBoundingClientRect(),g=grid.getBoundingClientRect()
                if(r.left>=g.left&&r.right<=g.right&&r.top>=g.top&&r.bottom<=g.top+grid.clientHeight)
                    reached.add(item)
            }
        }
        const maxScroll=grid.scrollLeft
        grid.scrollLeft=0
        return {total:items.length,outside:outside.length,gridWidth:grid.clientWidth,
            contentWidth:grid.scrollWidth,overflow:getComputedStyle(grid).overflow,maxScroll,
            unreachable:items.length-reached.size}
    }""")
    shot("crowded")
    return data


def main():
    folder = FILM / "out/studio" / datetime.now().astimezone().strftime("inventory-%Y%m%d-%H%M%S-%f")
    folder.mkdir(parents=True)
    print(folder, flush=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width": 1280, "height": 720},
                                color_scheme="dark", locale="zh-CN", service_workers="block")
        report = {"viewport": page.viewport_size, "errors": [], "systems": {}}
        page.on("pageerror", lambda e: report["errors"].append(e.stack or str(e)))
        try:
            studio = Studio(page, SYSTEMS)
            page.set_default_timeout(9000)
            for name in SYSTEMS:
                data = inspect(page, studio.select(name), folder)
                report["systems"][name] = data
                print(name, len(data["apps"]), "services,", len(data["icons"]), "icons,", data["crowdedDesktop"])
        finally:
            browser.close()
            (folder / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8")
        print("Page errors:", len(report["errors"]))


if __name__ == "__main__":
    main()
