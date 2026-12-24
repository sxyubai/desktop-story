"""Local cast and shooting library. Only the separate Studio page is ever recorded."""

import argparse
import json
from collections import deque
from datetime import datetime
from pathlib import Path
from subprocess import SubprocessError
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from cast_exchange import Exchange
from cast_library import CastLibrary
from manual_record import Take
from playwright.sync_api import Error, sync_playwright
from retake import Retake, Shelf
from studio import FILM, Studio, install_cursor
from studio_cast import device_path, read_json, save_json, studio_configs
from studio_direction import Director
from studio_paths import BLISS

# Report data, media and browser errors in the panel. Keep the previous desktop alive.
OPERATION_ERRORS = (Error, OSError, ValueError, TypeError, LookupError, RuntimeError, SubprocessError)
DEFAULT_ROOT = FILM / "out/studio/manager"
DEFAULT_CAST = FILM / "stories/studio/cast-studio.json"
ORIGIN = "https://cast.xgram.invalid"
UI = FILM / "engine/studio"
ASSETS = FILM / "site/assets"
PUBLIC = {
    "/": UI / "cast.html",
    "/cast.css": UI / "cast.css",
    "/cast.js": UI / "cast.js",
    "/cast_relations.js": UI / "cast_relations.js",
    "/workbench.js": UI / "workbench.js",
    "/workbench.css": UI / "workbench.css",
    "/retake.js": UI / "retake.js",
    "/retake.css": UI / "retake.css",
    "/avatars.png": ASSETS / "avatars/chat-atlas.png",
    "/dark.jpg": ASSETS / "w11_wallpaper_dark.jpg",
    "/light.jpg": ASSETS / "w11_wallpaper.jpg",
    "/bliss.jpg": BLISS,
}


def serve(route, library, shelf):
    url = route.request.url
    if url.startswith(ORIGIN + "/recording/"):
        return shelf.media(route, unquote(urlsplit(url).path.removeprefix("/recording/")))
    if url.startswith(ORIGIN + "/wallpaper/"):
        key = unquote(urlsplit(url).path.split("/")[-1])
        try:
            raw, kind = library.wallpaper(key)
        except (ValueError, KeyError, OSError):
            return route.abort()
        return route.fulfill(body=raw, content_type=kind, headers={"Cache-Control": "no-store"})
    path = PUBLIC.get(urlsplit(url).path)
    if url.startswith(ORIGIN + "/") and path and path.is_file():
        return route.fulfill(path=path)
    return route.abort()


class DesktopSession:
    """One isolated group of live virtual computers, with its own recording and hotkeys."""

    def __init__(self, browser, library, notify, *, selected=None, point=None, viewport=None):
        self.library = library
        self.record_fps = None
        self.shelf = Shelf(library.root)
        self.track_error = None
        self.take = None
        self.point = point
        self.cast, saved = library.load(point) if point else (library.lineup(), None)
        configs = studio_configs(self.cast)
        self.transit_file = library.root / "transfers.json"
        self.links = {}
        pending = []
        if not point and self.transit_file.is_file():
            stored = read_json(self.transit_file)
            if stored.get("version") != 1 or not isinstance(stored.get("links"), dict):
                raise ValueError("待传输存档版本不兼容")
            self.links = stored["links"]
            pending = stored["messages"]
            for cfg in configs.values():
                if cfg["machineId"] in self.links:
                    cfg["network"] = self.links[cfg["machineId"]]
        if selected is not None and selected not in configs:
            raise ValueError("所选电脑不存在")
        options = {"viewport": viewport} if viewport else {"no_viewport": True}
        if saved and getattr(browser, "native", False):
            options["viewport"] = saved.get("viewport", viewport)
        self.context = browser.new_context(
            **options, color_scheme="dark", locale="zh-CN", service_workers="block"
        )
        try:
            p = self.page = self.context.new_page()
            p.set_default_timeout(15000)
            p.on("pageerror", lambda e: notify(self, "error", str(e)))
            keys = ["F7", "F8"] if point else ["F7"]
            p.add_init_script(script="window.castKeys=" + json.dumps(keys))
            p.expose_binding(
                "sendCastKey",
                lambda source, key: notify(self, key) if source["frame"] == p.main_frame else None,
            )
            self.studio = Studio(
                p,
                list(configs),
                computers=configs,
                role_directory=library.devices,
                film_copy=bool(point),
                away=self.cast.get("away"),
            )
            p.replay_studio = self.studio
            self.director = Director(p, self.studio, None)
            install_cursor(p, False)
            if saved:
                self.director.resume(saved)
            else:
                self.studio.select(selected or next(iter(configs)))
                if pending:
                    p.evaluate("rows=>studio.transit.restore(rows)", pending)
            p.evaluate("""()=> {
              const key=studio.key.bind(studio)
              studio.interactive=true
              studio.key=k=>{
                if(k==='F10'||window.castKeys.includes(k))window.sendCastKey(k)
                else key(k)
              }
              studio.recording(false,'')
            }""")
        except Exception:
            self.context.close()
            raise

    def summary(self):
        key = self.studio.current().name
        return {
            "device": key,
            "label": self.studio.config[key]["label"],
            "point": self.point,
            "recording": bool(self.take),
            "trackError": self.track_error,
            **self.page.evaluate("studio.transit.status()"),
            "computers": {k: c["label"] for k, c in self.studio.config.items()},
        }

    def flush(self):
        if self.point:
            return
        with self.studio.hold_delivery():
            messages = self.page.evaluate("studio.transit.snapshot(true)")
            links = self.page.evaluate("""()=>Object.fromEntries([...systems.keys()].map(name=>{
                const {latency,kbps}=studio.network.state(name)
                return [name,{online:studio.linkEnabled(name),latency,kbps}]
            }))""")
            for key, link in links.items():
                self.links[self.studio.config[key]["machineId"]] = link
            for frame in self.studio.frames.values():
                frame.evaluate("desktop.role.save(false)")
            save_json(self.transit_file, {"version": 1, "links": self.links, "messages": messages})

    def record(self):
        if self.take:
            take, self.take = self.take, None
            take.stop()
            self.track_error = take.track_error
            self.page.evaluate("studio.recording(false,'已保存 · ')")
            return take.path
        take = Take(self.page, self.shelf.new("manual"), fps=self.record_fps)
        take.start()
        self.take = take
        self.track_error = take.track_error
        self.page.evaluate("studio.recording(true,'● 录制中 · ')")

    def save(self, label, *, fork=False, reason="manual"):
        scene = self.director.snapshot()
        point = self.library.save_point(self.cast, scene, label, self.point, fork=fork, reason=reason)
        if self.point:
            self.point = point["id"]
        return point

    def close(self):
        if self.take:
            self.take.stop()
            self.take = None
        self.context.close()


class Manager:
    """Serialize UI commands on Playwright's owning thread, outside binding callbacks."""

    def __init__(self, browser, library, viewport=None):
        self.exchange = None
        self.browser, self.lib, self.viewport = browser, library, viewport
        self.live = self.retake = None
        self.shelf = Shelf(library.root)
        self.clip = None
        self.pending = deque()
        self.errors = []
        options = {"viewport": viewport} if viewport else {"no_viewport": True}
        self.context = browser.new_context(**options, locale="zh-CN", service_workers="block")
        self.context.route("**/*", lambda route: serve(route, library, self.shelf))
        p = self.page = self.context.new_page()
        p.on("pageerror", lambda e: self.errors.append(str(e)))
        p.expose_binding(
            "castCommand",
            lambda source, action: (
                self.pending.append((None, action)) if source["frame"] == p.main_frame else None
            ),
        )
        p.goto(ORIGIN + "/")
        self.publish()

    def notify(self, session, key, error=""):
        self.pending.append((session, {"op": key, "error": error}))

    def publish(self, *, message="", error="", **selection):
        if self.page.is_closed():
            return
        model = self.lib.summary()
        model.update(
            recordings=self.shelf.list(),
            settings=self.shelf.options,
            clip=self.clip,
            retaking=self.retake is not None,
        )
        model["takesPath"] = str(self.lib.root / "takes")
        model.update(
            live=self.live.summary() if self.live else None, message=message, error=error, **selection
        )
        self.page.evaluate("model=>window.castRender(model)", model)

    def _load(self, **options):
        # Preserve the current desktop until all replacement frames have successfully loaded.
        old = self.live
        new = DesktopSession(self.browser, self.lib, self.notify, **options, viewport=self.viewport)
        self.live = new
        if old:
            old.close()
        new.page.bring_to_front()

    def _end(self, *, disconnect_remote=False):
        live = self.live
        if live.page.evaluate("studio.transit.remotePending()"):
            if not disconnect_remote:
                raise ValueError("远程共享仍在传输，请等待完成或先断开共享")
            live.page.evaluate("studio.shareRemote(false)")
        if live.take:
            path = live.record()
            if not live.track_error:
                self.open_clip(path.parent.name)
        if live.point:
            live.save("结束前 " + self._stamp(), reason="exit")
        else:
            live.flush()
        self.live = None
        live.close()
        self.page.bring_to_front()

    @staticmethod
    def _stamp():
        return datetime.now().astimezone().strftime("%H:%M:%S")

    def open_clip(self, key):
        self.clip = self.shelf.describe(key) if key else None
        return {"tab": "retake"}

    def end_retake(self, *, cancel=False):
        job, self.retake = self.retake, None
        self.page.bring_to_front()
        if cancel or not job.take:
            job.close()
            return {"tab": "retake", "message": "已取消接管，原片保留"}
        self.page.evaluate("window.castProcessing('正在合成新版本，原片保留…')")
        try:
            key = job.finish()
        finally:
            job.close()
        self.open_clip(key)
        info = self.clip["edit"]
        missing = (
            sum(s["remaining"] for s in info["stats"]) if info["controls"]["typing"] != "free" else 0
        )
        note = "已另存重录版本"
        if missing:
            note += f"，本次有 {missing} 步输入未完成"
        return {"tab": "retake", "message": note, "review": True}

    def initialize_desktops(self, configs, before):
        # Only first-time desktops and pending demo conversions need browser initialization.
        with TemporaryDirectory() as tmp:
            for key, cfg in configs.items():
                if before[key]:
                    save_json(device_path(tmp, cfg), before[key])
                cfg.pop("remoteTarget", None)
                cfg["autoSave"] = False
            context = self.browser.new_context(
                viewport={"width": 1280, "height": 720}, color_scheme="dark",
                locale="zh-CN", service_workers="block"
            )
            try:
                page = context.new_page()
                page.set_default_timeout(15000)
                studio = Studio(page, list(configs), computers=configs, role_directory=tmp)
                return {k: f.evaluate("desktop.session.save()") for k, f in studio.frames.items()}
            finally:
                context.close()
                self.page.bring_to_front()

    def dispatch(self, request):
        op = request["op"]
        live = self.live
        if op == "error":
            raise ValueError(request["error"])
        if self.retake:
            if op in ("F7", "cancelRetake"):
                return self.end_retake(cancel=True)
            if op in ("F10", "stopRetake"):
                return self.end_retake()
            if op == "resumeRetake":
                self.retake.page.bring_to_front()
                return {"tab": "retake"}
            raise ValueError("请先结束当前接管")
        if op == "recordings":
            items = self.shelf.list()
            key = request.get("recording")
            return self.open_clip(key or (items[0]["id"] if items else None))
        if op == "retakeSettings":
            self.shelf.configure(request["settings"])
            return {"tab": "retake", "message": "已保存接管设置"}
        if op == "retake":
            if live and live.take:
                raise ValueError("请先按 F10 保存当前录像")
            self.retake = Retake(self.browser, self.shelf, request, self.notify)
            return {"tab": "retake"}
        if op == "F7":
            self.page.bring_to_front()
            return {
                "device": live.studio.current().name,
                "tab": "shots" if live.point else "cast",
                "point": live.point,
            }
        if op == "transfers" and live:
            return {"showTransfers": True}
        if op == "F10":
            path = live.record()
            if live.track_error:
                return {"message": "仅录制画面和声音 · " + live.track_error}
            if path:
                self.open_clip(path.parent.name)
            return {"message": "已保存录像 " + str(path.parent.name) if path else "已开始录制"}
        if op == "focus":
            if not live:
                raise ValueError("请先进入桌面")
            if request.get("device"):
                live.studio.select(request["device"])
            live.page.bring_to_front()
            return {"device": live.studio.current().name}
        if op == "finish" and live:
            was_copy = bool(live.point)
            self._end(disconnect_remote=request.get("disconnectRemote") is True)
            return {
                "message": "已保存拍摄进度" if was_copy else "已保存全部电脑的布置",
                "point": live.point,
                "tab": "shots" if was_copy else "cast",
            }
        if live and live.take and op not in ("F8", "progress"):
            raise ValueError("请先按 F10 保存当前录像")
        if op == "base" and live and not live.point:
            with live.studio.hold_delivery():
                live.flush()
                point = live.save(request["label"])
            self._load(point=point["id"])
            return {
                "tab": "shots",
                "point": point["id"],
                "message": "已保存起点，当前拍摄在独立副本中进行",
            }
        if op in ("F8", "progress", "forkLive") and live and live.point:
            label = "快速保存 " + self._stamp() if op == "F8" else request["label"]
            point = live.save(label, fork=op == "forkLive")
            if op == "F8":
                live.page.evaluate(
                    "studio.recording(window.__recording, window.__recording?'● 录制中 · ':'已存进度 · ')"
                )
            return {"tab": "shots", "point": point["id"], "message": "已保存 " + label}
        if op == "reset" and live and live.point:
            start = self.lib.point(live.point)["base"]
            live.save("复位前 " + self._stamp(), reason="reset")
            self._load(point=start)
            return {"tab": "shots", "point": start, "message": "已保留复位前进度并还原起点"}
        if op in ("openPoint", "forkPoint"):
            if live and live.page.evaluate("studio.transit.remotePending()"):
                raise ValueError("请等待远程共享传输完成或断开共享后再切换存档")
            key = request["point"]
            chosen = self.lib.point(key)
            if op == "forkPoint":
                cast, scene = self.lib.load(key)
                chosen = self.lib.save_point(cast, scene, request["label"], key, fork=True)
            if live and live.point:
                live.save("切换前 " + self._stamp(), reason="switch")
            elif live:
                live.flush()
            self._load(point=chosen["id"])
            return {"tab": "shots", "point": chosen["id"], "message": "拍摄副本已就绪"}
        if live:
            raise ValueError("请先保存并结束当前桌面，再编辑电脑配置")
        if op == "previewExchange":
            self.exchange = Exchange(self.lib, request)
            return {"exchangePreview": self.exchange.preview}
        if op == "confirmExchange":
            exchange, self.exchange = self.exchange, None
            if exchange is None:
                raise ValueError("请重新预览换机影响")
            result = exchange.commit(self.lib, request.get("token"), self.initialize_desktops)
            return dict(result, message="已换回原电脑" if exchange.undo else "已交换账号，可在账号管理中换回")
        if op == "lineup":
            self.lib.choose(request["computers"])
            return {"message": "已更新本场电脑"}
        if op == "launch":
            self._load(selected=request["device"])
            return {"tab": "cast", "device": request["device"], "message": "布置完成后按 F7 返回"}
        result = self.lib.change(op, request)
        return dict(result, tab="cast", message="角色库已更新")

    def tick(self, wait=80):
        if self.retake:
            try:
                if self.retake.page.is_closed():
                    self.publish(**self.end_retake(cancel=True))
                    return
                if not self.pending:
                    if self.retake.step():
                        self.publish(**self.end_retake())
                    else:
                        self.page.wait_for_timeout(min(wait, 9))
                    return
            except OPERATION_ERRORS as error:
                if self.retake:
                    self.end_retake(cancel=True)
                self.errors.append(str(error))
                self.publish(error=str(error).split("\n")[0][:240], tab="retake")
                return
        if self.live and self.live.page.is_closed():
            old, self.live = self.live, None
            old.close()
            self.publish(message="桌面已关闭。此前保存的布置和进度均已保留。")
        if not self.pending:
            self.page.wait_for_timeout(wait)
            return
        source, command = self.pending.popleft()
        if source is not None and source != (self.retake or self.live):
            return
        try:
            was_retaking = bool(self.retake)
            result = self.dispatch(command)
        except OPERATION_ERRORS as error:
            self.errors.append(str(error))
            self.page.bring_to_front()
            self.publish(error=str(error).split("\n")[0][:240], tab="retake" if was_retaking else None)
        else:
            self.publish(**result)

    def close(self):
        try:
            if self.retake:
                self.retake.close()
            if self.live and not self.live.page.is_closed():
                if self.live.point:
                    self.live.save("关闭前 " + self._stamp(), reason="exit")
                else:
                    self.live.flush()
        finally:
            if self.live:
                self.live.close()
            self.context.close()


def main():
    parser = argparse.ArgumentParser(description="角色、电脑和拍摄存档管理器")
    parser.add_argument("--workspace", type=Path, default=DEFAULT_ROOT)
    parser.add_argument("--seed", type=Path, default=DEFAULT_CAST)
    args = parser.parse_args()
    legacy = (
        FILM / "out/studio/roles"
        if (args.workspace == DEFAULT_ROOT and args.seed == DEFAULT_CAST)
        else None
    )
    library = CastLibrary(args.workspace, args.seed, legacy)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=False, args=["--start-maximized"])
        panel = Manager(browser, library)
        print("角色管理器已打开。桌面中按 F7 返回，F9 切换电脑，F10 录制。", flush=True)
        try:
            while not panel.page.is_closed():
                panel.tick()
        except Error:
            if browser.is_connected() and not panel.page.is_closed():
                raise
        finally:
            if browser.is_connected():
                panel.close()
                browser.close()


if __name__ == "__main__":
    main()
