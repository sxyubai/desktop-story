"""Check actual CDP recording, event selection, quiet/hidden guests and the AAC mix."""
import json
import subprocess
from collections import Counter
from datetime import datetime
import numpy as np

from manual_record import Take
from qq_era_check import sample
from qq_file_check import app, story
from studio import FILM, Studio, sync_playwright, install_cursor
from studio_paths import FFMPEG
from studio_verify import audit
import xp_audio

OUT=FILM/"out/studio/xp-materials/sound"/datetime.now().strftime("%Y%m%d-%H%M%S-%f")


def check():
    assert xp_audio.available(), "run import_xp_pack.py"
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="msedge",headless=True,args=["--mute-audio"])
        page=browser.new_page(viewport={"width":1280,"height":720},locale="zh-CN",color_scheme="dark",service_workers="block")
        page.on("pageerror",lambda e:errors.append(e.stack))
        page.set_default_timeout(20000)
        s=Studio(page,["xp","w11"],qq_accounts={"xp":sample()},clocks={"xp":"2006-07-18T20:37:09"})
        x=s.current()
        install_cursor(page,True)
        assert not s.frames['w11'].evaluate('!!desktop.xpSound')
        assert x.evaluate("desktop.xpSound.state()")==dict(system=0,input=0,fan=0)
        def command(appid,verb,**data):
            return x.evaluate("([a,v,d])=>desktop.apps.send(a,v,d)",[appid,verb,data])
        def sound(**values):
            command("role","configure",xpSound=values)
            ready=x.evaluate("desktop.xpSound.ready()")
            assert not ready["error"],ready
            return ready
        assert sound(system=.75,input=.55,fan=.4)['samples']==len(xp_audio.NAMES)
        assert page.music_track.ambient['xp']['gain']>0
        assert not page.music_track.effects
        x.evaluate("window.savedXP=desktop.session.save()")
        sound(input=0)
        x.evaluate("desktop.session.load(savedXP)")
        assert x.evaluate("desktop.xpSound.state().input")==.55
        s.select('w11')
        x.wait_for_function("desktop.xpSound.ready().then(s=>!s.fanLevel)")
        s.select('xp')
        x.wait_for_function("desktop.xpSound.ready().then(s=>s.fanLevel>0)")
        page.mouse.move(834,286)
        take=Take(page,OUT/"take.mp4",announce=False)
        take.start()
        try:
            page.wait_for_timeout(420)
            app(x,"incoming",**{"from":"3453674","text":"在吗？"})
            page.wait_for_timeout(830)
            command("notifications","quiet",value=True)
            app(x,"incoming",**{"from":"3453674","text":"那我先下啦。"})
            command("notifications","quiet",value=False)
            app(x,"open",id="3453674")
            page.wait_for_timeout(820)
            draft=story(x).locator("#chat-draft")
            draft.click()
            page.keyboard.type("hi",delay=155)
            page.keyboard.press('Backspace')
            page.wait_for_timeout(200)
            page.keyboard.type("i")
            page.keyboard.press('Enter')
            page.wait_for_timeout(510)
            x.evaluate("""()=>{
              const fs=desktop.files,p=fs.desktop+'/删除测试.txt'
              fs.write(p,'临时')
              const id=fs.delete(p).id
              fs.batch('purge',[id])
            }""")
            page.wait_for_timeout(610)
            command("notifications","push",title="系统",message="本地录音测试")
            page.wait_for_timeout(650)
            command("machine","fail",kind="error",message="操作未完成。")
            page.wait_for_timeout(740)
            command("machine","recover")
            command("machine","shutdown",duration=1800)
            x.wait_for_function("desktop.machine.state().phase==='off'")
            page.wait_for_timeout(320)
            command("machine","boot",duration=1800,autoLogin=True)
            x.wait_for_function("desktop.machine.state().phase==='desktop'")
            page.wait_for_timeout(1650)
        finally:
            take.stop()
        assert not errors,errors
        browser.close()
    log=json.loads((OUT/'effects.json').read_text(encoding='utf8'))
    counts=Counter(e['kind'] for e in log)
    assert counts['message']==1,counts
    assert all(counts[k] for k in ['key','heavy','click','fan','error','recycle','alert','boot','shutdown']),counts
    assert [e['gain']>0 for e in log if e['kind']=='fan']==[True,False,True],log
    assert (OUT/'XP声音署名.txt').read_text(encoding='utf8')==xp_audio.CREDIT
    audit(take.path,require_audio=True,expected=take.duration)
    raw=subprocess.check_output([str(FFMPEG),'-v','error','-i',str(take.path),'-vn','-ac','1','-ar','48000','-f','f32le','-'])
    samples=np.frombuffer(raw,dtype='<f4')
    assert .02<np.max(np.abs(samples))<.98
    assert np.std(samples[2000:15000])>.0002
    print('PASS',counts,'peak',round(float(np.max(np.abs(samples))),3),take.path)


if __name__=="__main__":
    check()
