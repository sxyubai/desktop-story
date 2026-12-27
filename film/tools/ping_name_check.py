"""第一集末场走台。--shoot 只录虚拟主机画面，不动工作台角色。"""
import argparse
from datetime import datetime
import json
from time import monotonic

from playwright.sync_api import sync_playwright

from manual_record import Take
from capture_master import FILM_FPS, SUPPORTED_FPS, film_browser
from studio import FILM, Studio, install_cursor, run_actions
from studio_verify import audit

SOURCE = FILM / "stories/ping_01_name.json"


def verify_notice(video, name_at, fps):
    """Inspect every output frame while the QQ card covers the XP guest."""
    import subprocess
    import numpy as np
    from studio_paths import FFMPEG

    # Fixed final framing of ping_01_name.json, 2560x1440. The top band is
    # dark only when the toast is present. The photo must already be visible.
    start = name_at - 1.8
    raw = subprocess.check_output([
        str(FFMPEG), "-loglevel", "error", "-ss", str(start), "-i", str(video),
        "-an", "-t", "6.5", "-vf", "crop=256:358:1450:1000,scale=128:179:flags=area",
        "-pix_fmt", "bgr24", "-f", "rawvideo", "-"
    ])
    frames = np.frombuffer(raw,np.uint8).reshape((-1,179,128,3))
    top = frames[:,39:44,95:122].mean((1,2,3))
    detail = frames[:,66:115,29:79].std((1,2)).mean(1)
    covered = np.flatnonzero(top<37)
    assert 2.3*fps<len(covered)<3.3*fps, ("通知时长",len(covered),fps)
    assert covered[0]>0 and covered[-1]<len(frames)-1 and np.all(np.diff(covered)==1)
    blank = covered[detail[covered]<10]
    assert not len(blank), ("头像占位或退场黑块", (start+blank/fps).round(3).tolist())
    return {"first":round(start+int(covered[0])/fps,3), "last":round(start+int(covered[-1])/fps,3),
            "frames":len(covered), "blank":len(blank)}


def stage(page, shoot, fps=FILM_FPS):
    scene = json.loads(SOURCE.read_text(encoding="utf8"))
    computers = next(a["computers"] for a in scene["setup"] if "computers" in a)
    assert not any(c.get("role") for c in computers.values())
    page.replay_studio = studio = Studio(page, ["w11", "xp"], computers=computers, shoot=True)
    install_cursor(page, True)
    w, x = studio.frames["w11"], studio.frames["xp"]
    run_actions(page, scene["setup"], studio=studio)
    view = page.evaluate("studio.remote")
    assert view["guest"] == "xp" and view["host"] == "w11"
    folder = FILM / "out/studio/ping-name" / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    folder.mkdir(parents=True)
    print(folder, flush=True)
    report = dict(projection=view["scale"], speaker="爸爸", script=SOURCE.name)

    def messages():
        state = x.evaluate("desktop.apps.send('qq','state')")
        assert state["selected"] == "dad" and len(state["dialogs"]) == 1
        return state["dialogs"][0]["messages"]

    def run(name):
        run_actions(page, [a for a in scene[name] if shoot or "camera" not in a], studio=studio)

    original = len(messages())
    if shoot:
        recorder = Take(page, folder / "take.mp4", film_scale=3, fps=fps)
        recorder.start()
        recorder.camera["output"] = [2560,1440]
    start = monotonic()
    run("question")
    report["nameAt"] = round(monotonic()-start, 3)
    assert w.evaluate("desktop.snapshot().note") == "周遥"
    toast = w.locator(".sys-activity.qq-toast:visible")
    assert "几月份" in toast.inner_text(timeout=1100)
    assert toast.locator(".toast-title").inner_text() == "遥哥·修图"
    assert toast.locator(".toast-av img").evaluate("img=>img.complete && img.naturalWidth>0 && img.src.endsWith('/ping/yao.png')")
    report["notice"] = toast.inner_text()
    note = next(item["box"] for item in w.evaluate("desktop.snapshot().windows") if item["app"] == "note")
    assert note[0] > 675 and sum(note[::2]) < 1280, note
    assert note[1] + note[3] <= toast.bounding_box()["y"]
    page.screenshot(path=folder/"名字与问题.png")
    run("erase")
    report["endAt"] = round(monotonic()-start, 3)
    assert w.evaluate("desktop.snapshot().note") == ""
    assert not toast.count()
    delta = messages()[original:]
    report["sent"] = [m["text"] for m in delta if m.get("mine")]
    report["received"] = [m["text"] for m in delta if not m.get("mine")]
    assert report["sent"] == ["0417"]
    assert report["received"] == ["对。老许也知道。", "八月十二号，我儿子叫什么？"]
    assert page.evaluate("studio.remote?.host") == "w11"
    page.screenshot(path=folder/"删完.png")
    if shoot:
        recorder.stop()
        audit(recorder.path, expected=recorder.duration, require_audio=True)
        report["noticeVideo"] = verify_notice(recorder.path, report["nameAt"], fps)
    (folder/"verify.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf8")
    print("已核对。XP 只向爸爸的会话发了 0417，周遥只出现在本机草稿，已删完。", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--shoot", action="store_true")
    parser.add_argument("--fps", type=int, choices=SUPPORTED_FPS, default=FILM_FPS)
    args = parser.parse_args()
    with sync_playwright() as pw:
        scale = 3 if args.shoot else 2
        browser = film_browser(pw, scale)
        page = browser.new_page(viewport=dict(width=1280, height=720), device_scale_factor=scale,
                                locale="zh-CN", color_scheme="dark", service_workers="block")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(10000)
        try:
            stage(page, args.shoot, args.fps)
            assert not errors, errors
        finally:
            if getattr(page, "active_take", None):
                page.active_take.stop(discard=True)
            browser.close()


if __name__ == "__main__":
    main()
