"""Native --check with XINGMANG_TEST=power. Uses disposable computers only."""

import json
import shutil
import subprocess
import time

from studio_paths import FFMPEG, FILM

OUT = FILM / "out/studio/power-verified"


def check_video(path, times, duration, fps):
    # Decode every frame. Check *all* pixels of the powered-off hold, including
    # frame zero for a cold open and the last frame when the take ends off.
    result = subprocess.run(
        [
            str(FFMPEG),
            "-v",
            "error",
            "-xerror",
            "-i",
            str(path),
            "-vf",
            "signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-",
            "-f",
            "null",
            "-",
        ],
        check=True,
        capture_output=True,
        text=True,
    )
    peaks = [
        int(line.split("=")[1])
        for line in result.stdout.splitlines()
        if line.startswith("lavfi.signalstats.YMAX=")
    ]
    assert abs(len(peaks) - duration * fps) < 2, (path, len(peaks), duration)
    for i, (phase, start) in enumerate(times):
        end = times[i + 1][1] if i + 1 < len(times) else duration
        if phase == "off":
            first = round((start + 0.16) * fps) if i else 0
            last = int((end - 0.42) * fps) if i + 1 < len(times) else len(peaks)
            assert last - first >= 5 and max(peaks[first:last]) <= 18, (
                first,
                last,
                peaks,
            )
        elif end - start > 0.5:
            assert peaks[int((start + end) * fps / 2)] > 60, (phase, peaks)
    return len(peaks)


def check_power(panel):
    OUT.mkdir(parents=True, exist_ok=True)
    p = panel.page
    results = []
    clips = {}
    times = []

    def tick(ms):
        until = time.monotonic() + ms / 1000
        while time.monotonic() < until:
            panel.tick(22)
            assert not panel.errors, panel.errors

    def click(key):
        p.locator(f'[data-action="wb-{key}"]').first.click(timeout=4000)
        for _ in range(100):
            if panel.pending:
                break
            p.wait_for_timeout(25)
        assert panel.pending, key
        while panel.pending:
            panel.tick()
        assert not panel.errors, panel.errors
        tick(100)

    def phase(expected):
        until = time.monotonic() + 6
        while time.monotonic() < until:
            tick(20)
            if panel.status()["phase"] == expected:
                take = panel.live.take
                if take:
                    times.append(
                        (expected, round(time.monotonic() - take.start_time, 3))
                    )
                if expected in ("off", "shutdown", "boot", "restart"):
                    panel.live.page.wait_for_function(
                        "getComputedStyle(studioCursor).display==='none'", timeout=850
                    )
                return
        raise AssertionError((expected, panel.status()))

    def menu(label):
        panel.live.page.mouse.click(681, 310, button="right")
        tick(330)
        frame = panel.live.studio.current()
        frame.locator(".zf-menu button").filter(has_text=label).first.click(
            timeout=3500
        )

    def shutdown():
        menu("关机")
        phase("shutdown")
        phase("off")
        panel.live.page.mouse.move(1235, 685)
        tick(950)

    def login():
        phase("login")
        tick(730)
        click("lock")
        phase("desktop")
        tick(670)

    def boot():
        assert p.locator('[data-action="wb-lock"]').first.inner_text().strip() == "开机"
        click("lock")
        phase("boot")
        login()

    def begin():
        times.clear()
        click("record")
        assert panel.status()["recording"]
        phase(panel.status()["phase"])
        tick(750)

    def finish(name):
        clip = panel.live.take
        click("record")
        assert not panel.status()["recording"] and clip.path.is_file()
        path = OUT / (name + ".mp4")
        shutil.copyfile(clip.path, path)
        frames = check_video(path, times, clip.duration, clip.camera["fps"])
        data = {
            "file": path.name,
            "times": list(times),
            "duration": round(clip.duration, 3),
            "frames": frames,
            "hasTrack": clip.path.with_name("track.json").is_file(),
            "error": clip.track_error,
        }
        print(data, flush=True)
        assert data["hasTrack"] and not data["error"], data
        clips[name] = panel.clip["id"]
        results.append(data)
        (OUT / "events.json").write_text(
            json.dumps(results, ensure_ascii=False, indent=2), encoding="utf8"
        )

    panel.lib.choose(["man", "chen"])
    panel.publish(tab="workbench", device="man")
    p.evaluate("chrome.webview.postMessage({op:'size',id:'',w:1920,h:1020})")
    tick(310)
    click("start")
    for key, label in [("man", "win11"), ("chen", "xp")]:
        if panel.status()["device"] != key:
            click("device-" + key)
        begin()
        shutdown()
        boot()
        finish(label + "-cycle")
        begin()
        shutdown()
        finish(label + "-shutdown")
        begin()
        boot()
        finish(label + "-boot")
        begin()
        click("lock")
        phase("locked")
        tick(720)
        panel.live.page.keyboard.press("Enter")
        login()
        menu("重新启动")
        phase("restart")
        phase("boot")
        login()
        finish(label + "-restart")
    click("finish")
    panel.shelf.configure(
        {"countdown": 0, "click": False, "move": False, "typing": "auto"}
    )
    for name, start_phase in [
        ("win11-cycle", "off"),
        ("xp-boot", "boot"),
        ("win11-cycle", "desktop"),
    ]:
        key = clips[name]
        video = panel.shelf.path(key) / "take.mp4"
        original = video.read_bytes()
        tape = panel.shelf.read(key)
        at = (
            0
            if start_phase == "desktop"
            else next(
                e["t"]
                for e in tape["events"]
                if e["kind"] == "power" and e["state"]["phase"] == start_phase
            )
        )
        args = {
            "recording": key,
            "op": "retake",
            "first": round((at + 240) * tape["camera"]["fps"] / 1000),
            "end": tape["frames"],
        }
        panel.pending.append((None, args))
        panel.tick()
        assert not panel.errors, panel.errors
        assert panel.status()["phase"] == start_phase, panel.status()
        observed = []
        until = time.monotonic() + 20
        while panel.retake and time.monotonic() < until:
            current = panel.status()["phase"]
            if not observed or observed[-1] != current:
                observed.append(current)
            panel.tick(10)
        assert not panel.errors and not panel.retake, panel.errors
        sequence = ["desktop", "shutdown", "off", "boot", "login", "desktop"]
        assert observed == sequence[sequence.index(start_phase) :], observed
        assert video.read_bytes() == original and key != panel.clip["id"]
        patch = panel.shelf.path(panel.clip["id"]) / "take.mp4"
        stem = "win11-full" if start_phase == "desktop" else name
        shutil.copyfile(patch, OUT / (stem + "-retake.mp4"))
        print("PASS retake", name, observed, flush=True)
    print("PASS native power record", flush=True)
