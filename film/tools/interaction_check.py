"""Two real desktop shells, fresh data only. Exercise native keyboard, pointer and script paths."""
from studio import Studio, SYSTEMS, FILM, sync_playwright, run_actions

OUT=FILM/"out/studio/interaction"
OUT.mkdir(parents=True,exist_ok=True)

def check(page,s,name):
    f=s.select(name)
    story=next(frame for frame in f.child_frames if frame.name=="story")
    def item(key):
        return f.locator(f'[data-control="{key}"]:visible').first
    def tile(label):
        return item("desktop.item."+label)
    def selected():
        return f.evaluate("desktop.apps.send('files','selection',{desktop:true})")
    def key(shortcut):
        page.keyboard.press(shortcut)
        page.wait_for_timeout(80)
    def shot(label):
        page.screenshot(path=OUT/f"{name}-{label}.png")
    page.wait_for_timeout(300)
    f.evaluate("""()=>{
      const fs=desktop.files,d=fs.desktop
      fs.mkdir(d+'/归档')
      for(const n of ['甲','乙','丙'])fs.write(d+'/'+n+'.txt',n)
      fs.write('D:/记录.txt','旧记录')
      fs.mkdir('D:/冲突')
      fs.write('D:/冲突/乙.txt','保留')
      if(desktop.clipboard.read())throw Error('出现跨机剪贴板')
    }""")
    tile("甲.txt").click()
    tile("乙.txt").click(modifiers=["Control"])
    assert set(selected())=={"甲.txt","乙.txt"},selected()
    key("Control+c")
    assert len(f.evaluate("desktop.clipboard.read().refs"))==2
    assert f.evaluate("""()=>{
        const fs=desktop.files
        try{fs.paste('D:/冲突')}catch{
          return !fs.exists('D:/冲突/甲.txt')&&new TextDecoder().decode(fs.read('D:/冲突/乙.txt'))==='保留'
        }
    }""")
    tile("甲.txt").click(button="right")
    shot("menu")
    assert item("files.menu.rename").count()==0
    item("files.menu.copy").click()
    run_actions(page,[{"dragFrom":"desktop.item.甲.txt","dragTo":"desktop.item.归档","duration":.3}],studio=s)
    assert f.evaluate("desktop.files.list(desktop.files.desktop+'/归档').length===2")
    tile("归档").dblclick()
    page.wait_for_timeout(540)
    item("files.item.甲.txt").click()
    item("files.item.乙.txt").click(modifiers=["Shift"])
    key("Control+x")
    assert f.evaluate("desktop.files.clipboard().cut&&desktop.files.clipboard().ids.length===2")
    item("files.side.D").click()
    key("Control+v")
    assert f.evaluate("desktop.files.exists('D:/甲.txt')&&desktop.files.exists('D:/乙.txt')&&!desktop.files.clipboard()")
    item("files.item.甲.txt").click()
    item("files.item.乙.txt").click(modifiers=["Control"])
    key("Delete")
    item("files.ok").click()
    assert f.evaluate("desktop.files.trash().length===2")
    item("files.side.bin").click()
    key("Control+a")
    item("files.item.甲.txt").click(button="right")
    item("files.menu.undo").click()
    assert f.evaluate("desktop.files.trash().length===0&&desktop.files.exists('D:/甲.txt')")
    item("files.close").click()
    page.wait_for_timeout(460)
    print(name,"batch OK",flush=True)
    a=item("desktop.qq")
    before=a.bounding_box()
    run_actions(page,[{"target":"desktop.qq","dx":420,"dy":120,"duration":.35}],studio=s)
    assert a.bounding_box()["x"]>before["x"]+250,a.bounding_box()
    saved=f.evaluate("desktop.saveLayout()")
    f.evaluate("desktop.apps.send('files','arrange',{auto:true})")
    assert a.bounding_box()["x"]==before["x"]
    f.evaluate("data=>desktop.restoreLayout(data)",saved)
    assert a.bounding_box()["x"]>before["x"]+250
    page.mouse.click(920,350,button="right")
    item("files.menu.snap").click()
    assert not f.evaluate("desktop.iconLayout.snap")
    page.mouse.move(600,500)
    page.mouse.down()
    page.mouse.move(12,9,steps=15)
    shot("marquee")
    page.mouse.up()
    assert len(selected())>=4,selected()
    assert f.evaluate("""()=>{
      const all=[...document.querySelectorAll('.zf-desk .zf-item')].map(el=>el.getBoundingClientRect())
      return all.every((r,i)=>all.slice(i+1).every(b=>r.right<=b.x||b.right<=r.x||r.bottom<=b.y||b.bottom<=r.y))
    }""")
    page.mouse.click(920,350)
    assert not selected()
    print(name,"layout OK",flush=True)
    f.evaluate("desktop.apps.send('qq','launch')")
    page.wait_for_timeout(500)
    input_box=story.locator('[data-control="qq.input"]:visible').first
    input_box.click()
    page.keyboard.insert_text("晚安，明天见")
    key("Control+a")
    key("Control+x")
    assert f.evaluate("desktop.clipboard.read().text")=="晚安，明天见"
    key("Control+v")
    assert "晚安，明天见" in input_box.inner_text(),input_box.inner_text()
    f.evaluate("desktop.apps.send('clipboard','copy',{paths:['D:/记录.txt']})")
    key("Control+v")
    story.locator('[data-control="qq.pick.cancel"]').click()
    if name=="w11":
        f.evaluate("desktop.apps.send('gpt','launch')")
        page.wait_for_timeout(500)
        story.locator('[data-control="gpt.input"]').click()
        f.evaluate("desktop.apps.send('clipboard','copy',{paths:['D:/甲.txt','D:/乙.txt']})")
        key("Control+v")
        assert story.locator('[data-control="gpt.removeFile"]').count()==2
        shot("attachments")
    print(name,"clipboard OK",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="msedge")
        p=b.new_page(viewport=dict(width=1280,height=720),color_scheme="dark",locale="zh-CN",service_workers="block")
        errors=[]
        p.on("pageerror",lambda e:errors.append(e.stack))
        studio=Studio(p,SYSTEMS,shoot=True)
        p.set_default_timeout(4500)
        try:
            for system in SYSTEMS:
                check(p,studio,system)
            assert not errors,errors
        except Exception:
            p.screenshot(path=OUT/"failure.png")
            print(errors,flush=True)
            raise
        finally:
            b.close()
