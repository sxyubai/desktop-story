"""Test the authoring UI and local shooting workflow against disposable role data."""

import argparse
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from cast_manager import DEFAULT_CAST, FILM, CastLibrary, Manager, sync_playwright
from studio_cast import save_json, studio_configs

OUT = FILM / "out/studio/manager-check"


class Driver:
    def __init__(self, browser, library):
        self.m = Manager(browser, library, {"width": 1366, "height": 768})
        self.p = self.m.page
        self.p.set_default_timeout(4500)
        self.p.locator("[data-action=launch]").first.wait_for()
        self.p.wait_for_timeout(260)

    def action(self, key):
        return self.p.locator(f'[data-action="{key}"]')

    def click(self, key):
        self.action(key).first.click()

    def pump(self):
        timeout = time.monotonic() + 4
        while not self.m.pending and time.monotonic() < timeout:
            self.p.wait_for_timeout(20)
        assert self.m.pending, ("no command", self.m.errors)
        while self.m.pending:
            self.m.tick()
        assert not self.m.errors, self.m.errors

    def send(self, key):
        self.click(key)
        self.pump()

    def keyboard(self, key):
        self.m.live.page.keyboard.press(key)
        self.pump()

    def fill(self, **values):
        for key, value in values.items():
            field = self.p.locator(f'[name="{key}"]')
            if field.evaluate("e=>e.tagName") == "SELECT":
                field.select_option(value)
            else:
                field.fill(value)
        self.send("confirm")

    def shot(self, name):
        self.p.evaluate("document.getElementById('toast').hidden=true")
        self.p.wait_for_timeout(160)
        self.p.screenshot(path=OUT / (name + ".png"))


def ui(browser, folder):
    lib = CastLibrary(folder, DEFAULT_CAST)
    d = Driver(browser, lib)
    d.shot("home")
    d.click("lineup")
    d.click("clearDevices")
    for key in ("man", "man_work"):
        d.p.locator(f'.lineup [value="{key}"]').check()
    d.shot("lineup")
    d.send("confirm")
    assert list(lib.lineup()["computers"]) == ["man", "man_work"]
    assert list(lib.lineup()["roles"]) == ["man"]
    d.click("createRole")
    d.shot("editor")
    d.click("avatar-7")
    d.fill(name="宋雨", pcName="便携本", theme="light", wallpaper="light")
    role = list(lib.cast["roles"])[-1]
    laptop = list(lib.cast["computers"])[-1]
    assert lib.cast["roles"][role] == {"name": "宋雨", "avatar": 7}
    d.click("editRole")
    d.fill(name="宋雨晴")
    assert lib.cast["computers"][laptop]["user"] == "宋雨"
    d.click("addDevice")
    d.fill(pcName="家用电脑", os="w11", theme="dark")
    home = list(lib.cast["computers"])[-1]
    d.click("editDevice")
    d.p.locator("[name=quiet]").check()
    d.fill(pcName="工作电脑", remoteTarget=laptop, wallpaper="dark")
    d.click("addDevice")
    d.fill(pcName="旧电脑", os="xp", wallpaper="bliss")
    old = list(lib.cast["computers"])[-1]
    d.click("device-" + home)
    d.shot("multiple")
    d.click("duplicateRole")
    d.fill(name="付文")
    new_role = list(lib.cast["roles"])[-1]
    copies = [v for v in studio_configs(lib.cast).values() if v["role"] == new_role]
    assert len(copies) == 3 and copies[1]["remoteTarget"] == copies[0]["device"]
    assert (
        copies[1]["quiet"] and copies[1]["wechat"]["id"] != lib.cast["computers"][home]["wechat"]["id"]
    )
    d.p.locator("#search").fill("宋雨")
    assert d.p.locator(".person").count() == 1
    d.click("role-" + role)
    d.click("device-" + old)
    assert "Windows XP" in d.p.locator(".wall").inner_text()
    d.p.locator("#search").fill("")
    for w, h in ((1024, 690), (800, 690), (390, 780)):
        d.p.set_viewport_size({"width": w, "height": h})
        assert d.p.evaluate(
            "document.body.scrollWidth <= innerWidth && main.scrollWidth <= main.clientWidth + 1"
        )
    d.p.set_viewport_size({"width": 1366, "height": 768})
    d.click("tabShots")
    assert d.action("backCast").is_visible()
    d.click("backCast")
    d.click("help")
    assert "F8" in d.p.locator("dialog").inner_text()
    d.p.keyboard.press("Escape")
    assert not d.m.errors, d.m.errors
    d.m.close()
    restored = CastLibrary(folder, DEFAULT_CAST)
    assert restored.cast == lib.cast
    assert restored.excluded == {"yao", "chen"}
    print(
        "PASS role creation, copy, editing, per-device settings, search, viewports, reopen", flush=True
    )


def shooting(browser, folder):
    seed = folder / "seed.json"
    save_json(
        seed,
        {
            "man": {
                "user": "许满",
                "os": "w11",
                "theme": "dark",
                "wechat": {
                    "id": "man",
                    "name": "许满",
                    "contacts": [{"id": "helper", "name": "文件传输助手"}],
                },
            }
        },
    )
    lib = CastLibrary(folder, seed)
    d = Driver(browser, lib)
    d.click("addDevice")
    d.p.locator("[name=wallpaper]").select_option("photo")
    d.p.locator("input[type=file]").set_input_files(FILM / "site/assets/w11_wallpaper.jpg")
    d.fill(pcName="笔记本", theme="light")
    laptop = list(lib.cast["computers"])[-1]
    assert d.p.evaluate("""async()=>{
        const img=new Image();img.src=getComputedStyle(document.querySelector('.wall')).backgroundImage.split('"')[1]
        await img.decode();return img.naturalWidth>500
    }""")
    d.send("launch")
    live = d.m.live
    assert live.studio.current().name == laptop
    a, b = live.studio.frames["man"], live.studio.frames[laptop]
    assert a.evaluate("desktop.role.state().theme") == "dark"
    assert b.evaluate("desktop.role.state().theme") == "light"
    assert b.evaluate("desktop.role.state().wallpaper") == "photo"
    assert a.evaluate("desktop.role.state().wallpaper") == "system"
    assert a.evaluate("desktop.files.machineId") != b.evaluate("desktop.files.machineId")
    for frame, text in ((a, "书房"), (b, "家里")):
        frame.evaluate("v=>desktop.files.write('D:/location.txt',v)", text)
    b.evaluate("desktop.apps.send('wechat','open',{id:'man'})")
    b.evaluate("desktop.apps.send('wechat','send',{text:'第一场'})")
    a.wait_for_function(
        "desktop.apps.send('wechat','state').dialogs.some(c=>c.messages.at(-1)?.text==='第一场')"
    )
    b.evaluate("desktop.apps.send('wechat','draft',{text:'未发送'})")
    live.page.wait_for_timeout(500)
    live.page.screenshot(path=OUT / "desk.png")
    d.keyboard("F7")
    assert d.action("base").is_visible()
    d.shot("design")
    d.click("base")
    d.fill(label="第一场 · 回家路上")
    base = lib.points[0]["id"]
    assert d.m.live.point == base
    baseline = {p.name: p.read_bytes() for p in lib.devices.glob("*.json")}
    assert len(baseline) == 2
    pristine = lib.path(base).read_bytes()
    # This fixture uses only the synthetic computers created above.
    (OUT / "synthetic-base.json").write_bytes(pristine)

    def check_files(a, b):
        assert [
            d.m.live.studio.frames[k].evaluate(
                "new TextDecoder().decode(desktop.files.read('D:/location.txt'))"
            )
            for k in ("man", laptop)
        ] == [a, b]

    def set_file(value):
        d.m.live.studio.frames[laptop].evaluate("v=>desktop.files.write('D:/location.txt',v)", value)

    check_files("书房", "家里")
    assert d.m.live.studio.current().name == laptop
    assert d.m.live.studio.current().evaluate("desktop.role.state().wallpaper") == "photo"
    assert d.m.live.studio.current().evaluate("desktop.snapshot().windows[0].app") == "wechat"
    assert d.m.live.studio.current().evaluate(
        "desktop.apps.send('wechat','state').dialogs.some(c=>c.draft==='未发送')"
    )
    set_file("公司")
    d.keyboard("F8")
    assert len(lib.points) == 2
    d.keyboard("F7")
    d.click("progress")
    d.fill(label="收到消息后")
    main = lib.points[-1]["id"]
    d.click("forkLive")
    d.fill(label="提前回复")
    branch = lib.points[-1]
    assert branch["parent"] == main and branch["base"] == base and branch["group"] == "提前回复"
    set_file("车站")
    d.send("reset")
    assert lib.points[-1]["reason"] == "reset"
    assert d.m.live.point == base
    check_files("书房", "家里")
    d.keyboard("F7")
    d.shot("timeline")
    d.send("finish")
    assert not d.m.live
    d.click("tabCast")
    d.click("editRole")
    d.fill(name="新角色名")
    d.m.close()
    lib = CastLibrary(folder, seed)
    d = Driver(browser, lib)
    d.click("tabShots")
    d.click("shot-" + main)
    d.click("forkPoint")
    d.fill(label="稍后回信")
    assert d.m.live.studio.config["man"]["roleName"] == "许满"
    check_files("书房", "公司")
    assert lib.points[-1]["parent"] == main
    d.keyboard("F10")
    take = d.m.live.take
    d.m.live.page.wait_for_timeout(530)
    d.m.live.page.keyboard.press("F9")
    d.m.live.page.wait_for_function("studio.active==='man'")
    d.m.live.page.wait_for_timeout(450)
    d.keyboard("F10")
    assert take.path.is_file() and take.path.stat().st_size > 1000
    d.keyboard("F7")
    d.send("finish")
    assert {p.name: p.read_bytes() for p in lib.devices.glob("*.json")} == baseline
    assert lib.path(base).read_bytes() == pristine
    assert not d.m.errors, d.m.errors
    d.m.close()
    print(
        "PASS UI multi-PC, chat, replay, branching, auto backup, reset, reopen and F10",
        take.path,
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=["ui", "shooting", "all"], nargs="?", default="all")
    part = parser.parse_args().part
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        for func in (ui, shooting):
            if part in (func.__name__, "all"):
                with TemporaryDirectory() as temp:
                    func(browser, Path(temp))
        browser.close()
