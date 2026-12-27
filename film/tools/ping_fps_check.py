"""Render the same real drag, pointer trace and camera move at 60/90/120 fps."""
from datetime import datetime
import json
from pathlib import Path
import subprocess

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

from capture_master import film_browser
from manual_record import Take
from studio import FILM, Studio, install_cursor, run_actions
from studio_camera import render
from studio_paths import FFMPEG
from studio_verify import audit


class RateStudy(Take):
    def encode_master(self, seconds):
        # All three outputs use the original PNG journal and pointer samples.
        # Keep the cue positions and audio times on the same real clock.
        for rate in (90,120):
            dest=self.path.parent.parent/str(rate)
            dest.mkdir()
            path=dest/"wide.mp4"
            self.master.encode(seconds,rate,True,destination=path)
            self.music.mix(path,seconds)
            keys=[dict(key,frame=round(key["frame"]*rate/self.fps),
                       frames=round(key["frames"]*rate/self.fps)) for key in self.camera["keys"]]
            plan=dict(self.camera,fps=rate,keys=keys,audio=True)
            (dest/"camera.json").write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding="utf8")
            render(dest)
            print("Rendered",rate,flush=True)
        super().encode_master(seconds)


def verify(folder):
    sounds=[]
    for rate in (60,90,120):
        directory=folder/str(rate)
        path=directory/"take.mp4"
        raw=json.loads((directory/"capture.json").read_text(encoding="utf8"))
        report=audit(path,require_audio=True)
        assert raw["source"]==[2560,1440]
        assert (report["width"],report["height"],report["fps"])==(2560,1440,rate)
        assert raw["frames"]==report["frames"]
        assert not raw["queuedDrops"] and raw["pointerSamples"]>15
        effects=json.loads((directory/"effects.json").read_text(encoding="utf8"))
        pair=[e for e in effects if e.get("pair")]
        assert [e["kind"] for e in pair]==["click","release"]
        assert 1 < pair[1]["time"]-pair[0]["time"] < 3
        samples=np.frombuffer(subprocess.check_output([str(FFMPEG),"-v","error","-i",str(path),
                              "-vn","-ac","1","-ar","48000","-f","f32le","-"]),np.float32)
        t=[round(e["time"]*48000) for e in pair]
        assert all(np.max(np.abs(samples[i:i+2400]))>.04 for i in t)
        assert np.max(np.abs(samples[t[0]+4000:t[1]-500]))<.01
        sounds.append(samples)
        key=json.loads((directory/"camera.json").read_text(encoding="utf8"))["keys"][0]
        middle=key["frame"]+key["frames"]//2
        v=cv2.VideoCapture(str(path))
        v.set(cv2.CAP_PROP_POS_FRAMES,middle-rate//2)
        prev=None
        motion=0
        try:
            for _ in range(rate+1):
                ok,im=v.read()
                assert ok
                current=cv2.cvtColor(im[::4,::4],cv2.COLOR_BGR2GRAY)
                if prev is not None:
                    motion+=int(cv2.absdiff(current,prev).mean()>.025)
                prev=current
        finally:
            v.release()
        print(f"{rate} fps, changes in middle second {motion}/{rate}, switch at {t}",flush=True)
        assert motion>=rate*.95
    for other in sounds[1:]:
        assert np.array_equal(sounds[0],other)
    print("PASS matched audio, live drag, frame-by-frame move",flush=True)


def shoot():
    scene=json.loads((FILM/"stories/ping_01_voice.json").read_text(encoding="utf8"))["setup"]
    computers=next(s["computers"] for s in scene if "computers" in s)
    assert not any(c.get("role") for c in computers.values())
    folder=FILM/"out/studio/ping-rates"/datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    print(folder,flush=True)
    with sync_playwright() as pw:
        browser=film_browser(pw)
        page=browser.new_page(viewport=dict(width=1280,height=720),device_scale_factor=2,
                              color_scheme="dark",locale="zh-CN",service_workers="block")
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        studio=Studio(page,["w11"],computers=computers,shoot=True)
        install_cursor(page,True)
        setup=scene[:next(i for i,s in enumerate(scene) if s.get("app")=="photo")]
        drag=next(s for s in scene if "dragFrom" in s)
        run_actions(page,setup,studio=studio)
        page.mouse.move(518,395)
        page._studio_pointer=[518,395]
        page.wait_for_timeout(450)
        take=RateStudy(page,folder/"60/take.mp4",fps=60,film_scale=2)
        take.start()
        try:
            run_actions(page,[{"sound":.42},{"wait":500},
                {"camera":"move","point":[637,372],"zoom":1.22,"duration":2.9,"waitForMove":False},
                dict(drag,duration=1.45),{"wait":600},
                {"camera":"move","point":[767,451],"zoom":1.36,"duration":1.55,"waitForMove":False},
                {"target":"gpt.input"},{"wait":200},
                {"target":"gpt.input","compose":[["zher","这儿","折耳"],["jianguo","剪过","见过"],["ma","吗","妈"],["","？"]]},
                {"wait":800}],studio=studio)
            assert not errors,errors
            take.stop()
        finally:
            take.stop(discard=True)
            browser.close()
    verify(folder)


if __name__=="__main__":
    import sys
    if len(sys.argv)>1:
        verify(Path(sys.argv[1]))
    else:
        shoot()
