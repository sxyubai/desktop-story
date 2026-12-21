"""Check the boundary between disposable QQ sessions and explicit disk saves."""
from pathlib import Path
from tempfile import TemporaryDirectory

from qq_file_check import PROFILES, app, reject, wait_count
from studio import Studio, SYSTEMS, sync_playwright


def boot(pw, profiles, machine="许满"):
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(locale="zh-CN", color_scheme="dark", service_workers="block")
    page.set_default_timeout(25000)
    studio = Studio(page, SYSTEMS, shoot=True, qq_accounts=profiles,
                    machines={"xp": "小满", "w11": machine})
    return browser, studio, studio.frames["w11"], studio.frames["xp"]


def check(pw, directory):
    browser, studio, win, xp = boot(pw, PROFILES)
    src = "D:/七秒.wav"
    xp.evaluate("p=>desktop.files.link(p,'dad2008')", src)
    original = xp.evaluate("p=>desktop.files.read(p).toBase64()", src)
    app(xp, "open", id="man")
    saved = app(xp, "sendFile", path=src)
    pending = app(xp, "sendFile", path=src)
    wait_count(win, 2)
    dest = app(win, "accept", id=saved["id"])
    studio.disk_snapshot("收件", directory=directory, frame=win)
    browser.close()

    browser, studio, win, xp = boot(pw, PROFILES)
    assert not win.evaluate("p=>desktop.files.exists(p)", dest)
    studio.disk_snapshot("收件", directory=directory, frame=win, load=True)
    assert win.evaluate("p=>desktop.files.read(p).toBase64()", dest) == original
    assert not xp.evaluate("p=>desktop.files.exists(p)", dest)
    for frame in (win, xp):
        assert all(not d["messages"] for d in app(frame, "state")["dialogs"])
    reject(lambda: app(win, "accept", id=pending["id"]), "附件不可用")
    browser.close()

    # Give each account only a local contact at startup, then add each other.
    profiles = {os: {**p, "contacts": [{"id": "local", "name": "本机"}]}
                for os, p in PROFILES.items()}
    browser, studio, win, xp = boot(pw, profiles, "另一台")
    try:
        studio.disk_snapshot("收件", directory=directory, frame=win, load=True)
    except FileNotFoundError:
        pass
    else:
        raise AssertionError("另一台电脑读到了同名存档")
    for frame, peer in ((win, "xp"), (xp, "w11")):
        app(frame, "contact", id=profiles[peer]["id"], name=profiles[peer]["name"])
        app(frame, "open", id=profiles[peer]["id"])
    app(xp, "send", text="仅本机")
    assert any(d["messages"] for d in app(xp, "state")["dialogs"])
    studio.page.wait_for_timeout(500)
    assert all(not d["messages"] for d in app(win, "state")["dialogs"])
    browser.close()


if __name__ == "__main__":
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        check(pw, Path(tmp))
    print("PASS QQ restart, saved bytes, pending offer, machine isolation, startup routing")
