"""End-to-end rehearsal in Edge. Use a disposable role and locally recorded fictional lines."""

import argparse
import time
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

from cast_manager import DEFAULT_CAST, CastLibrary, sync_playwright
from cast_manager_check import OUT, Driver
from manual_record import FPS
from retake import Shelf
from studio_verify import audit


def tick_until(manager, done, seconds=10):
    until = time.monotonic() + seconds
    while not done():
        manager.tick(9)
        assert not manager.errors, manager.errors
        assert time.monotonic() < until, "timeout waiting for retake"


def ready(page, field="videoWidth", lo=0):
    video = page.locator("video")
    until = time.monotonic() + 6
    while video.evaluate("(v,key)=>v[key]", field) <= lo:
        assert time.monotonic() < until, video.evaluate("v=>v.error?.message")
        page.wait_for_timeout(25)


def control(frame, key):
    return frame.locator(f'[data-control="{key}"]:visible').first


def chat(frame):
    return frame.evaluate("""()=>{
      const s=desktop.apps.send('wechat','state'),c=s.dialogs.find(c=>c.id===s.selected)
      return [c.draft,c.messages.map(m=>m.text)]
    }""")


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def compare(original, new, frames):
    import cv2

    a, b = [cv2.VideoCapture(str(path)) for path in (original, new)]
    try:
        for index in frames:
            for reader in [a, b]:
                reader.set(cv2.CAP_PROP_POS_FRAMES, index)
            before, after = a.read()[1], b.read()[1]
            assert cv2.absdiff(before, after).mean() < 2.5, index
    finally:
        a.release()
        b.release()


def setup(browser, folder):
    lib = CastLibrary(folder, DEFAULT_CAST)
    lib.choose(["man"])
    d = Driver(browser, lib)
    d.send("launch")
    live = d.m.live
    f, p = live.studio.frames["man"], live.page
    f.evaluate("desktop.apps.send('wechat','launch')")
    p.wait_for_timeout(490)
    control(f, "wechat.input").click()
    assert chat(f) == ["", []]
    d.keyboard("F10")
    recording = live.take
    assert not recording.track_error, recording.track_error
    p.wait_for_timeout(600)
    p.mouse.move(108, 160)
    p.wait_for_timeout(180)
    control(f, "wechat.input").click()
    p.wait_for_timeout(260)
    for char in "明天回家。":
        p.keyboard.insert_text(char)
        p.wait_for_timeout(165)
    p.wait_for_timeout(310)
    p.keyboard.press("Enter")
    p.wait_for_timeout(1250)
    assert chat(f) == ["", ["明天回家。"]]
    d.keyboard("F10")
    d.keyboard("F7")
    assert d.m.clip["id"] == recording.path.parent.name
    d.send("tabRetake")
    return d, recording.path


def configure(d, **values):
    d.click("retakeSettings")
    for name, value in values.items():
        item = d.p.locator(f'#form [name="{name}"]')
        if isinstance(value, bool):
            item.set_checked(value)
        else:
            item.select_option(str(value))
    d.send("confirm")
    saved = Shelf(d.m.lib.root).options
    for name, value in values.items():
        assert saved[name] == value, (saved, values)


def marks(d, first, end):
    d.click("selectAll")
    for name, val in (("first", first), ("end", end)):
        n = d.p.locator(f'.edit-stage [name="{name}"]')
        n.fill(f"{val / FPS:.3f}")
        n.press("Enter")
    assert int(d.p.locator("[name=inMark]").input_value()) == first
    assert int(d.p.locator("[name=outMark]").input_value()) == end


def begin(d):
    d.send("retake")
    tick_until(d.m, lambda: bool(d.m.retake and d.m.retake.take), 10)
    job = d.m.retake
    return job, job.page, job.studio.frames["man"]


def advance(d, seconds):
    job = d.m.retake
    tick_until(d.m, lambda: time.monotonic() - job.take.start_time >= seconds)


def finish(d, via_key=False):
    if via_key:
        d.m.retake.page.keyboard.press("F10")
    tick_until(d.m, lambda: not d.m.retake, 30)
    assert not d.m.errors, d.m.errors
    new = Path(d.m.clip["path"])
    assert new.exists() and new.parent.name.startswith("retake-")
    ready(d.p)
    return new


def review(browser, folder, extended):
    d, original = setup(browser, folder)
    m, p = d.m, d.p
    source = m.shelf.read(m.clip["id"])
    refs = {path: digest(path) for path in original.parent.iterdir() if path.is_file()}
    first = 10
    end = source["frames"] - 8
    assert [e["text"] for e in source["events"] if e["kind"] == "text"][-1] == "明天回家。"
    assert [e["kind"] for e in source["events"]].count("send") == 1
    ready(p)
    d.click("nextFrame")
    d.click("mark-first")
    assert p.locator("[name=inMark]").input_value() == "1"
    d.click("nextFrame")
    d.click("mark-end")
    assert p.locator("[name=outMark]").input_value() == "3"
    marks(d, first, end)
    d.click("playRange")
    ready(p, "currentTime", 0.55)
    d.click("playRange")
    d.shot("editor-retake")
    d.click("retakeSettings")
    d.shot("editor-settings")
    d.click("cancel")
    configure(d, countdown=0, duration="fixed", typing="rhythm", enter=True, move=True, click=True)
    job, stage, f = begin(d)
    assert chat(f) == ["", []], chat(f)
    control(f, "wechat.input").click()
    stage.keyboard.press("a")
    assert chat(f) == ["明", []]
    stage.keyboard.down("a")
    stage.keyboard.down("a")
    stage.keyboard.up("a")
    stage.keyboard.press("Backspace")
    stage.keyboard.press("x")
    stage.keyboard.press("a")
    assert chat(f) == ["明天回家。", []], chat(f)
    control(f, "wechat.send").click()
    assert chat(f) == ["明天回家。", []], chat(f)
    control(f, "wechat.input").click()
    at = next(e["t"] for e in source["events"] if e["kind"] == "send")
    advance(d, (at - job.begin) / 1000 + 0.16)
    assert chat(f) == ["明天回家。", []]
    stage.keyboard.press("Enter")
    assert chat(f) == ["", ["明天回家。"]], chat(f)
    stage.mouse.move(512, 504)
    new = finish(d)
    assert m.live and chat(m.live.studio.frames["man"]) == ["", ["明天回家。"]]
    version = m.shelf.read(new.parent.name)
    assert version["frames"] == source["frames"]
    assert version["parent"] == original.parent.name
    events = version["events"]
    assert any(e["kind"] == "move" and abs(e["x"] - 512) < 2 for e in events)
    assert any(e["kind"] == "send" and e["t"] > at + 80 for e in events)
    assert not any("a" in e.get("text", "") for e in events)
    audit(new, expected=source["frames"] / FPS)
    compare(original, new, [0, first - 1, end, end + 3])
    assert all(digest(path) == old for path, old in refs.items())
    d.shot("editor-result")
    print(
        "PASS manual F10, seek, independent clicks, repeated keys, Enter timing, splice, versions and preserved scene",
        flush=True,
    )
    if extended:
        second_pass(d, new, source, at)
        extras(d, original, source)
    d.click("finish")
    # The other computer is intentionally absent. Preserve its pending message
    # through the same confirmation as the normal authoring workflow.
    if d.p.locator('dialog[open] [data-action="confirm"]').count():
        assert "未送达" in d.p.locator("dialog[open]").inner_text()
        d.click("confirm")
    d.pump()
    assert all(digest(path) == old for path, old in refs.items())
    m.close()


def second_pass(d, recent, source, at):
    m = d.m
    original_hash = digest(recent)
    configure(d, countdown=3, typing="rhythm", enter=True)
    # The first pass finished typing early and sent late. At the old send time
    # its draft must still be visible, including during the countdown.
    start = int(at * FPS / 1000)
    marks(d, start, source["frames"] - 8)
    d.send("retake")
    job = m.retake
    assert job.take is None
    p, f = job.page, job.studio.frames["man"]
    assert p.locator("#countdown").is_visible()
    p.keyboard.press("a")
    p.keyboard.press("Enter")
    assert chat(f) == ["明天回家。", []], chat(f)
    tick_until(m, lambda: bool(job.take))
    assert p.locator("#countdown").count() == 0
    p.keyboard.press("Enter")
    assert chat(f) == ["", ["明天回家。"]]
    version = finish(d)
    assert m.shelf.read(version.parent.name)["parent"] == recent.parent.name
    assert digest(recent) == original_hash
    assert m.clip["frames"] == source["frames"]
    compare(recent, version, [0, start - 1, source["frames"] - 3])
    print(
        "PASS retaking a new version, original draft at the chosen frame, countdown isolated", flush=True
    )


def extras(d, original, source):
    m = d.m
    d.send("clip-" + original.parent.name)
    configure(d, move=False, click=False, typing="auto", enter=False, countdown=0, duration="manual")
    job, stage, f = begin(d)
    stage.keyboard.press("a")
    advance(d, job.span / 1000 + 0.25)
    assert chat(f) == ["", ["明天回家。"]], chat(f)
    new = finish(d, True)
    assert m.clip["frames"] > source["frames"]
    audit(new, expected=m.clip["frames"] / FPS)
    print("PASS automatic typing, automatic Enter and variable-length insert", flush=True)
    d.send("clip-" + original.parent.name)
    configure(d, move=True, click=False, typing="free", enter=True, duration="manual")
    job, stage, f = begin(d)
    box = control(f, "wechat.input").bounding_box()
    stage.mouse.move(box["x"] + 56, box["y"] + 35)
    advance(d, 1.3)
    stage.keyboard.insert_text("自选台词")
    stage.keyboard.press("Enter")
    assert chat(f) == ["", ["自选台词"]], chat(f)
    short = finish(d, True)
    assert m.clip["frames"] < source["frames"]
    audit(short, expected=m.clip["frames"] / FPS)
    print("PASS free text, automatic click on manual pointer, shorter cut", flush=True)
    d.send("clip-" + original.parent.name)
    configure(d, move=False, click=True, typing="auto", enter=True)
    job, stage, f = begin(d)
    advance(d, 1.2)
    stage.mouse.click(20, 24)
    advance(d, 2.7)
    assert chat(f) == ["明天回家。", []], chat(f)
    stage.keyboard.press("Enter")
    assert chat(f) == ["", ["明天回家。"]]
    earlier = len(m.shelf.list())
    stage.keyboard.press("F7")
    tick_until(m, lambda: not m.retake)
    assert len(m.shelf.list()) == earlier
    assert not list(m.shelf.directory.glob(".retake-*"))
    print("PASS manual clicks on recorded path, independent Enter and F7 cancellation", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--quick", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        try:
            review(browser, Path(temp), not args.quick)
        finally:
            browser.close()
