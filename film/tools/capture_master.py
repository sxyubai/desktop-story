"""Timestamped desktop updates and the original pointer path for filming."""
from base64 import b64decode
from bisect import bisect_right
from contextlib import contextmanager
import json
import struct
import subprocess
from tempfile import TemporaryFile

from studio_paths import FFMPEG

FILM_FPS = 60
SUPPORTED_FPS = (25, 30, 50, 60, 90, 120)


def sample_at(frame, fps):
    """Round absolute boundaries. A 90 fps frame spans 533 or 534 samples."""
    return (frame*48000 + fps//2)//fps


def film_browser(pw, scale=2, *, headless=True):
    # Setting only the emulated DPR enlarges screenshots, but on Edge the
    # compositor's screencast can still be the original 1280 by 720.
    args = [f"--force-device-scale-factor={scale}"] if scale != 1 else []
    return pw.chromium.launch(channel="msedge", headless=headless, args=args)


class Pointer:
    """Use the actual rendered cursor shape and hot spot, including XP frames."""
    def __init__(self, trace, scale):
        import cv2
        import numpy as np
        self.scale = scale
        self.samples = trace["samples"]
        self.times = [v[0] for v in self.samples]
        self.icons = []
        for icon in trace["icons"]:
            raw = b64decode(icon["src"].split(",", 1)[1])
            im = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
            size = round(scale * icon["w"]), round(scale * icon["h"])
            if im.shape[1::-1] != size:
                im = cv2.resize(im, size, interpolation=cv2.INTER_NEAREST)
            if im.shape[-1] == 3:
                im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
            a = im[:, :, 3:].astype(np.uint16)
            self.icons.append((im[:, :, :3] * a, 255-a))

    def at(self, ms):
        i = bisect_right(self.times, ms)-1
        if i < 0:
            return
        t, x, y, icon, dx, dy = self.samples[i]
        if icon < 0:
            return
        # Don't slide between holds, across device switches, or on entry.
        if i+1 < len(self.samples):
            u, x1, y1, nxt, *_ = self.samples[i+1]
            if 0 < u-t <= 105 and min(x, y, x1, y1, nxt) >= 0 and max(abs(x1-x), abs(y1-y)) < 260:
                v = (ms-t)/(u-t)
                x += (x1-x)*v
                y += (y1-y)*v
        return round((x+dx)*self.scale), round((y+dy)*self.scale), icon

    @contextmanager
    def draw(self, image, ms):
        pos = self.at(ms)
        if not pos:
            yield
            return
        x, y, icon = pos
        rgb, bg = self.icons[icon]
        h, w = rgb.shape[:2]
        left, top = max(0, x), max(0, y)
        right, bottom = min(image.shape[1], x+w), min(image.shape[0], y+h)
        if right <= left or bottom <= top:
            yield
            return
        tile = image[top:bottom, left:right]
        clean = tile.copy()
        s = (slice(top-y, bottom-y), slice(left-x, right-x))
        tile[:] = (rgb[s] + clean*bg[s] + 127)//255
        try:
            yield
        finally:
            tile[:] = clean


class Master:
    """Keep source updates on disk. Scripted PNGs must match the requested resolution."""
    def __init__(self, path, logical, scale, *, fitted=False):
        self.path = path
        self.fitted = fitted
        self.scale = scale
        self.logical = logical
        self.size = tuple(round(n*scale) for n in logical)
        self.frames = []
        self.sizes = set()
        self.stream = TemporaryFile(dir=path.parent)
        self.trace = {"samples": [], "icons": []}

    def push(self, data, elapsed, live):
        if self.fitted:
            if data[:2] != b"\xff\xd8":
                raise ValueError("工作台录制需要 JPEG 源帧")
        else:
            if data[:8] != b"\x89PNG\r\n\x1a\n":
                raise ValueError("高清录制需要 PNG 源帧")
            self.sizes.add(struct.unpack(">II", data[16:24]))
        self.frames.append((elapsed, self.stream.tell(), len(data), live))
        self.stream.write(data)

    def fit_surface(self, im):
        # The native window can be resized while recording. Render the cursor
        # afterwards so its coordinates stay in the original logical desktop.
        import cv2
        sw,sh = im.shape[1::-1]
        self.sizes.add((sw,sh))
        w,h = self.size
        if (sw,sh)==(w,h):
            return im
        k = min(w/sw,h/sh)
        dw,dh = max(1,round(sw*k)),max(1,round(sh*k))
        im = cv2.resize(im,(dw,dh),interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC)
        x,y = (w-dw)//2,(h-dh)//2
        return cv2.copyMakeBorder(im,y,h-dh-y,x,w-dw-x,cv2.BORDER_CONSTANT,value=(0,0,0))

    def encode(self, seconds, fps, edit, *, destination=None):
        import cv2
        import numpy as np
        frames = sorted(self.frames)
        path = destination or self.path
        if not frames or (not self.fitted and self.sizes != {self.size}):
            raise RuntimeError(f"源帧尺寸不符合预期 {self.sizes}，需要 {self.size}。请检查浏览器实际缩放。")
        w, h = self.size
        live = [t for t, _, _, is_live in frames if is_live]
        total = max(1, round(seconds*fps))
        index = {}
        for t, offset, n, _ in frames:
            index[max(0, min(total-1, round(t*fps)))] = (offset,n)
        index.setdefault(0, (frames[0][1], frames[0][2]))
        pointer = Pointer(self.trace, self.scale)
        record = dict(viewport=self.logical, output=[w,h], format="jpeg" if self.fitted else "png", fps=fps, frames=total,
                      browserFrames=len(live), stills=len(frames)-len(live), queuedDrops=0,
                      sourceSlots=len(index), pointerSamples=len(pointer.samples),
                      sourceTimesMs=[round(t*1000,2) for t in live])
        path.with_name("cursor.json").write_text(json.dumps(self.trace,ensure_ascii=False),encoding="utf8")
        print(f"合成 {w}×{h}，浏览器提交 {len(live)} 帧，指针 {len(pointer.samples)} 点，共 {total} 帧 / {fps} fps",flush=True)
        codec = (["-c:v","libx264rgb","-crf","0","-preset","ultrafast"] if edit else
                 ["-c:v","libx264","-preset","veryfast","-crf","12","-pix_fmt","yuv420p"])
        cmd = [str(FFMPEG),"-v","error","-f","rawvideo","-s",f"{w}x{h}","-pix_fmt","bgr24",
               "-r",str(fps),"-i","pipe:0","-an",*codec,"-threads","6","-movflags","+faststart",str(path)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as enc:
            with enc.stdin as out:
                for i in range(total):
                    if i in index:
                        offset, n = index[i]
                        self.stream.seek(offset)
                        im = cv2.imdecode(np.frombuffer(self.stream.read(n),np.uint8),cv2.IMREAD_COLOR)
                        if im is None or (not self.fitted and im.shape[1::-1] != self.size):
                            raise RuntimeError(f"源画面解码失败，第 {i} 帧")
                        if self.fitted:
                            im = self.fit_surface(im)
                    with pointer.draw(im, i*1000/fps):
                        out.write(im.data)
        if enc.returncode:
            raise RuntimeError(f"高清录制编码失败 {path}")
        record["sourceSizes"] = sorted(self.sizes)
        record["source"] = next(iter(self.sizes)) if len(self.sizes)==1 else None
        path.with_name("capture.json").write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding="utf8")
