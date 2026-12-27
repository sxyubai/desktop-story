"""QQ voice transport, recording and XP file fallback."""
from qq_file_check import prepare,app,wait_count,click,OUT,sync_playwright
from manual_record import Take
from music_track import FFMPEG
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path

with TemporaryDirectory(dir=OUT) as tmp, sync_playwright() as pw:
    browser,page,s,win,xp,errors=prepare(pw)
    app(win,"open",id="dad")
    a,b=[app(xp,"sendVoice",path="D:/晚安.wav") for _ in range(2)]
    wait_count(win,2)
    # A recorded line and a transferred WAV can use the same PCM, with different QQ controls.
    voice=app(win,"state")["dialogs"][0]["messages"][-1]
    assert voice["attachment"]["type"]=="voice" and voice["text"]=="[语音]"
    page.wait_for_timeout(400)
    take=Take(page,Path(tmp)/"voice.mp4")
    take.start()
    try:
        click(win,"qq.voice."+a["uid"])
        win.wait_for_function("desktop.clips.state()?.position>.45")
        page.screenshot(path=OUT/"voice.png")
        click(win,"qq.voice."+a["uid"])
        paused=app(win,"clip")
        assert not paused["playing"]
        page.wait_for_timeout(350)
        assert abs(app(win,"clip")["position"]-paused["position"])<.04
        click(win,"qq.voice."+a["uid"])
        page.wait_for_timeout(450)
        assert app(win,"clip")["position"]>paused["position"]
        click(win,"qq.voice."+b["uid"])
        assert app(win,"clip")["key"]==b["id"]
        win.wait_for_function("desktop.clips.state()===null",timeout=12000)
    finally:
        take.stop()
    raw=subprocess.check_output([str(FFMPEG),"-v","error","-i",str(take.path),"-map","0:a","-f","s16le","-"])
    assert any(raw)
    take.path.replace(OUT/'voice.mp4')
    (Path(tmp)/'music.json').replace(OUT/'music.json')
    win.evaluate("desktop.files.link('D:/回信.wav','dad2008')")
    from urllib.parse import quote
    click(win,"qq.chooseVoice")
    click(win,"qq.pick.item.D")
    click(win,"qq.pick.item."+quote("回信.wav"))
    click(win,"qq.pick.send")
    last=app(win,"state")["dialogs"][0]["messages"][-1]
    msg={"uid":last["uid"],"id":last["attachment"]["id"]}
    wait_count(xp,3)
    s.select("xp")
    app(xp,"open",id="man")
    click(xp,"qq.accept."+msg["uid"])
    assert app(xp,"media",id=msg["id"])["status"]=="saved"
    page.screenshot(path=OUT/"xp_audio.png")
    s.select("w11")
    offer=app(xp,"sendFile",path="D:/晚安.wav")
    wait_count(win,4)
    audio_file=app(win,"state")["dialogs"][0]["messages"][-1]
    assert audio_file["text"]=="[文件] 晚安.wav"
    assert audio_file["attachment"]["type"]=="file" and "seconds" not in audio_file["attachment"]
    assert audio_file["attachment"]["size"]==voice["attachment"]["size"]
    from qq_file_check import story
    ui=story(win)
    ui.locator('[data-control="qq.accept.'+offer["uid"]+'"]').wait_for(state="visible")
    assert not ui.locator('[data-control="qq.voice.'+offer["uid"]+'"]').count()
    assert not errors,errors
    print("PASS voice pause, resume, exclusivity, recorded audio, XP fallback and same-WAV file transfer")
    browser.close()
