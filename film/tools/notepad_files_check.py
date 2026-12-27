"""Text-file editing with real shell controls on disposable Win11 and XP desktops."""
from studio import FILM, SYSTEMS, Studio, sync_playwright
from studio_direction import Director

OUT = FILM / "out/studio/notepad-files"


def check(page, frame):
    def item(key):
        return frame.locator(f'[data-control="{key}"]:visible').first

    def state():
        return frame.evaluate("desktop.apps.send('note','state')")

    def wait(expr):
        frame.wait_for_function("()=>{const n=desktop.apps.send('note','state');return n&&(" + expr + ")}")

    def read(path):
        return frame.evaluate("path=>new TextDecoder('utf-8',{ignoreBOM:true}).decode(desktop.files.read(path))", path)

    def replace(value):
        item("note.input").click()
        page.keyboard.press("Control+a")
        page.keyboard.insert_text(value)
        frame.wait_for_function("t=>desktop.snapshot().note===t", arg=value)

    def close():
        item("note.close").click()
        frame.wait_for_function("!desktop.snapshot().windows.some(v=>v.app==='note')")

    prefix = frame.evaluate("desktop.files.desktop") + "\\"
    original = prefix + "档案.txt"
    renamed = prefix + "改名.txt"
    copy = prefix + "备份.txt"
    frame.evaluate("""()=>{const fs=desktop.files
        fs.write(fs.desktop+'/档案.txt','\uFEFF第一行\\r\\n第二行')
        fs.write(fs.desktop+'/备份.txt','保留')
        fs.write(fs.desktop+'/未知.xyz','?')
    }""")
    item("desktop.item.未知.xyz").click(button="right")
    assert item("files.menu.openWith").count() == 0
    page.keyboard.press("Escape")
    item("desktop.item.档案.txt").dblclick()
    wait("n.name==='档案.txt'&&!n.dirty&&n.text==='第一行\\n第二行'")
    assert state()["path"] == original
    frame.wait_for_function("desktop.snapshot().windows[0]?.app==='note'")
    frame.evaluate("desktop.apps.send('note','launch')")
    page.wait_for_timeout(350)
    assert frame.evaluate("desktop.snapshot().windows[0]?.app==='note'")
    replace("重新编辑")
    page.keyboard.press("Control+s")
    wait("!n.dirty")
    assert read(original) == "\ufeff重新编辑"
    frame.evaluate("desktop.apps.send('note','save')")
    page.wait_for_timeout(350)
    assert frame.evaluate("desktop.snapshot().windows[0]?.app==='note'")
    frame.evaluate("p=>desktop.files.rename(p,'改名.txt')", original)
    replace("改名后继续保存")
    item("note.file").click()
    page.screenshot(path=OUT / (frame.name + "-menu.png"))
    item("note.menu.save").click()
    assert read(renamed) == "\ufeff改名后继续保存"
    assert not frame.evaluate("p=>desktop.files.exists(p)", original)
    replace("取消后保留草稿")
    item("note.close").click()
    item("note.confirm.cancel").click()
    assert state()["dirty"] and state()["text"] == "取消后保留草稿"
    assert read(renamed) == "\ufeff改名后继续保存"
    page.keyboard.press("Control+Shift+s")
    item("note.save.name").fill("备份")
    item("note.save.ok").click()
    assert read(copy) == "保留"
    item("note.save.cancel").click()
    assert state()["path"] == renamed
    item("note.file").click()
    item("note.menu.saveAs").click()
    item("note.save.name").fill("备份.txt")
    item("note.save.ok").click()
    item("note.save.ok").click()
    wait("n.name==='备份.txt'&&!n.dirty")
    assert read(copy) == "\ufeff取消后保留草稿"
    close()
    item("desktop.item.备份.txt").dblclick()
    wait("n.name==='备份.txt'&&n.text==='取消后保留草稿'")
    replace("我的修改")
    frame.evaluate("p=>desktop.files.write(p,'别处的修改')", copy)
    page.keyboard.press("Control+s")
    item("note.save.cancel").click()
    assert read(copy) == "别处的修改"
    frame.evaluate("p=>{desktop.files.delete(p);desktop.files.write(p,'同名新文件')}", copy)
    page.keyboard.press("Control+s")
    item("note.save.name").fill("独立副本")
    item("note.save.ok").click()
    wait("n.name==='独立副本.txt'&&!n.dirty")
    assert read(copy) == "同名新文件"
    assert read(prefix + "独立副本.txt") == "\ufeff我的修改"
    item("note.file").click()
    item("note.menu.open").click()
    frame.locator('[data-picker="note.open"] button').filter(has_text="改名.txt").first.click()
    item("note.open.ok").click()
    wait("n.name==='改名.txt'")
    replace("不要保存")
    item("note.close").click()
    item("note.confirm.discard").click()
    frame.wait_for_function("!desktop.snapshot().windows.some(v=>v.app==='note')")
    assert read(renamed) == "\ufeff改名后继续保存"
    item("desktop.note").dblclick()
    wait("!n.path&&!n.text")
    replace("无标题")
    item("note.close").click()
    item("note.confirm.save").click()
    item("note.save.name").fill("第一份")
    item("note.save.ok").click()
    frame.wait_for_function("!desktop.snapshot().windows.some(v=>v.app==='note')")
    assert read(prefix + "第一份.txt") == "无标题"
    item("desktop.item.改名.txt").dblclick()
    wait("n.name==='改名.txt'")
    replace("等待恢复的草稿")
    print(frame.name, "PASS open, rename, save, cancel, save as, conflicts, close", flush=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        errors = []

        def fresh():
            page = browser.new_page(color_scheme="dark", locale="zh-CN", service_workers="block")
            page.set_default_timeout(8000)
            page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
            return page, Studio(page, SYSTEMS)

        page, studio = fresh()
        try:
            for name in SYSTEMS:
                check(page, studio.select(name))
            data = Director(page, studio, None).snapshot()
            page.close()
            page, studio = fresh()
            Director(page, studio, None).resume(data)
            for name in SYSTEMS:
                frame = studio.select(name)
                frame.wait_for_function("desktop.apps.send('note','state')?.text==='等待恢复的草稿'")
                assert frame.evaluate("desktop.apps.send('note','state').dirty")
                frame.locator('[data-control="note.input"]:visible').first.click()
                page.keyboard.press("Control+s")
                frame.wait_for_function("!desktop.apps.send('note','state').dirty")
                assert frame.evaluate("""()=>new TextDecoder().decode(
                    desktop.files.read(desktop.files.desktop+'/改名.txt'))==='等待恢复的草稿'""")
            assert not errors, errors
            print("PASS restored drafts and original file identities")
        except Exception:
            if not page.is_closed():
                page.screenshot(path=OUT / "failure.png")
            print(errors)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
