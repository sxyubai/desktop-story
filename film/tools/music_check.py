"""Exercise both playback skins and F10's recording path using the demo WAV."""
import subprocess
from studio import Studio, SYSTEMS, FILM, sync_playwright
from manual_record import Take
from music_track import FFMPEG

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(color_scheme='dark',locale='zh-CN',service_workers='block')
    errors = []
    page.on("pageerror",lambda e:errors.append(e.stack))
    studio = Studio(page,SYSTEMS,shoot=True,demo=True)
    out = FILM/'out/studio/music'
    out.mkdir(parents=True,exist_ok=True)
    for name in SYSTEMS:
        frame = studio.select(name)
        def click(key, double=False):
            el=frame.locator('[data-control="'+key+'"]:visible').first
            if double:
                el.dblclick(timeout=4000)
            else:
                el.click(timeout=4000)
        def state():
            return frame.evaluate("desktop.music.state()")
        frame.evaluate("desktop.files.link('D:/家庭档案/旧录音/第二首.wav','dad2008')")
        click('desktop.files',True)
        page.wait_for_timeout(500)
        for label in ['D','家庭档案','旧录音','爸爸唱歌.wav']:
            click('files.item.'+label,True)
        page.wait_for_timeout(700)
        print(name,state(),flush=True)
        page.screenshot(path=out/(name+'.png'))
        assert state()['playing'] and state()['count']==2 and state()['duration']==7
        take=Take(page)
        take.start()
        try:
            page.wait_for_timeout(600)
            click('music.play')
            page.wait_for_timeout(550)
            assert not state()['playing']
            click('music.seek')
            page.wait_for_timeout(220)
            assert abs(state()['position']-3.5)<.2,state()
            click('music.volume')
            assert .45<state()['volume']<.55
            click('music.play')
            page.wait_for_timeout(650)
            click('music.next')
            page.wait_for_timeout(600)
            assert state()['index']==1 and state()['playing'],state()
            click('music.min')
            assert state()['playing']
            click('task.music')
            click('music.close')
            page.wait_for_timeout(250)
            assert not state()['playing']
        finally:
            take.stop()
        audio=subprocess.check_output([str(FFMPEG),'-v','error','-i',str(take.path),'-map','0:a','-f','s16le','-'])
        assert any(audio)
        print(name,'PASS',flush=True)
    browser.close()
    assert not errors,errors
