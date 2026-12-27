"""Two-way drag through a clipped remote viewport. No real clipboard access."""
from studio import Studio, run_actions, FILM, sync_playwright


def main():
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="msedge")
        p=b.new_page(viewport={"width":1280,"height":720},color_scheme="dark",locale="zh-CN",service_workers="block")
        p.set_default_timeout(7500)
        errors=[]
        p.on("pageerror",lambda e:errors.append(e.stack))
        s=Studio(p,["w11","xp"],shoot=True)
        w,x=s.frames.values()
        def run(*steps):
            run_actions(p,list(steps),studio=s)
        try:
            run({"app":"remote"},{"remote":"host"})
            w.evaluate("desktop.apps.send('clipboard','text',{text:'private'})")
            assert x.evaluate("!desktop.clipboard.read()")
            run({"shareRemote":True})
            w.evaluate("desktop.apps.send('clipboard','text',{text:'镜头 A'})")
            x.wait_for_function("desktop.clipboard.read()?.text==='镜头 A'")
            x.evaluate("""()=>{
              const f=desktop.files
              f.mkdir('D:/旅行');f.write('D:/旅行/照片.txt','照片');f.write('D:/note.txt','内容')
              desktop.apps.send('clipboard','copy',{paths:['D:/旅行','D:/note.txt'],cut:true})
            }""")
            w.wait_for_function("desktop.clipboard.hasFiles()")
            w.evaluate("desktop.apps.send('clipboard','paste',{path:'D:/'})")
            assert w.evaluate("new TextDecoder().decode(desktop.files.read('D:/旅行/照片.txt'))")== "照片"
            assert x.evaluate("desktop.files.exists('D:/note.txt')")
            w.evaluate("""()=>{
              const fs=desktop.files
              try{desktop.clipboard.pasteAt('D:/');throw Error('overwrite')}catch(e){if(!e.message.includes('同名'))throw e}
              fs.write(fs.desktop+'/主机.txt','from win')
            }""")
            x.evaluate("desktop.files.write(desktop.files.desktop+'/远端.txt','from xp')")
            run({"target":"remote.resize","dx":-260,"dy":-135},{"target":"remote.title","dx":190,"dy":35},{"wait":220})
            run({"dragFrom":"desktop.item.主机.txt","dragTo":"desktop.grid","toSystem":"xp"})
            assert x.evaluate("new TextDecoder().decode(desktop.files.read(desktop.files.desktop+'/主机.txt'))")=="from win"
            run({"remote":"xp"},{"dragFrom":"desktop.item.远端.txt","dragTo":"desktop.grid","toSystem":"w11"})
            assert w.evaluate("new TextDecoder().decode(desktop.files.read(desktop.files.desktop+'/远端.txt'))")=="from xp"
            run({"remote":"host"})
            s.network("w11",{"latency":5000})
            w.evaluate("desktop.apps.send('clipboard','text',{text:'过期的共享内容'})")
            p.wait_for_function("studio.transit.remotePending()")
            run({"shareRemote":False})
            assert not p.evaluate("studio.transit.remotePending()")
            assert p.evaluate("studio.network.state('w11').pending===0 && studio.network.state('xp').pending===0")
            s.network("w11",{"latency":0})
            assert not w.evaluate("desktop.clipboard.read()?.remote")
            run({"shareRemote":True},{"linkUp":False},{"linkUp":True})
            assert not p.evaluate("studio.sharing()")
            assert not errors,errors
            print("PASS linked clipboard text, folder batch, no overwrite, bidirectional drag, cancel in-flight copy")
        finally:
            p.screenshot(path=FILM/"out/studio/cross.png")
            print(errors)
            b.close()


if __name__=="__main__":
    main()
