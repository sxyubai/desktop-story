"""Real pointer drags across native and story surfaces on disposable virtual disks."""
from qq_file_check import prepare, story, click, app, OUT, sync_playwright, run_actions

with sync_playwright() as pw:
    browser,page,studio,win,xp,errors=prepare(pw)
    def run(*steps):
        run_actions(page,list(steps),studio=studio)
    def drag(src,dst,effect="copy"):
        print(src,"→",dst,flush=True)
        run({"dragFrom":src,"dragTo":dst,"effect":effect,"duration":.24})
        page.wait_for_timeout(250)
    def seed(frame):
        frame.evaluate("""()=>{
            const f=desktop.files
            f.mkdir(f.desktop+'/归档')
            f.link(f.desktop+'/测试.wav','dad2008')
            f.write(f.desktop+'/说明.txt','文字')
        }""")
        page.wait_for_timeout(350)

    for os in ["xp","w11"]:
        frame=studio.select(os)
        seed(frame)
        drag("desktop.item.说明.txt","desktop.item.归档","move")
        assert frame.evaluate("""()=>{
          const f=desktop.files
          return !f.exists(f.desktop+'/说明.txt')&&f.exists(f.desktop+'/归档/说明.txt')
        }""")
        drag("desktop.item.测试.wav","desktop.item.归档")
        assert frame.evaluate("""()=>{
          const f=desktop.files
          return f.read(f.desktop+'/测试.wav').toBase64()===f.read(f.desktop+'/归档/测试.wav').toBase64()
        }""")
        run({"app":"music"},{"wait":450},{"target":"music.title","dx":360})
        drag("desktop.item.测试.wav","music.list")
        assert frame.evaluate("desktop.music.state().count")==1
        frame.evaluate("desktop.files.link(desktop.files.desktop+'/追加.wav','dad2008')")
        drag("desktop.item.追加.wav","music.list")
        assert frame.evaluate("desktop.music.state().count===2&&!desktop.music.state().playing")
        run({"target":"music.close"},{"wait":300})
    run({"app":"qq"},{"wait":450},{"target":"qq.title","dx":230})
    drag("desktop.item.测试.wav","qq.composer")
    assert not app(win,"state")["dialogs"][0]["messages"]
    click(win,"qq.pick.cancel")
    drag("desktop.item.测试.wav","qq.composer")
    click(win,"qq.pick.send")
    assert app(win,"state")["dialogs"][0]["messages"][-1]["attachment"]["name"]=="测试.wav"
    run({"target":"qq.close"},{"wait":350},{"app":"gpt"},{"wait":400},{"target":"gpt.title","dx":135})
    drag("desktop.item.测试.wav","gpt.composer")
    # A new receiver has no entry in Studio's app list or any source adapter.
    win.evaluate("""()=>{
        const box=document.createElement('div')
        box.style.cssText='position:fixed;left:185px;top:300px;width:95px;height:80px;z-index:100010'
        box.id='testInbox'
        document.body.append(box)
        desktop.drag.target(box,'test.inbox',{
          accept:data=>data.kind==='file'&&'copy',
          drop:data=>{box.textContent=desktop.apps.lookup(data).name}
        })
    }""")
    drag("gpt.file.测试.wav","test.inbox")
    assert win.locator("#testInbox").inner_text()=="测试.wav"
    win.evaluate("document.getElementById('testInbox').remove()")
    click(win,"gpt.removeFile")
    run({"file":"mkdir","args":["D:/妈妈"]},
        {"file":"link","args":["D:/妈妈/爸爸唱歌.wav","dad2008"]},
        {"file":"write","args":["D:/妈妈/儿歌光盘封面.txt","末曲  ______"]},
        {"app":"files","verb":"open","data":{"path":"D:/妈妈"}},{"wait":600})
    win.evaluate("""()=>{
      const l=desktop.saveLayout()
      Object.assign(l.native[0].geometry,{left:'10px',top:'30px',width:'560px',height:'470px'})
      desktop.restoreLayout(l)
    }""")
    page.wait_for_timeout(500)
    assert win.evaluate("!document.elementFromPoint(45,210).closest('.zf-item')")
    page.screenshot(path=OUT/"drag-source.png")
    win.locator('[data-control="files.item.爸爸唱歌.wav"]').hover()
    page.mouse.down()
    page.mouse.move(*win.evaluate("desktop.drag.point('gpt.composer')"),steps=10)
    assert win.evaluate("desktop.drag.preview()?.target")=="gpt.composer"
    page.keyboard.press("Escape")
    page.mouse.up()
    assert not story(win).locator('[data-control="gpt.removeFile"]').count()
    drag("files.item.爸爸唱歌.wav","desktop.grid")
    assert win.evaluate("desktop.files.exists(desktop.files.desktop+'/爸爸唱歌.wav')")
    try:
        drag("files.item.爸爸唱歌.wav","desktop.grid")
    except RuntimeError as exc:
        assert "接收区域不可用" in str(exc)
    else:
        raise AssertionError("同名文件未被拒绝")
    drag("files.item.爸爸唱歌.wav","gpt.composer")
    page.screenshot(path=OUT/"drag-draft.png")
    assert not win.evaluate("desktop.apps.send('gpt','state').length")
    click(win,"gpt.send")
    win.wait_for_function("desktop.apps.send('gpt','state').at(-1)?.result?.seconds===7")
    assert not xp.evaluate("desktop.files.exists(desktop.files.desktop+'/爸爸唱歌.wav')")
    assert not errors,errors
    print("PASS system drag")
    browser.close()
