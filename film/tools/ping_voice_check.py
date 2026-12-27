"""《报平安》01 七秒。默认只走台，--shoot 用引擎录制一条独立试拍。"""
import argparse
import hashlib
import json
from datetime import datetime

from playwright.sync_api import Error, sync_playwright

from studio import FILM, Studio, install_cursor, run_actions
from capture_master import FILM_FPS, SUPPORTED_FPS, film_browser

OUT = FILM / "out/studio/ping-voice/screen"
SHOT = FILM / "stories/ping_01_voice.json"
SAMPLES = FILM.parent / "样片/报平安/试音"


def audition(page, check, take=None, fps=FILM_FPS):
    scene = json.loads(SHOT.read_text(encoding="utf-8-sig"))
    def steps(actions):
        return [s for s in actions if take or "camera" not in s]

    setup = steps(scene["setup"])
    computers = next(step["computers"] for step in setup if "computers" in step)
    assert list(computers) == ["w11"] and not computers["w11"].get("role")
    # Local episode props are ignored by Git. Restore just these two published
    # rehearsal assets on a fresh checkout and preserve subsequent local edits.
    for name in ("第01集_爸爸唱歌_2008.wav", "第01集_儿歌光盘封面.png"):
        local = FILM / "assets_media/报平安" / name
        if not local.exists():
            original = (SAMPLES / name).read_bytes()
            local.parent.mkdir(parents=True, exist_ok=True)
            with local.open("xb") as f:
                f.write(original)
    wav = next(s["importAsset"] for s in setup if s.get("importAsset", {}).get("source", "").endswith(".wav"))
    expected = (FILM / "assets_media" / wav["source"]).read_bytes()
    page.replay_studio = studio = Studio(page, ["w11"], computers=computers, shoot=True)
    if take:
        install_cursor(page, True)
    host = studio.frames["w11"]
    story = next(f for f in host.child_frames if f.name == "story")

    def shot(name):
        if check:
            OUT.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=OUT / (name + ".png"))

    def history():
        return host.evaluate("desktop.apps.send('gpt','state')")

    before_drag = next(i for i, s in enumerate(setup) if s.get("target") == "photo.min")
    run_actions(page, setup[:before_drag-1], studio=studio)
    src_box = host.locator('[data-control="files.item.爸爸唱歌_2008.wav"]:visible').first.bounding_box()
    photo = host.locator('.view-stage:visible img').first
    photo.wait_for(state="visible")
    image_box = photo.bounding_box()
    files = next(win["box"] for win in host.evaluate("desktop.snapshot().windows") if win["app"] == "files")
    assert min(files[:2]) >= 0 and files[0] + files[2] <= 1280 and files[1] + files[3] <= 672, files
    assert src_box and image_box and src_box["x"] + src_box["width"] < image_box["x"]
    assert image_box["width"] >= 340 and image_box["height"] >= 340
    if take:
        from manual_record import Take
        page.mouse.move(685, 469)
        page._studio_pointer = [685, 469]
        page.wait_for_timeout(380)
        recorder = Take(page, take / "take.mp4", film_scale=3, fps=fps)
        recorder.start()
        recorder.camera["output"] = [2560,1440]
        run_actions(page, [{"sound": .42}], studio=studio)
    page.wait_for_timeout(setup[before_drag-1]["wait"])
    shot("01-空白末曲")
    run_actions(page, setup[before_drag:], studio=studio)
    subject, analysis = history()
    assert subject["text"] == "这儿剪过吗？" and subject["files"] == ["爸爸唱歌_2008.wav"]
    assert analysis["path"].replace(chr(92), "/") == wav["destination"]
    assert analysis["result"] == dict(channels=1, sampleRate=48000, bits=16, frames=336000, seconds=7)
    host.wait_for_function("desktop.clips.state()?.position > 3.7", timeout=9500)
    shot("02-完整播放")
    host.wait_for_function("desktop.clips.state() === null", timeout=8000)
    page.wait_for_timeout(410)

    # Move the pointer to the actual third-second tick, then use the existing
    # play/pause button. Track the live player clock instead of a fixed delay.
    wave = story.locator('[data-control="gpt.wave.1"]')
    play = story.locator('[data-control="gpt.audio.1"]')
    box = wave.bounding_box()
    x, y = box["x"] + box["width"] * 3/7, box["y"] + box["height"] / 2
    if take:
        start_x, start_y = page._studio_pointer
        for i in range(1, 20):
            u = i / 19
            v = u*u*(3 - 2*u)
            page.mouse.move(start_x + (x-start_x)*v, start_y + (y-start_y)*v - 48*u*(1-u))
            page.wait_for_timeout(14)
        page._studio_pointer = [x, y]
    page.mouse.click(x, y)
    page.wait_for_timeout(285)
    if take:
        run_actions(page, [{"target": "gpt.audio.1"}], studio=studio)
    else:
        play.click()
    host.wait_for_function("desktop.clips.state()?.playing && desktop.clips.state().position > 3.05")
    cue = host.evaluate("desktop.clips.state().position")
    assert cue < 3.5, cue
    host.wait_for_function("desktop.clips.state()?.position >= 4.97", timeout=5000)
    # The pointer is still resting on the play button.
    page.mouse.down()
    page.mouse.up()
    host.wait_for_function("desktop.clips.state()?.playing === false", timeout=2000)
    paused = host.evaluate("desktop.clips.state().position")
    assert abs(paused - 5) < .12, paused
    page.wait_for_timeout(490)
    shot("03-局部回听")
    run_actions(page, steps(scene["afterReplay"]), studio=studio)
    final = history()
    draft = story.locator(".gpt-input").inner_text().strip()
    assert draft == "我当时以为他明天还会接着唱。", draft
    assert len(final) == 3 and final[-1]["role"] == "assistant"
    assert "分不清" in final[-1]["text"] and final[-1]["status"] != "streaming"
    assert not any(draft in item.get("text", "") for item in final)
    shot("04-未发草稿")
    if take:
        recorder.stop()
        from studio_verify import audit
        audit(recorder.path, require_audio=True, expected=recorder.duration)

    audio = page.music_track
    events = [e for e in audio.events if e.get("channel") == "clip"]
    starts = [e for e in events if e["event"] == "playing"]
    assert len(starts) == 2 and all(audio.sources[e["url"]] == expected for e in starts)
    assert starts[0]["pos"] < .15 and abs(starts[1]["pos"] - 3) < .13, starts
    assert any(e["event"] == "ended" and e["pos"] >= 6.98 for e in events)
    report = dict(source=wav["source"], sha256=hashlib.sha256(expected).hexdigest(),
                  path=analysis["path"], info=analysis["result"], draft=draft,
                  playback=[[e["event"], round(e["pos"], 4)] for e in events], paused=paused)
    if check:
        (OUT / "verify.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8")
    if take:
        effects = json.loads((take/"effects.json").read_text(encoding="utf8"))
        drag = [e for e in effects if e.get("pair") and e["kind"] in ("click","release")]
        assert [e["kind"] for e in drag] == ["click","release"],drag
        assert drag[0]["sample"] == drag[1]["sample"] and drag[1]["time"]-drag[0]["time"]>.94,drag
        report["drag"] = [e["time"] for e in drag]
        (take / "verify.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8")
    print("通过。光盘与录音同框，完整七秒与回听共用同一份 WAV，草稿未发送。", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="后台走一遍并保存关键帧")
    parser.add_argument("--shoot", action="store_true", help="录制第一集七秒试拍")
    parser.add_argument("--fps", type=int, choices=SUPPORTED_FPS, default=FILM_FPS)
    options = parser.parse_args()
    take = OUT.parent / datetime.now().strftime("take-%Y%m%d-%H%M%S-%f") if options.shoot else None
    if take:
        print(take, flush=True)
    with sync_playwright() as pw:
        scale = 3 if take else 2 if options.check else 1
        browser = film_browser(pw, scale=scale, headless=options.check or options.shoot)
        page = browser.new_page(viewport={"width":1280, "height":720}, color_scheme="dark",
                                device_scale_factor=scale, locale="zh-CN", service_workers="block")
        errors = []
        page.set_default_timeout(10000)
        page.on("pageerror", lambda e: errors.append(e.stack))
        try:
            audition(page, options.check, take, options.fps)
            assert not errors, errors
            if not options.check and not take:
                print("试音结束。可点击波形继续试听，关闭窗口退出。", flush=True)
                page.wait_for_event("close", timeout=0)
        except Error:
            if options.check or take or not page.is_closed():
                raise
        finally:
            if getattr(page, "active_take", None):
                page.active_take.stop(discard=True)
            browser.close()


if __name__ == "__main__":
    main()
