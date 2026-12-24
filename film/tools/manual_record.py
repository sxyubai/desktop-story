"""Capture only the Studio tab, on demand, without reloading either guest."""
from base64 import b64decode
from datetime import datetime
from queue import Queue, Full
from threading import Thread
import subprocess
import json
import time

from playwright.sync_api import Error
from capture_master import FILM_FPS, SUPPORTED_FPS, Master
from studio_paths import FILM

FPS = FILM_FPS


class Take:
    def __init__(self, page, path=None, *, announce=True, film_scale=None, fps=None):
        self.page = page
        self.announce = announce
        self.film_scale = film_scale
        self.fps = FPS if fps is None else fps
        if self.fps not in SUPPORTED_FPS:
            raise ValueError("不支持的录制帧率")
        self.master = None
        self.received = self.dropped = 0
        self.pipe = page.context.new_cdp_session(page)
        self.frames = Queue(maxsize=48)
        self.failure = None
        self.active = False
        self.path = path or FILM / "out/studio" / datetime.now().strftime("manual-%Y%m%d-%H%M%S-%f") / "take.mp4"

    def start(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        # Arm the stage before CDP can sample the preview-only "power on" control.
        self.page.evaluate("""async()=>{
            document.body.classList.add('capturing')
            if(document.body.dataset.phase==='off')
                await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        }""")
        if size:=getattr(self.page,"workbench_size",None):
            w,h=size["width"],size["height"]
        else:
            w,h = self.page.evaluate("[innerWidth,innerHeight]")
        w,h = w + w%2, h + h%2
        self.viewport = [w,h]
        self.camera = dict(fps=self.fps, output=[w,h], keys=[], omit=[])
        self.skip_start = None
        self.track = self.track_error = None
        if getattr(self.page, "replay_studio", None):
            from studio_tape import RecordingTrack
            try:
                self.track = RecordingTrack(self.page, self.page.replay_studio)
            except (Error, ValueError, KeyError, TypeError, RuntimeError, OSError) as exc:
                self.track_error = str(exc).split("\n")[0]
                print("当前只录制画面和声音，无法创建接管起点", self.track_error, flush=True)
        # WebView2 fits its surface to the user's window. For high-rate F10
        # takes, record the native pointer independently of surface repaints.
        # Mixed-control retakes need their visible, scripted pointer overlay.
        live_trace = (not self.film_scale and self.fps >= 90 and getattr(self.page, "workbench_id", None)
                      and self.page.evaluate("!!window.studioTraceCursor && !window.studio?.pointerLayer"))
        if self.film_scale or live_trace:
            self.master = Master(self.path, self.viewport, self.film_scale or 1, fitted=bool(live_trace))
            self.camera["output"] = list(self.master.size)
            self.page.evaluate("manual=>window.studioTraceCursor?.(manual)", bool(live_trace))
        else:
            # Live workbench & legacy inserts can resize during F11.
            self.encoder = subprocess.Popen([
                str(FILM/"tools/bin/ffmpeg.exe"), "-v","error","-f","image2pipe",
                "-framerate",str(self.fps),"-c:v","mjpeg","-i","pipe:0","-an",
                "-vf",f"scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1",
                "-c:v","libx264","-preset","veryfast","-crf","13","-pix_fmt","yuv420p",
                "-movflags","+faststart",str(self.path)], stdin=subprocess.PIPE)
        self.music = getattr(self.page, "music_track", None)
        try:
            if self.track:
                self.track.start()
            if self.music:
                self.music.start()
        except Exception:
            if self.master:
                self.master.stream.close()
                self.page.evaluate("window.studioStopCursor?.()")
            else:
                self.encoder.stdin.close()
                self.encoder.wait()
            if self.track:
                self.track.stop()
            raise
        if not self.master:
            self.worker = Thread(target=self.encode)
            self.worker.start()
        self.zero = self.music.zero if self.music else time.time()*1000
        self.start_time = time.monotonic()
        self.active = True
        self.page.active_take = self
        self.pipe.on("Page.screencastFrame", self.receive)
        try:
            fmt = {"format":"png"} if self.film_scale else {"format":"jpeg","quality":97}
            self.pipe.send("Page.startScreencast", fmt)
            # Even a desktop with no changes must yield a valid first frame.
            if not self.received:
                self.push(self.still())
        except Exception:
            self.stop(discard=True)
            raise

    def push(self, data, stamp=None, live=False):
        stamp = time.monotonic() if stamp is None else stamp
        if self.master:
            self.master.push(data, stamp-self.start_time, live)
            return
        try:
            self.frames.put_nowait((stamp,data))
        except Full:
            self.dropped += 1

    def still(self):
        if self.film_scale:
            return self.page.screenshot(type="png", scale="device")
        if getattr(self.page,"workbench_id",None):
            return b64decode(self.pipe.send("Page.captureScreenshot",{"format":"jpeg","quality":97})["data"])
        return self.page.screenshot(type="jpeg",quality=94)

    def checkpoint(self):
        # A paused player may not repaint again until resume. Force the final
        # composited frame into the stream, even if CDP skipped that damage.
        stamp = time.monotonic()
        image = self.still()
        self.push(image, stamp)

    def receive(self, event):
        if not self.active:
            return
        # Stamp the frame at composition, not after CDP transport and JPEG decoding.
        wall = event["metadata"].get("timestamp")
        stamp = self.start_time + wall - self.zero/1000 if wall else None
        self.received += 1
        self.push(b64decode(event["data"]), stamp, live=True)
        try:
            self.pipe.send("Page.screencastFrameAck", {"sessionId":event["sessionId"]})
        except Error:
            if not self.page.is_closed():
                raise

    def encode(self):
        # Chromium omits unchanged frames. Preserve holds on the original clock.
        count, last = 0, None
        try:
            with self.encoder.stdin as stream:
                while True:
                    stamp, data = self.frames.get()
                    until = round((stamp-self.start_time)*self.fps)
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

    def encode_master(self, seconds):
        self.master.encode(seconds, self.fps, bool(self.camera["keys"] or self.camera["omit"]))

    def stop(self, *, discard=False, archive=None):
        if not self.active:
            return
        self.active = False
        self.page.active_take = None
        end = time.monotonic()
        self.duration=end-self.start_time-sum(b-a for a,b in self.camera['omit'])/self.fps
        try:
            if not self.page.is_closed():
                self.pipe.send("Page.stopScreencast")
                self.pipe.detach()
                self.page.evaluate("document.body.classList.remove('capturing')")
                if self.master:
                    trace = self.page.evaluate("window.studioStopCursor?.()")
                    if trace:
                        for sample in trace["samples"]:
                            sample[0] = round(sample[0]-self.zero, 3)
                        self.master.trace = trace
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
        if self.master:
            with self.master.stream:
                if discard:
                    return
                if archive is not None:
                    # An offline renderer can persist the captured sources before their stream is closed.
                    return archive(self, end-self.start_time)
                self.encode_master(end-self.start_time)
        else:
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
            stats = dict(viewport=self.viewport, fps=self.fps, format="jpeg",
                         browserFrames=self.received, queuedDrops=self.dropped)
            self.path.with_name("capture.json").write_text(json.dumps(stats,indent=2),encoding="utf8")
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
