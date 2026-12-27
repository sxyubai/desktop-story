"""Session migration and new shell services with no external accounts or real files."""
from pathlib import Path
from tempfile import TemporaryDirectory
from qq_file_check import prepare,app,wait_count,story,click,sync_playwright,OUT

def execute(pw,directory):
    b,p,s,w,x,errors=prepare(pw)
    p.set_default_timeout(5500)
    for f in [w,x]:
        f.evaluate("""()=>{
          desktop.apps.send('files','arrange',{snap:false})
          desktop.apps.send('files','position',{targets:['desktop.qq'],x:613,y:325})
          desktop.files.write('D:/测试.txt',desktop.files.machineId)
        }""")
    app(x,"open",id="man")
    offer=app(x,"sendFile",path="D:/晚安.wav")
    wait_count(w,1)
    assert w.evaluate("desktop.notifications.state().records.some(n=>n.app==='qq')")
    w.locator('[data-control="task.notifications"]').click()
    p.screenshot(path=OUT/"center.png")
    w.locator('[data-control="notifications.item.qq-dad"]').click()
    p.wait_for_timeout(380)
    app(w,"draft",text="待确认的文件")
    w.evaluate("desktop.apps.send('notifications','quiet',{value:true})")
    w.evaluate("desktop.apps.send('picker','saveText',{filename:'记录.txt',text:'测试存档'})")
    w.locator('[data-control="picker.ok"]').click()
    assert w.evaluate("desktop.files.exists(desktop.files.desktop+'/记录.txt')")
    w.evaluate("desktop.apps.send('picker','saveText',{filename:'记录.txt',text:'禁止静默覆盖'})")
    w.locator('[data-control="picker.ok"]').click()
    assert w.locator('[data-picker="picker"]').is_visible()
    w.locator('[data-control="picker.cancel"]').click()
    assert w.evaluate("new TextDecoder().decode(desktop.files.read(desktop.files.desktop+'/记录.txt'))")=="测试存档"
    w.evaluate("desktop.apps.send('gpt','launch')")
    p.wait_for_timeout(400)
    click(w,"gpt.attach")
    click(w,"gpt.addFile")
    click(w,"gpt.pick.item.D")
    from urllib.parse import quote
    click(w,"gpt.pick.item."+quote("测试.txt"))
    click(w,"gpt.pick.ok")
    assert story(w).locator('[data-control="gpt.removeFile"]').count()==1
    w.evaluate(r"""()=>{
      const g=(op,data)=>desktop.apps.send('gpt',op,data)
      g('newChat');g('ask',{text:'第二条线索'});g('reply',{text:'## 摘要\n**请核实**',cps:120})
    }""")
    w.wait_for_function("desktop.apps.send('gpt','state').at(-1)?.status==='done'")
    assert story(w).locator('#gpt-thread strong').inner_text()=="请核实"
    w.evaluate("desktop.apps.send('gpt','select',{id:'1'})")
    assert story(w).locator('[data-control="gpt.removeFile"]').count()==1
    x.evaluate("desktop.apps.open({path:'D:/晚安.wav'});desktop.music.stop()")
    for f in [x,w]:
        s.disk_snapshot("连续性",directory=directory,frame=f,session=True)
    assert not errors,errors
    b.close()

    b,p,s,w,x,errors=prepare(pw)
    assert not app(w,"state")["dialogs"][0]["messages"]
    for f in [x,w]:
        s.disk_snapshot("连续性",directory=directory,frame=f,load=True,session=True)
        assert not f.evaluate("desktop.iconLayout.snap")
        assert f.evaluate("desktop.iconLayout.snapshot().positions[0][0]")== "desktop.qq"
        assert f.evaluate("new TextDecoder().decode(desktop.files.read('D:/测试.txt'))===desktop.files.machineId")
    assert x.evaluate("desktop.music.state().name")=="晚安.wav"
    assert not x.evaluate("desktop.music.state().playing")
    assert w.evaluate("desktop.notifications.state().quiet")
    assert story(w).locator('[data-control="gpt.removeFile"]').count()==1
    assert w.evaluate("desktop.apps.send('gpt','chats')[0].title")=="第二条线索"
    assert app(w,"state")["dialogs"][0]["draft"]=="待确认的文件"
    assert app(w,"media",id=offer["id"])["status"]=="pending"
    dest=app(w,"accept",id=offer["id"])
    assert w.evaluate("p=>desktop.files.read(p).length",dest)==672044
    assert w.evaluate("""()=>{
      const snapshot=desktop.session.save()
      snapshot.state.icons.positions=[['a',[null,6]]]
      try{desktop.session.load(snapshot)}catch{
        return desktop.files.exists('D:/测试.txt')&&desktop.iconLayout.snapshot().positions[0][0]==='desktop.qq'
      }
    }""")
    assert not errors,errors
    b.close()
    print("PASS native and embedded pickers, save confirmation, notifications, restart, QQ pending bytes, icon layout and rollback")

if __name__=="__main__":
    with TemporaryDirectory() as temp,sync_playwright() as pw:
        execute(pw,Path(temp))
