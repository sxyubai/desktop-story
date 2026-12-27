"""Real pointer drags across native and story surfaces on disposable virtual disks."""
from qq_file_check import prepare, story, click, app, OUT, sync_playwright, run_actions

with sync_playwright() as pw:
    browser,page,studio,win,xp,errors=prepare(pw)
    def run(*steps):
        run_actions(page,list(steps),studio=studio)
    def drag(src,dst,effect=None):
        print(src,"→",dst,flush=True)
        before=len(page.music_track.effects)
        run({"dragFrom":src,"dragTo":dst,"effect":effect,"duration":.24})
        page.wait_for_timeout(250)
        sounds=[e for e in page.music_track.effects[before:] if e["kind"] in ("click","release")]
        assert [e["kind"] for e in sounds]==["click","release"],sounds
        assert sounds[0]["pair"]==sounds[1]["pair"] and sounds[1]["at"]-sounds[0]["at"]>=230,sounds
        assert sounds[0].get("sample")==sounds[1].get("sample")
    def seed(frame):
        frame.evaluate("""()=>{
            const f=desktop.files
            f.mkdir(f.desktop+'/归档')
            f.link(f.desktop+'/测试.wav','dad2008')
            f.write(f.desktop+'/说明.txt','文字')
        }""")
        page.wait_for_timeout(350)

    page.music_track.start()
    for os in ["xp","w11"]:
        frame=studio.select(os)
        frame.evaluate("()=>{desktop.director.sound(.4);desktop.xpSound?.set({input:.4})}")
        seed(frame)
        before=frame.evaluate("desktop.files.stat(desktop.files.desktop+'/说明.txt').id")
        drag("desktop.item.说明.txt","desktop.item.归档")
        assert frame.evaluate("desktop.files.stat(desktop.files.desktop+'/归档/说明.txt').id")==before
        assert frame.evaluate("""()=>{
          const f=desktop.files
          return !f.exists(f.desktop+'/说明.txt')&&f.exists(f.desktop+'/归档/说明.txt')
        }""")
        drag("desktop.item.测试.wav","desktop.item.归档","copy")
        assert frame.evaluate("""()=>{
          const f=desktop.files
          return f.read(f.desktop+'/测试.wav').toBase64()===f.read(f.desktop+'/归档/测试.wav').toBase64()
        }""")
        # Hold Ctrl before pressing an already selected item; releasing the drag must not deselect it early.
        frame.evaluate("desktop.files.write(desktop.files.desktop+'/留存.txt','保留')")
        tile=frame.locator('[data-control="desktop.item.留存.txt"]')
        tile.click()
        page.keyboard.down("Control")
        try:
            tile.hover()
            page.mouse.down()
            page.mouse.move(*frame.evaluate("desktop.drag.point('desktop.item.归档')"),steps=8)
            assert frame.evaluate("desktop.drag.preview()?.effect")== "copy"
            page.mouse.up()
        finally:
            page.keyboard.up("Control")
        assert frame.evaluate("""()=>{
            const f=desktop.files,d=f.desktop
            return f.stat(d+'/留存.txt').id!==f.stat(d+'/归档/留存.txt').id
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
        {"file":"write","args":["D:/妈妈/跨盘.txt","跨盘移动"]},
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
    assert win.evaluate("""()=>{
      const f=desktop.files
      return f.stat('D:/妈妈/爸爸唱歌.wav').id!==f.stat(f.desktop+'/爸爸唱歌.wav').id
    }""")
    drag("files.item.跨盘.txt","desktop.grid","move")
    assert win.evaluate("!desktop.files.exists('D:/妈妈/跨盘.txt')&&desktop.files.exists(desktop.files.desktop+'/跨盘.txt')")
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
    assert win.evaluate("desktop.apps.send('gpt','state').map(m=>m.role)")==["user"]
    win.evaluate("desktop.apps.send('gpt','inspectAudio',{lastAttachment:true})")
    win.wait_for_function("desktop.apps.send('gpt','state').at(-1)?.result?.seconds===7")
    assert not xp.evaluate("desktop.files.exists(desktop.files.desktop+'/爸爸唱歌.wav')")
    assert not errors,errors
    print("PASS system drag")
    browser.close()
