"""Windows workbench. One native panel and a separate, directly interactive Studio surface."""

import os
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from cast_manager import (
    DEFAULT_CAST,
    DEFAULT_ROOT,
    FILM,
    CastLibrary,
    Manager,
    sync_playwright,
)
from studio import run_actions
from capture_master import SUPPORTED_FPS, FILM_FPS
from studio_cast import read_json, save_json

CHECK = os.environ.get("XINGMANG_CHECK") == "1"
VIEWPORT = {"width": 1280, "height": 720}


def connect(pw):
    profile = Path(os.environ["XINGMANG_PROFILE"])
    # This port belongs to the isolated, ephemeral WebView2 profile created by our parent window.
    for _ in range(200):
        for location in (profile / "EBWebView", profile):
            path = location / "DevToolsActivePort"
            if path.is_file():
                lines = path.read_text(encoding="ascii").splitlines()
                if len(lines) >= 2 and lines[1].startswith("/devtools/browser/"):
                    return pw.chromium.connect_over_cdp(
                        f"ws://127.0.0.1:{int(lines[0])}{lines[1]}", timeout=15000
                    )
        time.sleep(0.05)
    raise RuntimeError("未找到当前工作台的 WebView2 通道")


class Surface:
    """Each surface owns one view, its own page routes and a separate Studio script world."""

    def __init__(self, host, page, key, size):
        self.host, self.page = host, page
        page.workbench_id = key
        page.workbench_size = size
        page.progress = lambda n, total, label: host.panel.evaluate(
            "s=>document.getElementById('operation').textContent=s",
            f"载入电脑  {n} / {total}　·　{label}",
        )
        page.emulate_media(color_scheme="dark")
        # The embedded browser has a pre-created context. Match Studio's service_workers="block".
        page.add_init_script(script="delete Navigator.prototype.serviceWorker")
        self.route = page.route

    def new_page(self):
        return self.page

    def close(self):
        if self.page != self.host.panel and not self.host.panel.is_closed():
            self.host.panel.evaluate(
                "id=>chrome.webview.postMessage({op:'remove',id})",
                self.page.workbench_id,
            )


class NativeBrowser:
    native = True

    def __init__(self, browser):
        self.context = browser.contexts[0]
        self.panel = (
            self.context.pages[0]
            if self.context.pages
            else self.context.wait_for_event("page")
        )
        self.serial = 0

    def new_context(self, **options):
        size = options.get("viewport") or VIEWPORT
        if not self.serial:
            self.serial = 1
            self.panel.add_init_script(script="window.xingmangNative=true")
            return Surface(self, self.panel, "panel", size)
        self.serial += 1
        key = "stage-" + str(self.serial)
        with self.context.expect_page(timeout=12000) as opened:
            self.panel.evaluate(
                """([id,w,h])=>new Promise((ok,fail)=>{
                const timer=setTimeout(()=>fail(Error('创建桌面超时')),10000)
                const ready=e=>{
                  if(e.data!=='created:'+id)return
                  clearTimeout(timer);chrome.webview.removeEventListener('message',ready);ok()
                }
                chrome.webview.addEventListener('message',ready)
                chrome.webview.postMessage({op:'create',id,w,h,dpi:devicePixelRatio})
            })""",
                [key, size["width"], size["height"]],
            )
        return Surface(self, opened.value, key, size)


class Workbench(Manager):
    def __init__(self, browser, library):
        self.done = False
        self.rate_file = library.root / "recording-rate.json"
        self.rate = FILM_FPS
        if self.rate_file.is_file():
            try:
                saved = read_json(self.rate_file)
                if isinstance(saved,dict) and type(saved.get("fps")) is int and saved["fps"] in SUPPORTED_FPS:
                    self.rate = saved["fps"]
            except (ValueError, OSError):
                print("无法读取帧率偏好，将使用默认值", self.rate)
        self.last_poll = 0
        self.last_state = None
        super().__init__(NativeBrowser(browser), library, VIEWPORT)
        self.page.evaluate("chrome.webview.postMessage({op:'ready',id:'panel'})")

    def publish(self, **data):
        job = self.retake or self.live
        if job:
            data["surface"] = {
                "id": job.page.workbench_id,
                **job.page.workbench_size,
                "devices": {
                    k: {
                        f: v.get(f)
                        for f in ("roleName", "roleAvatar", "name", "os", "label")
                    }
                    for k, v in job.studio.config.items()
                },
            }
            data["controls"] = self.status()
            data["rates"] = list(SUPPORTED_FPS)
            self.last_state = data["controls"]
        super().publish(**data)

    def status(self):
        job = self.retake or self.live
        frame = job.studio.current()
        state = frame.evaluate("""()=>({
            phase:desktop.machine.state().phase, online:desktop.network.online,
            pending:desktop.network.pending||0, theme:desktop.theme?.current(),
            quiet:desktop.notifications.state().quiet, keyboard:desktop.pointers.keyboard,
            qqVersion:desktop.qqSkin?.version(),
            xpSound:desktop.xpSound?.state(),
            remote:desktop.remote?.state().visible||false
        })""")
        state.update(job.page.evaluate("studio.transit.status()"))
        state["device"] = frame.name
        state["recording"] = bool(job.take)
        if not self.retake:
            job.record_fps = self.rate
        state["fps"] = job.fps if self.retake else self.rate
        if job.take:
            if not hasattr(job.take, "wall_start"):
                job.take.wall_start = round(
                    (time.time() - time.monotonic() + job.take.start_time) * 1000
                )
            state["start"] = job.take.wall_start
        return state

    def tick(self, wait=45):
        super().tick(wait)
        if (
            not self.done
            and (self.live or self.retake)
            and time.monotonic() > self.last_poll + 0.5
        ):
            self.last_poll = time.monotonic()
            state = self.status()
            if state != self.last_state:
                self.last_state = state
                self.page.evaluate("s=>window.updateDesk?.(s)", state)

    def control(self, request):
        live = self.live
        if not live or self.retake:
            raise ValueError("请先进入桌面")
        key = request["key"]
        follow_up = []
        frame = live.studio.current()
        if frame.name != request.get("device"):
            raise ValueError("当前电脑已切换，请重新选择操作")
        state = self.status()
        if key == "fps":
            rate = request.get("fps")
            if live.take or type(rate) is not int or rate not in SUPPORTED_FPS:
                raise ValueError("请在开拍前选择可用的帧率")
            save_json(self.rate_file, {"fps": rate})
            self.rate = live.record_fps = rate
            return {}
        if key == "save":
            if live.point:
                raise ValueError("拍摄副本请保存进度")
            live.flush()
            return {"message": "已保存本场所有电脑的布置"}
        if key == "keyboard":
            frame.evaluate("desktop.pointers.toggleKeyboard()")
            return {}
        if key == "network":
            action = {"network": {"online": not state["online"]}}
        elif key == "xpSound" and state.get("xpSound"):
            action = {"app":"role", "verb":"configure", "data":{"xpSound":request["levels"]}}
        elif key == "qqVersion" and state.get("qqVersion"):
            data = {"qqVersion": request["mode"]}
            if "show" in request:
                data["qqShow"] = request["show"]
            if "year" in request:
                data["storyYear"] = request["year"]
            target=request.get("open")
            if target:
                verb={"qq":"launch","qqPanel":"panel","qqLogin":"login"}.get(target)
                if not verb:
                    raise ValueError("未知 QQ 窗口")
                follow_up.append({"app":"qq","verb":verb})
            action = {"app": "role", "verb": "configure", "data": data}
        elif key in ("qqLogin", "qqPanel") and state.get("qqVersion"):
            action = {"app":"qq", "verb":"login" if key == "qqLogin" else "panel"}
        elif key == "quiet":
            action = {
                "app": "notifications",
                "verb": "quiet",
                "data": {"value": not state["quiet"]},
            }
        elif key == "theme":
            action = {
                "app": "theme",
                "verb": "set",
                "data": {"mode": "light" if state.get("theme") == "dark" else "dark"},
            }
        elif key == "lock":
            verb = {
                "desktop": "lock",
                "locked": "login",
                "login": "login",
                "off": "boot",
            }.get(state["phase"])
            if not verb:
                raise ValueError("请等待电脑完成启动或关机")
            action = {"app": "machine", "verb": verb}
        elif key == "remote":
            dest = request.get("target")
            if state["remote"]:
                action = {"app": "remote", "verb": "disconnect"}
            elif dest in live.studio.frames and dest != frame.name:
                action = {"app": "remote", "verb": "connect", "data": {"target": dest}}
            else:
                raise ValueError("请选择另一台电脑")
        elif key in ("files", "note", "web", "wechat", "qq", "music", "gpt"):
            action = {"app": key}
        else:
            raise ValueError("未识别的桌面操作")
        run_actions(
            live.page,
            [action,*follow_up],
            studio=live.studio,
            director=live.director,
            root_frame=frame,
        )
        return {}

    def dispatch(self, request):
        op = request["op"]
        if op == "exit":
            if self.retake:
                self.end_retake(cancel=True)
            if self.live:
                self._end(disconnect_remote=request.get("disconnectRemote") is True)
            self.done = True
            return {}
        if op == "control":
            return self.control(request)
        if op == "openFolder":
            folder = self.shelf.directory
            if request.get("recording"):
                folder = self.shelf.path(request["recording"])
            folder.mkdir(parents=True, exist_ok=True)
            os.startfile(str(folder))
            return {}
        result = super().dispatch(request)
        if op in (
            "launch",
            "focus",
            "openPoint",
            "forkPoint",
            "reset",
            "base",
            "retake",
            "resumeRetake",
        ):
            result["tab"] = "workbench"
            result["focusStage"] = True
        if op == "launch":
            result["message"] = ""
        if op == "finish":
            result["tab"] = "workbench"
        return result


def main():
    # The native shell reads both pipes as UTF-8, including in the packaged runtime.
    for stream in (sys.stdout, sys.stderr):
        if stream is not None:
            stream.reconfigure(encoding="utf-8")
    with sync_playwright() as pw, TemporaryDirectory() as scratch:
        browser = connect(pw)
        root = Path(scratch) if CHECK else DEFAULT_ROOT
        library = CastLibrary(
            root, DEFAULT_CAST, None if CHECK else FILM / "out/studio/roles"
        )
        panel = Workbench(browser, library)
        try:
            if CHECK:
                from workbench_check import check

                check(panel)
            else:
                while not panel.done and not panel.page.is_closed():
                    panel.tick(40)
        finally:
            if browser.is_connected():
                panel.close()


if __name__ == "__main__":
    main()
