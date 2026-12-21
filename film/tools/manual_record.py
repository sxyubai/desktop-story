"""Capture only the Studio tab, on demand, without reloading either guest."""
from base64 import b64decode
from datetime import datetime
from pathlib import Path
from queue import Queue, Full
from threading import Thread
import subprocess
import json
import time

from playwright.sync_api import Error

FPS = 25
FILM = Path(__file__).resolve().parents[1]


class Take:
    def __init__(self, page, path=None, *, announce=True):
        self.page = page
        self.announce = announce
        self.pipe = page.context.new_cdp_session(page)
        self.frames = Queue(maxsize=12)
        self.failure = None
        self.active = False
        self.path = path or FILM / "out/studio" / datetime.now().strftime("manual-%Y%m%d-%H%M%S-%f") / "take.mp4"

    def start(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        w,h = self.page.evaluate("[innerWidth,innerHeight]")
        w,h = w + w%2, h + h%2
        self.camera = dict(fps=FPS, output=[w,h], keys=[], omit=[])
        self.skip_start = None
        self.track = self.track_error = None
        if getattr(self.page, "replay_studio", None):
            from studio_tape import RecordingTrack
            try:
                self.track = RecordingTrack(self.page, self.page.replay_studio)
            except (Error, ValueError, KeyError, TypeError, RuntimeError, OSError) as exc:
                self.track_error = str(exc).split("\n")[0]
                print("当前只录制画面和声音，无法创建接管起点", self.track_error, flush=True)
        scale = self.page.evaluate("devicePixelRatio") if self.page.viewport_size else 1
        supersample = scale == 1.5
        if supersample:
            w,h = int(w*scale),int(h*scale)
        # Keep one output size even if F11 changes the source dimensions.
        self.encoder = subprocess.Popen([
            str(FILM/"tools/bin/ffmpeg.exe"), "-v","error","-f","image2pipe",
            "-framerate",str(FPS),"-c:v","mjpeg","-i","pipe:0","-an",
            "-vf",f"scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1",
            "-c:v","libx264","-preset","ultrafast" if supersample else "veryfast","-threads","4" if supersample else "0","-crf","16","-pix_fmt","yuv420p",
            "-movflags","+faststart",str(self.path)], stdin=subprocess.PIPE)
        self.music = getattr(self.page, "music_track", None)
        try:
            if self.track:
                self.track.start()
            if self.music:
                self.music.start()
        except Exception:
            self.encoder.stdin.close()
            self.encoder.wait()
            if self.track:
                self.track.stop()
            raise
        self.worker = Thread(target=self.encode)
        self.worker.start()
        self.start_time = time.monotonic()
        self.active = True
        self.page.active_take = self
        self.pipe.on("Page.screencastFrame", self.receive)
        try:
            self.pipe.send("Page.startScreencast", {"format":"jpeg","quality":90 if supersample else 94})
            # Even a desktop with no changes must yield a valid first frame.
            if self.frames.empty():
                self.push(self.page.screenshot(type="jpeg", quality=94))
        except Error:
            self.stop(discard=True)
            raise

    def push(self, data, stamp=None):
        try:
            self.frames.put_nowait((stamp if stamp is not None else time.monotonic(),data))
        except Full:
            pass  # Hold the previous frame under encoder backpressure.

    def checkpoint(self):
        # A paused player may not repaint again until resume. Force the final
        # composited frame into the stream, even if CDP skipped that damage.
        stamp = time.monotonic()
        image = self.page.screenshot(type="jpeg", quality=94)
        self.push(image, stamp)

    def receive(self, event):
        if not self.active:
            return
        # Stamp the frame at composition, not after CDP transport and JPEG decoding.
        wall = event["metadata"].get("timestamp")
        stamp = self.start_time + wall - self.music.zero/1000 if wall and self.music else None
        self.push(b64decode(event["data"]), stamp)
        try:
            self.pipe.send("Page.screencastFrameAck", {"sessionId":event["sessionId"]})
        except Error:
            if not self.page.is_closed():
                raise

    def encode(self):
        # Chromium omits unchanged frames. Fill the intervening time at 25 fps.
        count, last = 0, None
        try:
            with self.encoder.stdin as stream:
                while True:
                    stamp, data = self.frames.get()
                    until = round((stamp-self.start_time)*FPS)
                    if data is None:
                        until = max(until,1)
                    while count < until and last is not None:
                        stream.write(last)
                        count += 1
                    if data is None:
                        break
                    last = data
        except OSError as exc:
            self.failure = exc

    def stop(self, *, discard=False):
        if not self.active:
            return
        self.active = False
        self.page.active_take = None
        end = time.monotonic()
        self.duration=end-self.start_time-sum(b-a for a,b in self.camera['omit'])/FPS
        try:
            if not self.page.is_closed():
                self.pipe.send("Page.stopScreencast")
                self.pipe.detach()
        except Error:
            pass  # The tab may already be closing.
        if self.track:
            try:
                if discard or self.page.is_closed():
                    self.track.stop()
                else:
                    self.track.finish(self, end)
            except (Error, ValueError, KeyError, TypeError, RuntimeError) as exc:
                self.track_error = str(exc).split("\n")[0]
                self.page.recording_track = None
        if not hasattr(self, "worker"):
            return
        while self.worker.is_alive():
            try:
                self.frames.put((end,None), timeout=.1)
                break
            except Full:
                continue
        self.worker.join()
        status = self.encoder.wait()
        if discard:
            return
        if status or self.failure:
            raise RuntimeError(f"录制编码失败 {self.path}") from self.failure
        if self.music:
            self.music.mix(self.path, end-self.start_time)
        if self.skip_start is not None:
            raise ValueError("请用 resume 结束跳切")
        if self.camera["keys"] or self.camera["omit"]:
            from studio_camera import render
            self.camera["audio"] = self.path.with_name("music.json").exists()
            self.path.with_name("camera.json").write_text(json.dumps(self.camera,ensure_ascii=False,indent=2),encoding="utf8")
            self.path.replace(self.path.with_name("wide.mp4"))
            render(self.path.parent)
        if self.track and not self.track_error:
            try:
                self.track.save(self)
            except (OSError, ValueError) as exc:
                self.track_error = str(exc).splitlines()[0]
        if self.track_error:
            print("录像可播放，未保存可接管的操作轨", self.track_error, flush=True)
        if self.announce:
            print("已保存", self.path, flush=True)


def interactive(page, start=False, on_start=None):
    take = None
    page.evaluate("""start=>{
        studio.interactive=true
        studio.toggle=start
        studio.recording(false,'')
    }""",start)
    try:
        while not page.is_closed():
            page.wait_for_function("()=>studio.toggle",timeout=0)
            page.evaluate("studio.toggle=false")
            if take is None:
                take = Take(page)
                take.start()
                page.evaluate("studio.recording(true,'● 录制中 · ')")
                if on_start:
                    on_start()
                    on_start=None
            else:
                finished,take = take,None
                finished.stop()
                page.evaluate("studio.recording(false,'已保存 · ')")
    except Error:
        if not page.is_closed() and page.context.browser.is_connected():
            raise
    finally:
        if take:
            take.stop()
