from pathlib import Path
import hashlib
from tempfile import TemporaryDirectory
from studio import Studio, SYSTEMS, run_actions, sync_playwright, FILM

CHECK = r"""()=>{
 const f=desktop.files, dir='D:/音乐/旧录音', wav=dir+'/爸爸.wav'
 function ok(x,msg){if(!x)throw Error(msg)}
 function reject(fn){try{fn()}catch{return}throw Error('未拒绝无效操作')}
 ok(f.drives().length===2,'磁盘')
 const src=f.link(wav,'dad2008',{size:777,modified:'2008-01-02T03:04:05Z'})
 ok(src.size===777 && src.actualSize>0,'录音')
 ok(f.stat('d:\\音乐\\旧录音\\爸爸.WAV').id===src.id,'路径')
 f.copy(wav)
 const cp=f.paste(f.desktop)
 ok(cp.id!==src.id && cp.modified===src.modified,'复制')
 reject(()=>f.paste(f.desktop))
 reject(()=>f.rename(wav,'../bad'))
 reject(()=>f.delete('C:/'))
 reject(()=>f.move('D:/音乐',dir+'/套娃'))
 f.rename(cp.path,'七秒.wav')
 const gone=f.delete(f.desktop+'/七秒.wav')
 f.write(f.desktop+'/七秒.wav','占用')
 reject(()=>f.undelete(gone.id))
 f.purge(f.delete(f.desktop+'/七秒.wav').id)
 ok(f.undelete(gone.id).id===cp.id,'还原')
 f.write(dir+'/作者.txt',f.machineId)
 f.cut(dir)
 ok(f.paste('C:/').path==='C:\\旧录音'&&!f.exists(dir),'剪切')
 f.duplicate('C:/旧录音',dir)
 f.delete('C:/旧录音')
 const s=f.snapshot()
 reject(()=>f.restore({...s,machineId:'other'}))
 reject(()=>f.restore({...s,entries:[...s.entries,s.entries[0]]}))
 ok(f.list(dir).length===2 && f.trash().length===1,'回滚')
 return [f.machineId,src.actualSize,src.id]
}"""
HISTORY = """()=>{
 const f=desktop.files,saved=f.snapshot()
 function ok(condition,message){if(!condition)throw Error(message)}
 try{
   f.mkdir('D:/from')
   f.mkdir('D:/to')
   const a=f.write('D:/from/a.txt','a'),b=f.write('D:/from/b.txt','b')
   f.batch('move',[a.id,b.id],'D:/to')
   f.write('D:/from/b.txt','occupied')
   let failed=false
   try{f.undo()}catch{failed=true}
   ok(failed&&!f.exists('D:/from/a.txt')&&f.stat('D:/to/b.txt').id===b.id,'撤销必须整批预检')
   ok(f.history().undo==='move'&&!f.history().redo,'冲突不得消费历史')
   f.delete('D:/from/b.txt')
   f.undo()
   ok(f.exists('D:/from/b.txt'),'撤销删除')
   f.redo()
   ok(!f.exists('D:/from/b.txt'),'重做删除')
   const dir=f.duplicate('D:/to','D:/copied')
   const id=f.stat('D:/copied/a.txt').id
   f.undo()
   ok(!f.exists(dir.path)&&!f.pathOf(id),'撤销复制目录')
   f.redo()
   ok(f.stat('D:/copied/a.txt').id===id,'重做须保留子文件编号')
   f.rename('D:/copied','changed')
   f.write('D:/changed/a.txt','edited')
   f.undo()
   ok(!f.history().undo&&new TextDecoder().decode(f.read('D:/copied/a.txt'))==='edited','保护编辑过的副本')
   f.rename('D:/copied','new')
   ok(!f.history().redo,'新操作分支应清除重做')
   const incoming=f.importFiles('D:/to',[{name:'b.txt',bytes:new Uint8Array([42])}],{keepBoth:true,undoable:true})[0]
   f.undo()
   ok(!f.pathOf(incoming.id)&&f.stat('D:/to/b.txt').id===b.id,'撤销导入不能覆盖目标')
   f.redo()
   ok(f.read(incoming.path)[0]===42,'重做导入')
   f.delete(incoming.path)
   f.purge(incoming.id)
   ok(!f.history().undo&&!f.history().redo,'永久删除清理历史')
 }finally{f.restore(saved)}
 ok(!f.history().undo&&!f.history().redo,'读档清理历史')
}"""
RESTORE = """()=>{
 const f=desktop.files,t=f.trash()[0]
 f.undelete(t.id)
 const wav='C:/旧录音/爸爸.wav'
 return [new TextDecoder().decode(f.read('D:/音乐/旧录音/作者.txt')),f.read(wav).length,f.stat(wav).id]
}"""

def test_disks():
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        results = {}
        for load in (False,True):
            browser = pw.chromium.launch(channel='msedge',headless=True)
            page = browser.new_page(color_scheme='dark',locale='zh-CN',service_workers='block')
            studio = Studio(page,SYSTEMS,machines={'xp':'小满','w11':'许满'})
            for name in SYSTEMS:
                frame = studio.select(name)
                run_actions(page,[dict(file='exists',args=['D:/音乐'],expect=False)],studio=studio)
                if load:
                    studio.disk_snapshot('测试',directory=Path(tmp),load=True)
                    assert frame.evaluate(RESTORE)==results[name]
                    digest = frame.evaluate("""async()=>{
                        const bytes=desktop.files.read('C:/旧录音/爸爸.wav')
                        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
                    }""")
                    assert bytes(digest)==hashlib.sha256((FILM/'out/ping/爸爸唱歌_2008.wav').read_bytes()).digest()
                else:
                    frame.evaluate(HISTORY)
                    run_actions(page,[dict(file='mkdir',args=[d]) for d in ['D:/音乐','D:/音乐/旧录音']],studio=studio)
                    results[name]=frame.evaluate(CHECK)
                    assert studio.disk_snapshot('测试',directory=Path(tmp)).stat().st_size<10000
                print(name,'restore' if load else 'operations',results[name],flush=True)
            browser.close()

if __name__=='__main__':
    test_disks()
