"""Reconstruct a local virtual scene, perform a range and assemble a new take."""

import re
import time
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from manual_record import Take
from capture_master import SUPPORTED_FPS
from retake_video import assemble, clip_camera, media_range, splice_camera
from studio import FILM, Studio, install_cursor, run_actions
from studio_cast import read_json, save_json
from studio_direction import Director
from studio_tape import SCRIPTS, action_fields, install, timeline, write_tape

TRACK_ID = re.compile(r"(?:studio|w11|xp|manual|retake)-[0-9]{8}-[0-9]{6}-[0-9]{6}")
DEFAULT = {
    "move": True,
    "click": True,
    "typing": "rhythm",
    "enter": True,
    "duration": "fixed",
    "countdown": 3,
    "camera": True,
}
POINTER = ("move", "down", "up", "wheel")
WORDS = ("text", "send")


def settings(values):
    if not isinstance(values, dict) or set(values) - set(DEFAULT):
        raise ValueError("接管设置无法识别")
    result = {**DEFAULT, **values}
    for key in ("move", "click", "enter", "camera"):
        if type(result[key]) is not bool:
            raise ValueError("请检查接管开关")
    if (
        result["typing"] not in ("rhythm", "auto", "free")
        or result["duration"] not in ("fixed", "manual")
        or type(result["countdown"]) is not int
        or result["countdown"] not in (0, 3, 5)
    ):
        raise ValueError("请检查输入、时长和倒计时选项")
    return result


def interval(first, end, frames):
    if type(first) is not int or type(end) is not int or not 0 <= first < end <= frames:
        raise ValueError("请把入点和出点设在原片范围内，至少保留一帧")
    return first, end


def cues(data):
    result = []
    current = {}
    active = device_at_cursor = data["baseline"]["active"]
    for event in data["events"]:
        kind = event["kind"]
        device = event["device"]
        if kind == "select":
            active = device
        if kind == "select" or (
            kind in ("down", "text", "send", "wheel") and device != device_at_cursor
        ):
            device_at_cursor = device
            result.append({"device": device, "kind": "select", "host": active, "first": event["t"]})
        if kind not in WORDS:
            continue
        key = device, event["target"]
        if key not in current:
            line = {
                "device": device,
                "target": key[1],
                "kind": "line",
                "first": event["t"],
                "text": "",
                "keys": 0,
            }
            current[key] = line
            result.append(line)
        line = current[key]
        line["last"] = event["t"]
        if kind == "text":
            line["text"] = event["text"][:160]
            line["keys"] += 1
        else:
            line["send"] = True
            current.pop(key)
    return result


class Shelf:
    def __init__(self, root):
        self.root = Path(root).resolve()
        home = (FILM / "out/studio").resolve()
        self.directory = home if self.root == home / "manager" else self.root / "recordings"
        self.preferences = self.root / "retake-settings.json"
        self.options = settings(read_json(self.preferences) if self.preferences.exists() else {})

    def configure(self, values):
        options = settings(values)
        save_json(self.preferences, options)
        self.options = options

    def path(self, key):
        if not isinstance(key, str) or not TRACK_ID.fullmatch(key):
            raise ValueError("录像编号无效")
        folder = self.directory / key
        if folder.resolve() != folder or any(
            (folder / name).is_symlink() for name in ("replay.json", "track.json", "take.mp4")
        ):
            raise ValueError("仅允许打开本地录像目录中的文件")
        return folder

    def new(self, prefix):
        key = datetime.now().astimezone().strftime(prefix + "-%Y%m%d-%H%M%S-%f")
        folder = self.path(key)
        folder.mkdir(exist_ok=False, parents=True)
        return folder / "take.mp4"

    def list(self):
        items = []
        for path in self.directory.glob("*/track.json"):
            try:
                folder = self.path(path.parent.name)
                meta = read_json(path)
                if (
                    meta["version"] != 1
                    or meta["fps"] not in SUPPORTED_FPS
                    or not (folder / "take.mp4").is_file()
                    or not (folder / "replay.json").is_file()
                    or not meta["frames"]
                ):
                    continue
                when = datetime.strptime(folder.name.split("-", 1)[-1], "%Y%m%d-%H%M%S-%f").astimezone()
                items.append(dict(meta, id=folder.name, time=when.strftime("%Y-%m-%d %H:%M:%S")))
            except (ValueError, TypeError, KeyError, OSError):
                continue
        return sorted(items, key=lambda entry: entry["id"].split("-", 1)[1], reverse=True)

    def read(self, key):
        folder = self.path(key)
        data = read_json(folder / "replay.json")
        if (
            data.get("version") != 1
            or data["camera"]["fps"] not in SUPPORTED_FPS
            or not (folder / "take.mp4").is_file()
            or set(data["configs"]) != set(data["baseline"]["computers"])
            or not all(event.get("device") in data["configs"] for event in data["events"])
        ):
            raise ValueError("操作轨与原片的电脑配置不匹配")
        return data

    def describe(self, key):
        data = self.read(key)
        return {
            "id": key,
            "labels": data["labels"],
            "active": data["baseline"]["active"],
            "cues": cues(data),
            "path": str(self.path(key) / "take.mp4"),
            "camera": bool(data["camera"].get("keys")),
            "frames": data["frames"],
            "fps": data["camera"]["fps"],
            "edit": data.get("edit"),
        }

    def media(self, route, key):
        try:
            path = self.path(key) / "take.mp4"
            size = path.stat().st_size
            request = route.request
            header = request.headers.get("range")
            first, end = media_range(header, size)
            headers = {"Accept-Ranges": "bytes", "Cache-Control": "no-store"}
            if first >= end:
                return route.fulfill(status=416, headers={"Content-Range": f"bytes */{size}"})
            # Bound a single CDP message even when a player asks for the complete rest of a long take.
            if header:
                end = min(end, first + 4 * 1024 * 1024)
                headers["Content-Range"] = f"bytes {first}-{end - 1}/{size}"
            with path.open("rb") as source:
                source.seek(first)
                body = source.read(end - first)
            return route.fulfill(
                body=body, content_type="video/mp4", status=206 if header else 200, headers=headers
            )
        except (ValueError, OSError):
            return route.abort()


class Player:
    """Drive only the virtual page. Seek compresses idle time and skips hover-only moves."""

    def __init__(self, studio, director):
        self.studio, self.page, self.director = studio, studio.page, director
        self.position = getattr(self.page, "_studio_pointer", None)
        self.buttons = set()
        self.modifiers = set()
        self.layer = False
        self.notices = {}
        self.clock_overrides = {}

    def pointer(self, event, *, use_point=True):
        p = self.page
        kind = event["kind"]
        if use_point:
            self.position = [event["x"], event["y"]]
        if not self.position:
            return
        if self.layer:
            p.evaluate("studio.pointerLayer.pass(true)")
        try:
            if use_point or kind != "move":
                p.mouse.move(*self.position)
                p._studio_pointer = self.position
            if kind == "wheel":
                p.mouse.wheel(event["dx"], event["dy"])
            elif kind in ("down", "up"):
                button = ("left", "middle", "right")[event["button"]]
                if kind == "down":
                    for key, flag in (("Shift", "shift"), ("Control", "ctrl")):
                        if event.get(flag) and key not in self.modifiers:
                            p.keyboard.down(key)
                            self.modifiers.add(key)
                    self.buttons.add(button)
                    p.mouse.down(button=button, click_count=event.get("count", 1))
                elif button in self.buttons:
                    p.mouse.up(button=button, click_count=event.get("count", 1))
                    self.buttons.discard(button)
                    if not self.buttons:
                        for key in self.modifiers:
                            p.keyboard.up(key)
                        self.modifiers.clear()
        finally:
            if self.layer:
                p.evaluate("studio.pointerLayer.pass(false)")

    def act(self, event, *, seeking=False):
        kind = event["kind"]
        frame = self.studio.frames[event["device"]]
        if kind == "action":
            action = action_fields(event["action"])
            if action:
                run_actions(
                    self.page, [action], studio=self.studio, director=self.director, root_frame=frame
                )
        elif kind == "pointers":
            frame.evaluate("e=>desktop.pointers.replay(e.actions,e.t)", event)
        elif kind == "select":
            self.studio.select(frame.name)
        elif kind in WORDS:
            if not frame.evaluate("event=>desktop.tape.play(event)", event) and seeking:
                raise ValueError(f"无法还原 {event['target']} 的输入焦点，请把入点移到打开窗口之前")
        elif kind == "command" and event["command"] in (
            "Escape",
            "Delete",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Enter",
            "F2",
            "Control+a",
            "Control+c",
            "Control+x",
            "Control+v",
            "Control+z",
            "Control+y",
        ):
            self.page.keyboard.press(event["command"])
        elif kind in POINTER:
            self.pointer(event)

    def clocks(self, data, t, freeze=False):
        clocks = {n: dict(value, at=0) for n, value in data.get("clocks", {}).items()}
        if id(data) not in self.clock_overrides:
            changes = {}
            for event in data["events"]:
                action = event.get("action", {})
                if action.get("app") == "machine" and action.get("verb") == "clock":
                    changes.setdefault(event["device"], event["t"])
            self.clock_overrides[id(data)] = changes
        for device, at in self.clock_overrides[id(data)].items():
            if at < t:
                clocks.pop(device, None)
        for name, state in clocks.items():
            self.studio.frames[name].evaluate(
                "value=>storyClock.set(value)",
                {"time": state["time"] + t * state["rate"], "rate": 0 if freeze else state["rate"]},
            )

    def seek(self, data, t):
        last_move = impact = None
        # Seeking compresses idle time. Restore the recorded phase at each boundary,
        # then hold the remaining startup/shutdown time until the countdown ends.
        power = {key: (0, info["power"]) for key, info in data["baseline"]["computers"].items()
                 if "power" in info}
        self.notices = dict(data.get("notices", {}))
        clock_second = -1
        for event in data["events"]:
            if event["t"] >= t:
                break
            kind = event["kind"]
            if kind == "power":
                key = event["device"]
                power[key] = event["t"], event["state"]
                self.studio.frames[key].evaluate("s=>desktop.machine.restorePower(s,true)", event["state"])
                continue
            if kind == "notice":
                self.notices[event["device"]] = event
                continue
            if kind in ("action", "up", "send") and event["t"] // 1000 != clock_second:
                self.clocks(data, event["t"], freeze=True)
                clock_second = event["t"] // 1000
            if kind == "move" and not self.buttons:
                last_move = event
                continue
            if impact is not None and kind in ("down", "action", "text", "send", "select", "pointers"):
                # Let a newly opened window, modal or remote connection settle.
                delay = min(380, max(0, event["t"] - impact))
                if delay:
                    self.page.wait_for_timeout(delay)
                impact = None
            if kind in POINTER:
                last_move = None
            if kind == "up" and self.buttons and event.get("control", "").startswith("desktop.item."):
                self.page.wait_for_timeout(100)
            self.act(event, seeking=True)
            if kind in ("up", "action", "send", "select") or (
                kind == "pointers" and any(a["type"] in ("up", "click", "dblclick") for a in event["actions"])
            ):
                impact = event["t"]
        if last_move:
            self.pointer(last_move)
        if impact is not None:
            self.page.wait_for_timeout(min(350, t - impact))
        self.clocks(data, t, freeze=True)
        for key, (stamp, state) in power.items():
            if "remaining" in state:
                state = dict(state, remaining=max(0, state["remaining"] - (t - stamp)))
            self.studio.frames[key].evaluate("s=>desktop.machine.restorePower(s,true)", state)
        for key, notice in self.notices.items():
            if notice:
                self.notices[key] = {
                    "id": notice["id"],
                    "remaining": notice["remaining"] + notice.get("t", 0) - t,
                }

    def arm(self, events, controls):
        for name, frame in self.studio.frames.items():
            words = [event for event in events if event["device"] == name and event["kind"] in WORDS]
            frame.evaluate("plan=>desktop.tape.arm(plan)", {"settings": controls, "events": words})
            if name in self.notices:
                frame.evaluate("info=>desktop.notifications.restoreToast(info)", self.notices[name])
        self.layer = not (controls["move"] and controls["click"])
        if self.layer:
            self.page.evaluate((SCRIPTS / "retake_pointer.js").read_text(encoding="utf8"), controls)

    def inputs(self, controls):
        if self.layer and (controls["move"] or controls["click"]):
            for event in self.page.evaluate("studio.pointerLayer.drain()"):
                self.pointer(event, use_point=controls["move"])

    def perform(self, event, controls):
        kind = event["kind"]
        if kind in POINTER:
            if kind == "move":
                if not controls["move"]:
                    self.pointer(event)
            elif not controls["click"]:
                self.pointer(event, use_point=not controls["move"])
        elif kind == "command" and controls["typing"] != "auto":
            return
        else:
            self.act(event)


class Retake:
    """A disposable stage. The manager and the user's current scene stay open."""

    def __init__(self, browser, shelf, request, notify):
        self.shelf, self.key = shelf, request["recording"]
        self.data = data = shelf.read(self.key)
        self.first, self.end = interval(request["first"], request["end"], data["frames"])
        self.fps = data["camera"]["fps"]
        self.begin = self.first * 1000 / self.fps
        self.span = (self.end - self.first) * 1000 / self.fps
        self.controls = shelf.options.copy()
        self.events = [
            dict(e, seq=i)
            for i, e in enumerate(data["events"])
            if self.begin <= e["t"] < self.end * 1000 / self.fps
        ]
        self.index = 0
        self.take = None
        self.staging = None
        self.deadline = None
        self.errors = []
        self.context = browser.new_context(
            viewport=data["baseline"]["viewport"],
            color_scheme="dark",
            locale="zh-CN",
            service_workers="block",
        )
        try:
            p = self.page = self.context.new_page()
            p.set_default_timeout(15000)
            p.on("pageerror", lambda e: self.errors.append(str(e)))
            p.add_init_script(script="window.castKeys=['F7','F8'];window.retakeStage=true")
            p.expose_binding(
                "sendRetakeKey",
                lambda source, key: notify(self, key) if source["frame"] == p.main_frame else None,
            )
            studio = self.studio = Studio(
                p,
                list(data["configs"]),
                computers=data["configs"],
                away=data.get("away"),
                shoot=data.get("shoot", False),
                film_copy=True,
            )
            install_cursor(p, True)
            install(studio)
            p.evaluate("""()=>{
                const mask=document.createElement('div')
                mask.id='restore'
                mask.style.cssText='position:fixed;inset:0;background:#171b24;z-index:2147483647;display:grid;place-items:center;color:#dee5fd;font:17px Microsoft YaHei UI,sans-serif;pointer-events:none'
                mask.textContent='正在还原选区起点…'
                document.body.append(mask)
            }""")
            director = Director(p, studio, None)
            director.resume(data["baseline"], hold_power=True)
            self.player = Player(studio, director)
            self.anchor = self.seek_source()
            self.player.seek(*self.anchor)
            if self.errors:
                raise ValueError(self.errors[0])
            p.evaluate("""()=>{
                document.getElementById('restore')?.remove()
                studio.key=k=>{if(k==='F7'||k==='F10')window.sendRetakeKey(k)}
                studio.status='准备接管 · ';studio.title()
            }""")
            p.bring_to_front()
            self.countdown = self.controls["countdown"]
            if self.countdown:
                for frame in studio.frames.values():
                    frame.evaluate("window.retakePreparing=true")
                p.evaluate(
                    """n=>{
                    const mask=document.createElement('div')
                    mask.id='countdown'
                    mask.style.cssText='position:fixed;inset:0;background:#080d19a6;z-index:2147483647;display:grid;align-content:center;justify-items:center;color:white;gap:14px;font:18px Microsoft YaHei UI,sans-serif'
                    const counter=document.createElement('b')
                    counter.style.cssText='font:600 80px Segoe UI,sans-serif'
                    mask.append('准备接管',counter,'F7 取消　·　F10 结束并保存')
                    document.body.append(mask)
                    counter.textContent=n
                    const timer=setInterval(()=>{if(--n>0)counter.textContent=n;else clearInterval(timer)},1000)
                    mask.onpointerdown=e=>e.preventDefault()
                }""",
                    self.countdown,
                )
            self.deadline = time.monotonic() + self.countdown
        except Exception:
            self.context.close()
            raise

    def seek_source(self):
        # A splice keeps the original suffix. Seeking there should reconstruct the
        # old scene, even when an actor closed a window at the end of the insert.
        data, at = self.data, self.begin
        seen = set()
        while data.get("parent") and data.get("edit"):
            edit = data["edit"]
            a = edit["first"] * 1000 / self.fps
            b = (edit["first"] + edit["length"]) * 1000 / self.fps
            if a < at < b or data["parent"] in seen:
                break
            if at >= b:
                at += edit["end"] * 1000 / self.fps - b
            seen.add(data["parent"])
            data = self.shelf.read(data["parent"])
        return data, at

    def cue(self, action, frame):
        fields = action_fields(action)
        if fields:
            self.page.evaluate("v=>studio.tape.cue(v)", {"device": frame.name, "action": fields})

    def start(self):
        p = self.page
        self.player.arm(self.events, self.controls)
        self.player.clocks(*self.anchor)
        self.staging = TemporaryDirectory(dir=self.shelf.directory, prefix=".retake-")
        self.output = Path(self.staging.name) / "take.mp4"
        self.take = Take(p, self.output.parent / "insert/take.mp4", announce=False, fps=self.fps)
        for frame in self.studio.frames.values():
            frame.evaluate("()=>{window.retakePreparing=false;desktop.tape.record(true)}")
        p.evaluate("""()=>{
          document.getElementById('countdown')?.remove()
          studio.tape.start()
          studio.recording(true,'● 接管中　F10 保存　F7 取消　· ')
        }""")
        p.recording_track = self
        self.take.start()
        for frame in self.studio.frames.values():
            frame.evaluate("desktop.machine.runTimer()")
        if self.controls["camera"]:
            self.take.camera["keys"] = clip_camera(self.data["camera"], self.first, self.end)

    def step(self):
        if self.errors:
            raise ValueError(self.errors[0])
        if self.take is None:
            if time.monotonic() < self.deadline:
                return False
            self.start()
        elapsed = round((time.monotonic() - self.take.start_time) * 1000)
        self.player.inputs(self.controls)
        while self.index < len(self.events) and self.events[self.index]["t"] <= self.begin + elapsed:
            event = self.events[self.index]
            self.index += 1
            if (
                event["kind"] == "move"
                and self.index < len(self.events)
                and self.events[self.index]["kind"] == "move"
                and self.events[self.index]["t"] <= self.begin + elapsed
            ):
                continue
            self.player.perform(event, self.controls)
        return self.controls["duration"] == "fixed" and elapsed >= self.span

    def finish(self):
        take, self.take = self.take, None
        if not take:
            raise ValueError("接管还未开始")
        take.stop()
        self.page.recording_track = None
        patch = timeline(self.page.evaluate("studio.tape.stop()"), take.music.zero, take.camera)
        stats = [frame.evaluate("desktop.tape.stats()") for frame in self.studio.frames.values()]
        length = (
            self.end - self.first
            if self.controls["duration"] == "fixed"
            else max(1, round(take.duration * self.fps))
        )
        data = self.data
        audio = assemble(
            self.shelf.path(self.key) / "take.mp4",
            take.path,
            self.output,
            first=self.first,
            end=self.end,
            total=data["frames"],
            length=length,
            size=data["camera"]["output"],
            fps=self.fps,
        )
        delta = length - (self.end - self.first)
        total = data["frames"] + delta
        events = [e for e in data["events"] if e["t"] < self.begin]
        events.extend(dict(e, t=round(e["t"] + self.begin)) for e in patch if e["t"] < length * 1000 / self.fps)
        events.extend(
            dict(e, t=round(e["t"] + delta * 1000 / self.fps)) for e in data["events"] if e["t"] >= self.end * 1000 / self.fps
        )
        camera = dict(
            data["camera"],
            omit=[],
            audio=audio,
            keys=splice_camera(
                data["camera"], self.first, self.end, length, total, keep=self.controls["camera"]
            ),
        )
        edit = {
            "first": self.first,
            "end": self.end,
            "length": length,
            "controls": self.controls,
            "stats": stats,
        }
        write_tape(
            self.output,
            dict(data, parent=self.key, edit=edit, frames=total, camera=camera, events=events),
        )
        # Only publish a completed version. A cancelled recording never appears on the shelf.
        dest = self.shelf.path(datetime.now().astimezone().strftime("retake-%Y%m%d-%H%M%S-%f"))
        source = self.output.parent.resolve()
        if source.parent != self.shelf.directory or not source.name.startswith(".retake-"):
            raise ValueError("重录临时目录不属于当前工作区")
        source.rename(dest)
        self.output = dest / "take.mp4"
        print("已另存重录", self.output, flush=True)
        return dest.name

    def close(self):
        try:
            if self.take and self.take.active:
                self.take.stop(discard=True)
                self.take = None
        finally:
            self.context.close()
            if self.staging:
                self.staging.cleanup()
