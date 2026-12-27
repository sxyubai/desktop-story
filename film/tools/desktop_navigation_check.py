"""Exercise Explorer commands and crowded desktops with actual keyboard and pointer input."""
from studio import FILM, SYSTEMS, Studio, sync_playwright

OUT = FILM / "out/studio/desktop-navigation"
NORMAL = {"width": 1280, "height": 720}
SMALL = {"width": 960, "height": 540}


def check_files(page, frame):
    def control(key):
        return frame.locator(f'[data-control="{key}"]:visible').first

    def selected():
        return frame.evaluate("desktop.apps.send('files','selection')")

    def address():
        return control("files.address").input_value()

    def go(path):
        key("Control+l")
        field = control("files.address")
        assert field.evaluate("el=>el===document.activeElement&&el.selectionEnd===el.value.length&&!el.selectionStart")
        page.keyboard.insert_text(path)
        key("Enter")
        assert address() == path.replace("/", "\\")

    def names():
        return frame.evaluate("desktop.files.list('D:/target').map(f=>f.name).sort()")

    key = page.keyboard.press
    frame.evaluate("""()=>{
      const fs=desktop.files
      fs.mkdir('D:/source')
      fs.mkdir('D:/target')
      fs.write('D:/source/alpha.txt','a')
      fs.write('D:/source/beta.txt','b')
      fs.write('D:/source/gamma.txt','c')
      fs.write('D:/target/BETA.txt','original')
    }""")
    control("desktop.files").dblclick()
    control("files.side.D").click()
    control("files.item.source").dblclick()
    control("files.item.alpha.txt").click()
    forward = "ArrowRight" if frame.name == "w11" else "ArrowDown"
    key("Shift+" + forward)
    assert selected() == ["alpha.txt", "beta.txt"], selected()
    key("Control+c")
    key("Alt+ArrowUp")
    assert address() == "D:\\"
    key("Alt+ArrowLeft")
    assert address() == "D:\\source"
    key("Alt+ArrowRight")
    assert address() == "D:\\"
    go("D:/target")
    key("Control+v")
    assert control("files.ok").inner_text() == "保留两者"
    assert names() == ["BETA.txt"]
    page.screenshot(path=OUT / f"{frame.name}-conflict.png")
    control("files.cancel").click()
    assert names() == ["BETA.txt"]
    key("Control+v")
    control("files.ok").click()
    assert names() == ["BETA.txt", "alpha.txt", "beta - 副本.txt"]
    assert set(selected()) == {"alpha.txt", "beta - 副本.txt"}
    ids = frame.evaluate("desktop.files.list('D:/target').map(f=>f.id).sort()")
    key("Control+z")
    assert names() == ["BETA.txt"]
    assert frame.evaluate("desktop.files.trash().length===2")
    key("Control+y")
    assert ids == frame.evaluate("desktop.files.list('D:/target').map(f=>f.id).sort()")
    assert frame.evaluate("""()=>{
      const read=name=>new TextDecoder().decode(desktop.files.read('D:/target/'+name))
      return read('beta.txt')==='original'&&read('beta - 副本.txt')==='b'&&read('alpha.txt')==='a'
    }""")
    key("Control+v")
    frame.evaluate("desktop.files.copy('D:/source/gamma.txt')")
    control("files.ok").click()
    assert "剪贴板已更改" in frame.locator("dialog[open]").inner_text()
    control("files.ok").click()
    assert "gamma.txt" not in names()

    go("D:/source")
    key("Home")
    assert selected() == ["alpha.txt"]
    key("Control+c")
    key("Control+v")
    key("Control+v")
    assert selected() == ["alpha - 副本 (2).txt"], selected()
    assert frame.evaluate("""()=>{
      const fs=desktop.files,items=fs.list('D:/source').filter(v=>v.name.startsWith('alpha'))
      return items.length===3&&new Set(items.map(v=>v.id)).size===3&&
        items.every(v=>new TextDecoder().decode(fs.read(v.path))==='a')
    }""")
    key("End")
    assert selected() == ["gamma.txt"]
    key("Control+Shift+n")
    control("files.name").fill("logs.1")
    key("Enter")
    frame.evaluate("desktop.files.write('D:/source/logs.1/nested.txt','test')")
    control("files.item.logs.1").click()
    key("Control+c")
    key("Control+v")
    assert frame.evaluate("desktop.files.exists('D:/source/logs.1 - 副本/nested.txt')")
    control("files.item.beta.txt").click()
    key("Control+x")
    go("D:/target")
    key("Control+v")
    key("Escape")
    assert frame.evaluate("desktop.files.clipboard().cut && desktop.files.exists('D:/source/beta.txt')")
    key("Control+v")
    control("files.ok").click()
    assert frame.evaluate("""()=>!desktop.files.clipboard()&&!desktop.files.exists('D:/source/beta.txt')
        &&desktop.files.exists('D:/target/beta - 副本 (2).txt')""")
    key("Control+z")
    assert frame.evaluate("desktop.files.exists('D:/source/beta.txt')")
    key("Control+Shift+z")
    assert selected() == ["beta - 副本 (2).txt"]
    key("F2")
    control("files.name").fill("edited.txt")
    key("Enter")
    assert "edited.txt" in names()
    key("Control+z")
    assert "edited.txt" not in names()
    key("Control+y")
    assert "edited.txt" in names()
    key("Control+l")
    key("Delete")
    assert not frame.locator("dialog[open]").count()
    key("Escape")
    assert address() == "D:\\target"
    control("files.close").click()
    frame.wait_for_function("!desktop.snapshot().windows.length")
    print(frame.name, "keyboard, copy, cut, collision handling, undo and redo PASS", flush=True)


def check_desktop(page, frame):
    def grid(expr):
        return frame.evaluate("()=>{const g=document.querySelector('.zf-desk');return " + expr + "}")

    def selected():
        return frame.evaluate("desktop.apps.send('files','selection',{desktop:true})")

    def check_grid():
        assert grid("""[...g.children].every((el,i,all)=>{
          const r=el.getBoundingClientRect()
          return r.top>=0&&r.bottom<=g.clientHeight&&el.offsetLeft>=0&&el.offsetLeft+el.offsetWidth<=g.scrollWidth&&
            all.slice(i+1).every(other=>{
              const b=other.getBoundingClientRect()
              return r.right<=b.left||r.left>=b.right||r.bottom<=b.top||r.top>=b.bottom
            })
        })""")

    frame.evaluate("""()=>{
      const fs=desktop.files
      fs.importFiles(fs.desktop,Array.from({length:111},(_,i)=>({
        name:'sample'+i+'.txt',bytes:new Uint8Array([65])
      })))
    }""")
    assert grid("g.classList.contains('zf-overflow')&&g.scrollWidth>g.clientWidth")
    check_grid()
    after_scroll = "document.querySelector('.zf-desk').scrollLeft"
    page.mouse.move(800, 360)
    page.mouse.wheel(0, 4000)
    frame.wait_for_function(after_scroll + ">0")
    frame.wait_for_function("""()=>{const g=document.querySelector('.zf-desk')
      return g.scrollLeft+g.clientWidth>=g.scrollWidth-1}""")
    last = frame.locator('[data-control="desktop.item.sample110.txt"]')
    box = last.bounding_box()
    assert 0 < box["x"] < NORMAL["width"] - box["width"] + 1, box
    page.mouse.click(box["x"] + 30, box["y"] + 22)
    assert selected() == ["sample110.txt"], selected()
    page.keyboard.press("Home")
    frame.wait_for_function(after_scroll + "<=5")
    page.keyboard.press("End")
    assert selected() == ["sample110.txt"]
    assert grid("g.scrollLeft>0")
    frame.evaluate("desktop.files.write('D:/unrelated.txt','test')")
    assert grid("g.scrollLeft>0")
    page.set_viewport_size(SMALL)
    frame.wait_for_function("document.querySelector('.zf-desk').clientWidth===960")
    page.wait_for_timeout(150)
    check_grid()
    page.keyboard.press("Home")
    page.keyboard.press("End")
    assert selected() == ["sample110.txt"]
    box = last.bounding_box()
    assert 0 <= box["x"] <= SMALL["width"] - box["width"] + 1, box
    page.screenshot(path=OUT / f"{frame.name}-small.png")
    # Drag from the scrolled viewport and restore the saved position.
    page.mouse.move(box["x"] + 30, box["y"] + 20)
    page.mouse.down()
    page.mouse.move(450, 160, steps=18)
    page.mouse.up()
    frame.wait_for_function("""()=>{const r=document.querySelector('[data-control="desktop.item.sample110.txt"]').getBoundingClientRect()
      return Math.abs(r.x+r.width/2-450)<50}""")
    saved = frame.evaluate("desktop.saveLayout()")
    old_left = last.evaluate("el=>el.offsetLeft")
    frame.evaluate("desktop.apps.send('files','arrange',{auto:true})")
    frame.evaluate("data=>desktop.restoreLayout(data)", saved)
    assert last.evaluate("el=>el.offsetLeft") == old_left
    check_grid()
    page.set_viewport_size(NORMAL)
    frame.wait_for_function("document.querySelector('.zf-desk').clientWidth===1280")
    page.wait_for_timeout(150)
    check_grid()
    frame.evaluate("""()=>{
        const fs=desktop.files
        fs.batch('delete',fs.list(fs.desktop).filter(v=>v.name.startsWith('sample')).map(v=>v.id))
    }""")
    assert grid("!g.classList.contains('zf-overflow')&&!g.scrollLeft")
    check_grid()
    print(frame.name, "111 files, wheel, keyboard, resize, drag and layout restore PASS", flush=True)


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(viewport=NORMAL, locale="zh-CN", service_workers="block", color_scheme="dark")
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
        try:
            studio = Studio(page, SYSTEMS)
            page.set_default_timeout(6000)
            for name in SYSTEMS:
                frame = studio.select(name)
                if name == "w11":
                    frame.evaluate("desktop.theme.set('light')")
                check_files(page, frame)
                if name == "w11":
                    frame.evaluate("desktop.theme.set('dark')")
                check_desktop(page, frame)
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print(errors, flush=True)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
