"""Exercise actual in-memory documents, media, and cross-viewer transfers on both shells."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import fitz
from docx import Document
from openpyxl import Workbook
from studio import FILM, Studio, SYSTEMS, sync_playwright
from asset_bridge import import_asset
from manual_record import Take
from music_track import FFMPEG

OUT=FILM/"out/studio/viewers"
OUT.mkdir(parents=True,exist_ok=True)

def fixtures(root):
    doc=Document()
    doc.add_heading("室内收音记录",1)
    doc.add_paragraph("这份记录只用于核对桌面阅读器的段落和表格。")
    table=doc.add_table(rows=2,cols=2)
    table.cell(0,0).text="位置"
    table.cell(0,1).text="时间"
    table.cell(1,0).text="走廊"
    table.cell(1,1).text="17:20"
    doc.save(root/"记录.docx")
    wb=Workbook()
    for n,sheet in enumerate([wb.active,wb.create_sheet()]):
        sheet.title=["登记表","核对表"][n]
        sheet.append(["编号","项目","数量","备注"])
        sheet.append([n+1,"音频",3,"未确认"])
    wb.save(root/"登记.xlsx")
    with fitz.open() as pdf:
        for i in (1,2):
            page=pdf.new_page(width=460,height=315)
            page.insert_text((45,80),"STUDIO   /   RECORD    0"+str(i),fontsize=21)
            page.draw_line((45,100),(415,100),width=2,color=(.15,.46,.7))
            page.insert_text((45,142),"Room 2    /   Track 0"+str(i),fontsize=14)
        pdf.save(root/"手册.pdf")
    (root/"说明.txt").write_text("请核对第二页",encoding="utf8")
    (root/"损坏.pdf").write_text("invalid",encoding="utf8")
    (root/"图标.png").write_bytes((FILM/"site/assets/logos/qqnt.png").read_bytes())
    subprocess.run([str(FFMPEG),"-hide_banner","-loglevel","error","-f","lavfi","-i","testsrc2=size=640x360:rate=25",
                    "-f","lavfi","-i","sine=frequency=510:sample_rate=48000","-t","4","-c:v","libx264",
                    "-pix_fmt","yuv420p","-c:a","aac",str(root/"检查.mp4")],check=True)

def check(p,s,f,root):
    def key(k):
        return f.locator(f'[data-control="{k}"]:visible').first
    def send(app_id,verb,**data):
        return f.evaluate("args=>desktop.apps.send(...args)",[app_id,verb,data])
    def open_file(name,app):
        assert send('system','open',path="D:/"+name)==app
        p.wait_for_timeout(180)
        assert f.evaluate("desktop.snapshot().windows[0].id")==app
    def ready(app,expr):
        f.wait_for_function("()=>{const s=desktop.apps.send('"+app+"','state');return "+expr+"}")
    def shot(label):
        p.screenshot(path=OUT/(f.name+'-'+label+'.png'))
    def close(app):
        key(app+'.close').click()
        assert key('task.'+app).count()==0
    for file in root.iterdir():
        if file.is_file() and file.suffix in {'.docx','.xlsx','.pdf','.txt','.png','.mp4'}:
            import_asset(f,file.name,"D:/"+file.name,root=root)
    send("files","reveal",path="D:/图标.png")
    key("files.preview").click()
    f.wait_for_function("document.querySelector('.zf-preview img')?.naturalWidth>0")
    shot("preview")
    key("files.close").click()
    p.wait_for_timeout(450)
    open_file("记录.docx","reader")
    ready("reader","s.status==='ready'")
    assert "走廊" in f.locator(".reader-paper").inner_text()
    shot("docx")
    open_file("登记.xlsx","reader")
    ready("reader","s.status==='ready'&&s.pages===2")
    key("reader.forward").click()
    ready("reader","s.status==='ready'&&s.page===2")
    assert "核对表" in f.locator('[data-app=reader] .sys-info').inner_text()
    shot("xlsx")
    open_file("手册.pdf","reader")
    ready("reader","s.status==='ready'&&s.pages===2")
    send("reader","page",page=2)
    ready("reader","s.status==='ready'&&s.page===2")
    assert f.locator('.reader-paper img').evaluate("e=>e.naturalWidth")>500
    shot("pdf")
    open_file("损坏.pdf","reader")
    ready("reader","s.status==='error'")
    send("system","openWith",path="D:/说明.txt",app="reader",always=True)
    open_file("说明.txt","reader")
    assert f.locator('.reader-paper').inner_text()=="请核对第二页"
    close("reader")
    open_file("图标.png","photo")
    ready("photo","s.width>0")
    key("photo.rotate").click()
    key("photo.in").click()
    assert send("photo","state")["turn"]==90
    key("photo.copy").click()
    assert send("clipboard","state")["name"]=="图标.png"
    shot("photo")
    close("photo")
    if f.name=="w11":
        send("gpt","launch")
        p.wait_for_timeout(440)
        story=next(c for c in f.child_frames if c.name=="story")
        story.locator('[data-control="gpt.input"]').click()
        p.keyboard.press("Control+v")
        img=story.locator('[data-control="gpt.file.图标.png"] img')
        img.wait_for()
        assert img.evaluate("e=>e.naturalWidth>0")
        story.locator('[data-control="gpt.close"]').click()
    open_file("检查.mp4","video")
    ready("video","s.duration>=3.9")
    send("video","seek",seconds=1.5)
    ready("video","s.seconds>=1.49")
    key("video.full").click()
    assert f.evaluate("desktop.snapshot().windows[0].box[2]")==1280
    assert send('video','state')['fullscreen']
    assert f.locator('[data-app="video"] video').bounding_box()["height"]==720
    p.keyboard.press("Escape")
    assert not send('video','state')['fullscreen']
    take=None
    if f.name=="w11":
        # Never verify a previous run's movie after an encoder output collision.
        take=Take(p,root/"capture"/"video.mp4")
        take.start()
    try:
        key("video.play").click()
        ready("video","s.playing&&s.seconds>2.05")
        shot("video")
        key("video.pause").click()
        ready("video","!s.playing")
        p.wait_for_timeout(250)
    finally:
        if take:take.stop()
    if take:
        assert any(subprocess.check_output([str(FFMPEG),"-v","error","-i",str(take.path),"-map","0:a","-f","s16le","-"]))
    close("video")
    print(f.name,"PASS document, photo, video",flush=True)

if __name__=="__main__":
    with TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp)
        fixtures(root)
        b=pw.chromium.launch(channel="msedge")
        p=b.new_page(color_scheme="dark",locale="zh-CN",service_workers="block")
        errors=[]
        p.on("pageerror",lambda err:errors.append(err.stack))
        s=Studio(p,SYSTEMS,shoot=True)
        p.set_default_timeout(7000)
        try:
            for system in SYSTEMS:
                check(p,s,s.select(system),root)
            assert not errors,errors
        except Exception:
            print(errors)
            p.screenshot(path=OUT/"failure.png")
            raise
        finally:
            b.close()
