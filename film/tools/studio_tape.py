"""An optional, local replay track kept beside a Studio recording."""

import time

from studio_cast import save_json
from studio_direction import Director

from studio_paths import FILM

SCRIPTS = FILM / "engine/studio"
# Do not run arbitrary actions from a take. In particular a replay cannot import
# host assets, load named slots or write any role/profile on the computer.
SEMANTIC = {
    "app": ("app", "verb", "data"),
    "file": ("file", "args"),
    "network": ("network", "machine"),
    "shareRemote": ("shareRemote",),
    "linkUp": ("linkUp",),
    "transfer": ("transfer",),
    "connect": ("connect",),
    "sound": ("sound",),
    "cue": ("cue",),
}


def action_fields(action):
    for key, fields in SEMANTIC.items():
        if key in action:
            return {k: action[k] for k in fields if k in action}
    return None


def install(studio):
    studio.page.evaluate((SCRIPTS / "tape_stage.js").read_text(encoding="utf8"))
    script = (SCRIPTS / "performance.js").read_text(encoding="utf8")
    for frame in studio.frames.values():
        frame.evaluate(script)


def visible_ms(raw, camera):
    """Map wall time into edited time. A skipped span collapses at the cut."""
    step = 1000 / camera["fps"]
    return round(raw - sum(max(0, min(raw, b * step) - a * step) for a, b in camera["omit"]))


def timeline(events, zero, camera):
    result = []
    last_button = {}
    for event in sorted(events, key=lambda event: event["stamp"]):
        raw = max(0, round(event.pop("stamp") - zero))
        event["t"] = visible_ms(raw, camera)
        if event["kind"] == "double":
            for key in ("down", "up"):
                previous = last_button.get(key)
                if previous and previous["device"] == event["device"]:
                    previous["count"] = 2
            continue
        if event["kind"] in ("down", "up"):
            last_button[event["kind"]] = event
        result.append(event)
    return result


def track_summary(data):
    """Small index for the recording shelf. Keep disks and drafts out of the manager model."""
    return {
        "version": 1,
        "fps": data["camera"]["fps"],
        "frames": data["frames"],
        "size": data["camera"]["output"],
        "label": data["labels"][data["baseline"]["active"]],
        "events": len(data["events"]),
        "parent": data.get("parent"),
    }


def write_tape(path, data):
    save_json(path.with_name("replay.json"), data)
    save_json(path.with_name("track.json"), track_summary(data))


class RecordingTrack:
    def __init__(self, page, studio):
        self.page, self.studio = page, studio
        install(studio)
        baseline = Director(page, studio, None).snapshot()
        baseline["sound"] = studio.current().evaluate("desktop.director.status().sound")
        baseline["pointer"] = page.evaluate("""()=>{
            const c=window.studioCursor
            return c&&parseFloat(c.style.left)>=0?[parseFloat(c.style.left),parseFloat(c.style.top)]:null
        }""") or baseline.get("pointer")
        labels = {
            key: c.get("label") or c.get("roleName") or c.get("user") or key
            for key, c in studio.config.items()
        }
        self.data = {
            "version": 1,
            "configs": studio.config,
            "away": studio.away,
            "baseline": baseline,
            "labels": labels,
            "clocks": {},
            "notices": {},
            "shoot": studio.shoot,
        }

    def start(self):
        self.page.evaluate("studio.tape.start()")
        self.page.recording_track = self
        for key, frame in self.studio.frames.items():
            self.data["notices"][key] = frame.evaluate("desktop.notifications.currentToast()")
            self.data["clocks"][key] = frame.evaluate(
                "()=>{desktop.tape.record(true);return storyClock.state()}"
            )

    def stop(self):
        self.page.recording_track = None
        if self.page.is_closed():
            return []
        for frame in self.studio.frames.values():
            if not frame.is_detached():
                frame.evaluate("desktop.tape.record(false)")
        return self.page.evaluate("studio.tape.stop()") or []

    def cue(self, action, frame):
        fields = action_fields(action)
        if fields:
            self.page.evaluate("args=>studio.tape.cue(args)", {"device": frame.name, "action": fields})

    def finish(self, take, end):
        events = self.stop()
        zero = take.music.zero if take.music else time.time() * 1000 - (end - take.start_time) * 1000
        frames = max(1, round((end - take.start_time) * take.camera["fps"]))
        frames -= sum(b - a for a, b in take.camera["omit"])
        self.data.update(camera=take.camera, frames=frames, events=timeline(events, zero, take.camera))

    def save(self, take):
        if "events" in self.data:
            write_tape(take.path, self.data)
