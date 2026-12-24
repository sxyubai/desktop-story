"""Run from the native EXE with --check. Uses only the temporary workspace."""

import base64
import json
import os
import shutil
import time

from studio_paths import FILM

OUT = FILM / "out/studio/workbench-check"


def verify_motion(folder):
    """Check the encoded arrow in a horizontal sweep, independently of camera motion."""
    import cv2
    import numpy as np
    from capture_master import Pointer

    fps = json.loads((folder/"capture.json").read_text(encoding="utf8"))["fps"]
    track = Pointer(json.loads((folder/"cursor.json").read_text(encoding="utf8")), 1)
    moves = [p for p in track.samples if p[2]==489 and 245<=p[1]<=990]
    assert len(moves)>=24, len(moves)
    first = int(np.ceil(moves[1][0]*fps/1000))
    end = int(moves[-1][0]*fps/1000)
    actual, expected = [], []
    cap = cv2.VideoCapture(str(folder/"sample.mp4"))
    try:
        assert cap.get(cv2.CAP_PROP_FPS)==fps
        for i in range(end+1):
            ok, img = cap.read()
            assert ok, i
            band = img[486:518,220:1040]
            if i==0:
                before = band.copy()
            if i<first:
                continue
            # The studio is still during this sweep. Locate the leading
            # edge of the pointer from the change against the empty desk.
            _, columns = np.where(cv2.absdiff(band,before).max(axis=2)>115)
            assert len(columns)>15, i
            actual.append(np.percentile(columns,10)+220)
            expected.append(track.at(i*1000/fps)[0])
    finally:
        cap.release()
    assert np.percentile(abs(np.array(actual)-expected),95)<4
    # Allow genuine pauses if the native message loop was busy.
    assert np.count_nonzero(np.diff(actual)>0) >= .95*np.count_nonzero(np.diff(expected)>0)
    assert len(set(actual)) > len(moves)
    print(f"PASS {fps} fps, {len(set(actual))} cursor positions in {len(actual)} frames",flush=True)


def check(panel):
    if os.environ.get("XINGMANG_TEST") == "power":
        from workbench_power_check import check_power

        return check_power(panel)
    OUT.mkdir(parents=True, exist_ok=True)
    p = panel.page

    def capture(name):
        p.wait_for_timeout(300)
        p.evaluate(
            """id=>new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('截图超时')),6000)
          function done(e){
            if(e.data==='captured:'+id){
              clearTimeout(timer);chrome.webview.removeEventListener('message',done);resolve()
            }
          }
          chrome.webview.addEventListener('message',done)
          chrome.webview.postMessage({op:'capture',id})
        })""",
            name,
        )

    print(
        "Panel",
        p.evaluate("[location.href,innerWidth,innerHeight,devicePixelRatio]"),
        flush=True,
    )

    def click(key, *, send=True):
        p.locator('[data-action="' + key + '"]').first.click(timeout=3500)
        if send:
            for _ in range(100):
                if panel.pending:
                    break
                p.wait_for_timeout(25)
            assert panel.pending, (key, panel.errors)
            while panel.pending:
                panel.tick()
            assert not panel.errors, panel.errors
        p.wait_for_timeout(240)

    if os.environ.get("XINGMANG_TEST") == "transit":
        return check_transit(panel, click, capture)
    if os.environ.get("XINGMANG_TEST") == "xp":
        return check_xp(panel, click, capture)
    if os.environ.get("XINGMANG_TEST") == "effort":
        from gpt_effort_check import check_effort

        panel.lib.choose(["man"])
        panel.publish(tab="workbench", device="man")
        p.wait_for_timeout(360)
        click("wb-start")
        check_effort(panel.live.studio.current())
        capture("gpt-effort")
        return

    p.wait_for_timeout(360)
    capture("start")
    click("wb-start")
    s = panel.live.page
    print(
        "Stage",
        s.evaluate("[location.href,innerWidth,innerHeight,devicePixelRatio]"),
        flush=True,
    )
    p.wait_for_timeout(500)
    capture("compact")
    click("wb-expand", send=False)
    print("expanded", s.evaluate("[innerWidth,innerHeight,devicePixelRatio]"))
    click("wb-expand", send=False)
    p.evaluate("chrome.webview.postMessage({op:'size',id:'',w:1920,h:1020})")
    capture("panel")
    assert panel.live.studio.current().evaluate("[innerWidth,innerHeight]") == [
        1280,
        720,
    ]
    click("wb-device-man_work")
    assert panel.status()["theme"] == "light"
    click("wb-device-chen")
    capture("xp")
    click("wb-device-man")
    capture("desktop")
    click("wb-remote", send=False)
    p.locator("select[name=target]").select_option("chen")
    click("confirm")
    assert panel.status()["remote"]
    capture("remote")
    click("wb-remote")
    click("wb-network")
    assert not panel.status()["online"]
    click("wb-network")
    click("wb-lock")
    assert panel.status()["phase"] == "locked"
    click("wb-lock")
    click("wb-keyboard")
    assert panel.status()["keyboard"]
    click("wb-keyboard")
    print(
        "Aperture",
        p.evaluate(
            "document.getElementById('aperture').getBoundingClientRect().toJSON()"
        ),
    )
    click("wb-theme")
    click("wb-quiet")
    click("wb-app-files")
    print("controls", panel.status())
    rate=p.locator("#wbFps")
    assert rate.input_value()=="60"
    target = 90 if os.environ.get("XINGMANG_TEST")=="fps90" else 120
    for value in (("120","90") if target==90 else ("90","120")):
        rate.select_option(value)
        until=time.monotonic()+5
        while panel.rate!=int(value) and time.monotonic()<until:
            panel.tick(20)
        assert panel.rate==int(value), panel.errors
    click("wb-record")
    assert rate.is_disabled()
    assert s.evaluate("typeof studioStopCursor==='function' && studioCursor.style.opacity==='0'")
    s.mouse.move(247,489)
    p.wait_for_timeout(220)
    for n in range(38):
        s.mouse.move(247+20*n,489)
        p.wait_for_timeout(21)
    p.wait_for_timeout(220)
    click("wb-app-note")
    p.wait_for_timeout(900)
    click("wb-record")
    assert len(panel.shelf.list()) == 1, panel.live.track_error
    assert panel.shelf.list()[0]["fps"]==target
    sample = panel.shelf.path(panel.clip["id"])
    study=OUT/f"fps{target}"
    study.mkdir(exist_ok=True)
    for name in ("take.mp4","cursor.json","capture.json"):
        shutil.copyfile(sample / name, study / ("sample.mp4" if name=="take.mp4" else name))
    shutil.copyfile(sample / "take.mp4", OUT / "sample.mp4")
    captured = json.loads((sample/"capture.json").read_text(encoding="utf8"))
    assert captured["fps"]==target and captured["pointerSamples"]>=25 and not captured["queuedDrops"],captured
    verify_motion(study)
    assert s.evaluate("!window.studioStopCursor && studioCursor.hidden && !studioCursor.style.opacity")
    click("wb-director")
    capture("director")
    p.wait_for_function(
        "document.querySelector('video')?.videoWidth===1280 && document.querySelector('video')?.videoHeight===720",
        timeout=6000,
    )
    click("retake")
    assert panel.retake
    capture("retake")
    until = time.monotonic() + 30
    while panel.retake and time.monotonic() < until:
        panel.tick(10)
    assert not panel.errors, panel.errors
    assert len(panel.shelf.list()) == 2
    assert all(item["fps"]==target for item in panel.shelf.list())
    print("PASS director", flush=True)
    click("tabDesk", send=False)
    click("wb-finish")
    assert not panel.live
    click("tabCast", send=False)
    click("tabDesk", send=False)
    assert p.locator('[data-action="wb-start"]').is_visible()
    panel.lib.choose(["man"])
    panel.publish(tab="workbench", device="man")
    click("wb-start")
    assert panel.status()["theme"] == "light" and panel.status()["quiet"]
    assert p.locator("#wbFps").input_value()==str(target)
    frame = panel.live.studio.current()
    frame.evaluate("desktop.files.write('D:/check.txt', 'before')")
    click("wb-base", send=False)
    p.locator('[name="label"]').fill("原始布置")
    click("confirm")
    base = panel.live.point
    assert base
    frame = panel.live.studio.current()
    assert (
        frame.evaluate("new TextDecoder().decode(desktop.files.read('D:/check.txt'))")
        == "before"
    )
    frame.evaluate("desktop.files.write('D:/check.txt', 'after')")

    # Use the form's actual close handler. Exiting a shoot saves a new point
    # and must leave both the original device and the starting point alone.
    p.evaluate("chrome.webview.postMessage({op:'checkExit',id:''})")
    until = time.monotonic() + 12
    while not panel.done and not panel.errors and time.monotonic() < until:
        panel.tick(35)
    assert not panel.errors, panel.errors
    assert panel.done and panel.live is None
    latest = panel.lib.points[-1]
    assert latest["reason"] == "exit" and latest["parent"] == base

    def content(snapshot):
        entries = snapshot["disk"]["entries"]
        data = next(
            item["content"] for item in entries if item["path"] == "/D/check.txt"
        )
        return base64.b64decode(data)

    assert content(panel.lib._device("man")[2]) == b"before"
    for key, expected in ((base, b"before"), (latest["id"], b"after")):
        _, scene = panel.lib.load(key)
        assert content(scene["computers"]["man"]["snapshot"]) == expected
    print("PASS reopen, native close and independent saves", flush=True)
    print("PASS native", panel.errors, flush=True)


def check_xp(panel, click, capture):
    """Exercise the shipped controls on an isolated, single XP computer."""
    p=panel.page
    panel.lib.choose(["chen"])
    panel.publish(tab="workbench", device="chen")
    p.wait_for_timeout(500)
    click("wb-start")
    frame=panel.live.studio.current()
    assert frame.evaluate("desktop.snapshot().os")== "xp"
    assert panel.status().get("qqVersion") and panel.status().get("xpSound")
    story=next(f for f in frame.child_frames if f.name=="story")
    click("wb-qqVersion",send=False)
    p.locator("select[name=mode]").select_option("auto")
    p.locator("input[name=year]").fill("2006")
    assert not p.locator("select[name=show]").count()
    capture("xp-settings")
    click("confirm")
    assert frame.evaluate("new Date().getFullYear()")==2006
    click("wb-app-qq")
    story.locator('.qq-panel:visible').wait_for(timeout=3000)
    assert not story.locator('.qq-im:visible').count()
    capture("xp-buddies")
    click("wb-qqVersion",send=False)
    click("wb-qq")
    story.locator('.qq-im:visible').wait_for(timeout=3000)
    assert not story.locator('.qq-im-show:visible').count()
    click("wb-qqVersion",send=False)
    p.locator("input[name=year]").fill("2008")
    click("confirm")
    assert frame.evaluate("new Date().getFullYear()")==2008
    assert not story.locator('.qq-im-side:visible').count()
    capture("xp-chat")
    click("wb-xpSound",send=False)
    p.locator("input[name=input]").fill("35")
    capture("xp-sound")
    click("confirm")
    assert panel.status()["xpSound"]==dict(system=0,input=.35,fan=0)
    assert not frame.evaluate("desktop.xpSound.ready()")["error"]
    click("wb-record")
    frame.evaluate("desktop.director.fx('key')")
    p.wait_for_timeout(650)
    click("wb-record")
    assert len(panel.shelf.list())==1,panel.live.track_error
    path=panel.shelf.path(panel.clip["id"])
    assert (path/"effects.json").is_file() and (path/"music.json").is_file()
    click("wb-finish")
    click("wb-start")
    status=panel.status()
    assert status["qqVersion"]["actual"]=="2008" and status["qqVersion"]["show"]=="none"
    assert status["xpSound"]["input"]==.35
    click("wb-finish")
    assert not panel.errors,panel.errors
    print("PASS native XP: QQ panel, chat, year, portraits off, audio, recording, reopen",flush=True)


def check_transit(panel, click, capture):
    """Save with an absent recipient, reopen as them, then exit with a new transfer."""
    from studio_cast import read_json

    def pump_until(predicate):
        until = time.monotonic() + 10
        while time.monotonic() < until:
            if predicate():
                return
            panel.tick(42)
            assert not panel.errors, panel.errors
        raise AssertionError("待传输状态未更新")

    p = panel.page
    panel.lib.choose(["man"])
    panel.publish(tab="workbench", device="man")
    click("wb-start")
    a = panel.live.studio.current()
    a.evaluate("""()=>{
        desktop.files.write("D:/值班表.txt","周五")
        desktop.apps.send("wechat","open",{id:"yao"})
        desktop.apps.send("wechat","send",{text:"周五的值班表发给你了"})
        desktop.apps.send("wechat","sendFile",{path:"D:/值班表.txt"})
    }""")
    pump_until(lambda: p.locator('[data-action="wb-transfers"]').is_visible())
    click("wb-transfers")
    assert p.locator(".transfer-row").count() == 2
    listing = p.locator(".transfer-list").inner_text()
    assert (
        "接收方未入场" in listing
        and "值班表.txt" in listing
        and "周五的值班表" in listing
    )
    capture("transfers")
    click("confirm", send=False)
    click("wb-finish", send=False)
    click("cancel", send=False)
    assert panel.live and not panel.live.point
    click("wb-save", send=False)
    click("confirm")
    store = panel.live.transit_file
    assert len(read_json(store)["messages"]) == 2
    click("wb-finish", send=False)
    click("confirm")
    assert not panel.live
    panel.lib.choose(["yao", "chen"])
    panel.publish(tab="workbench", device="yao")
    click("wb-start")
    b = panel.live.studio.current()
    b.wait_for_function("""desktop.apps.send("wechat","state").dialogs
        .find(d=>d.id==="man").messages.at(-1)?.attachment?.name==="值班表.txt" """)
    b.evaluate("""()=>{
        desktop.apps.send("wechat","open",{id:"man"})
        desktop.apps.send("wechat","send",{text:"收到，谢谢"})
    }""")
    pump_until(lambda: p.locator('[data-action="wb-transfers"]').is_visible())
    click("wb-remote", send=False)
    p.locator("select[name=target]").select_option("chen")
    click("confirm")
    live = panel.live
    live.page.wait_for_function("!!studio.remote")
    live.page.evaluate("studio.shareRemote(true)")
    live.studio.network("yao", {"latency": 30000})
    b.evaluate("desktop.apps.send('clipboard','text',{text:'仅限本次连接'})")
    pump_until(lambda: panel.last_state.get("remotePending"))
    p.evaluate("chrome.webview.postMessage({op:'checkExit',id:''})")
    pump_until(lambda: p.locator("dialog[open] .transfer-row").is_visible())
    assert "断开共享" in p.locator('dialog[open] [data-action="confirm"]').inner_text()
    capture("transfers-exit")
    click("confirm")
    assert panel.done and not panel.live
    queued = read_json(store)["messages"]
    assert len(queued) == 1 and queued[0]["packet"]["text"] == "收到，谢谢"
    print(
        "PASS pending list, wait, save, reopen, cancel remote only on native exit",
        flush=True,
    )
