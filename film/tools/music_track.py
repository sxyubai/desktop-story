"""Mix only virtual player sources. Browser performance time ignores story dates."""
import base64
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from studio_paths import FFMPEG


class MusicTrack:
    def __init__(self, page):
        self.events = []
        self.sources = {}
        self.effects = []
        self.ambient = {}
        self.armed = False
        def effect(source,event):
            if source["frame"].parent_frame==page.main_frame:
                name=source["frame"].name
                record=dict(event,system=name)
                if event.get("xp") and event.get("kind")=="fan":
                    self.ambient[name]=record
                if self.armed:
                    self.effects.append(record)
        page.expose_binding("studioInputEvent",effect)
        self.page = page
        page.expose_binding("studioMusicEvent", self.receive)

    def receive(self, source, event):
        frame = source["frame"]
        if frame.parent_frame != self.page.main_frame:
            return
        if "bytes" in event:
            self.sources[event["url"]] = base64.b64decode(event.pop("bytes"))
        event["system"] = frame.name
        self.events.append(event)

    def start(self):
        self.zero = self.page.evaluate("performance.timeOrigin+performance.now()")
        # F10 can start halfway through an already running XP fan loop.
        self.effects=[dict(e,at=self.zero,offset=max(0,(self.zero-e["at"])/1000))
                      for e in self.ambient.values() if e["gain"]>0]
        self.armed=True
        # Preserve the active position for F10 started in the middle of a song.
        latest = {(event["system"],event.get("channel","music")): event for event in self.events}
        self.events = list(latest.values())

    def segments(self, duration):
        ends = {}
        for e in reversed(self.events):
            at = (e["at"] - self.zero) / 1000
            channel = (e["system"],e.get("channel","music"))
            end = ends.get(channel, duration)
            ends[channel] = min(at, duration)
            if e["gain"] > 0 and end > max(at, 0):
                yield {**e, "start": max(at, 0), "offset": e["pos"] - min(0, at),
                       "length": end - max(0, at)}

    def mix(self, video, duration):
        self.armed=False
        parts = list(self.segments(duration))
        if self.effects:
            from studio_effects import render
            data=render(self.effects,self.zero,duration,video.with_name("effects.json"))
            if data:
                self.sources["studio:effects"]=data
                parts.append(dict(channel="effects",system="mix",url="studio:effects",
                                  start=0,offset=0,length=duration,gain=1))
        if not parts:
            return
        video.with_name("music.json").write_text(json.dumps(parts[::-1], indent=2), encoding="utf8")
        with TemporaryDirectory(dir=video.parent) as tmp:
            tmp = Path(tmp)
            args = [str(FFMPEG), "-v", "error", "-i", str(video)]
            filters, streams = [], []
            for i, url in enumerate(dict.fromkeys(p["url"] for p in parts), 1):
                path = tmp / str(i)
                path.write_bytes(self.sources[url])
                args.extend(["-i", str(path)])
                slices = [p for p in parts if p["url"] == url]
                filters.append(f"[{i}:a]aresample=48000,asplit={len(slices)}" +
                               "".join(f"[s{i}_{j}]" for j in range(len(slices))))
                for j, p in enumerate(slices):
                    label = f"[a{i}_{j}]"
                    filters.append(f"[s{i}_{j}]atrim=start={p['offset']:.6f}:duration={p['length']:.6f},"
                                   f"asetpts=PTS-STARTPTS,volume={p['gain']:.5f},"
                                   f"adelay={round(p['start']*48000)}S:all=1{label}")
                    streams.append(label)
            filters.append("".join(streams) +
                           f"amix=inputs={len(streams)}:normalize=0,apad=whole_len={round(duration*48000)},atrim=end_sample={round(duration*48000)},asetpts=N/SR/TB[mix]")
            script = tmp / "mix.txt"
            script.write_text(";".join(filters), encoding="ascii")
            result = tmp / "mix.mp4"
            subprocess.run(args + ["-filter_complex_script", str(script), "-map", "0:v", "-map", "[mix]",
                                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                                    "-movflags", "+faststart", str(result)], check=True)
            result.replace(video)
