"""Compare the two XP QQ clients on isolated machines, with no saved cast."""
import argparse
import json

from manual_record import interactive
from qq_era_check import OUT, sample
from qq_file_check import app, story
from studio import FILM, Studio, install_cursor, sync_playwright


def computers():
    scene = FILM / "stories/studio/studio-xp-qq-eras.json"
    steps = json.loads(scene.read_text(encoding="utf-8-sig"))
    appearance = next(step["computers"]["xp"] for step in steps if "computers" in step)
    models = {}
    for year in (2006, 2008):
        name = "qq" + str(year)
        profile = dict(sample(), id=name, number="20060718")
        # Only share the clean desktop layout. Do not inherit any role, device,
        # network or storage settings if the example film changes in future.
        models[name] = dict(os="xp", user=profile["name"], label=f"XP · QQ {year}",
                            wallpaper="bliss", hidden=[*appearance["hidden"], "desktop.remote"],
                            icons=appearance["icons"],
                            clock=f"{year}-07-18T20:37:09", qq=profile, qqVersion="auto")
    return models


def check_pair(page, studio):
    OUT.mkdir(exist_ok=True, parents=True)
    for index, year in enumerate(("2006", "2008", "2006")):
        name = "qq" + year
        page.wait_for_function("name=>studio.active===name", arg=name, timeout=6000)
        frame = studio.frames[name]
        panel = story(frame)
        panel.locator(".qq-panel:visible").wait_for(timeout=4000)
        panel.locator(".qq-im:visible").wait_for(timeout=4000)
        assert app(frame, "version")["actual"] == year
        assert not panel.locator(".qq-im-side:visible").count()
        assert panel.locator(".qq-panel [data-conversation]").count() == 39
        icons = frame.evaluate("desktop.icons.entries().map(row=>row.name)")
        assert len(icons) == 8 and "微信" not in icons and "QQ" in icons, icons
        if index == 2:
            assert panel.locator("#chat-draft").inner_text() == "这条草稿留在 2006 年。"
            return
        assert not panel.locator("#chat-draft").inner_text()
        page.wait_for_timeout(550)
        page.screenshot(path=OUT / f"preview-{year}.png")
        # Resizing a manual viewer should not enlarge the original bitmaps,
        # move the send button behind the taskbar or change the active chat.
        for width, height in [(1920, 1080), (1024, 576), (1280, 720)]:
            page.set_viewport_size(dict(width=width, height=height))
            panel.wait_for_function("w=>innerWidth===w", arg=width, timeout=4500)
            panel.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
            box = panel.locator('.qq-im:visible').bounding_box()
            friend = panel.locator('.qq-panel:visible').bounding_box()
            assert 0 < box["width"] <= 626 and box["y"] >= 0, (year, width, box)
            assert box["x"] + box["width"] <= friend["x"], (year, width, box, friend)
            for rect in (box, friend):
                assert rect["y"] + rect["height"] <= height - 30, (year, width, rect)
            assert app(frame, "state")["selected"] == "3453674"
        if year == "2006":
            app(frame, "draft", text="这条草稿留在 2006 年。")
        page.keyboard.press("F9")


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--check", action="store_true", help="无窗口检查 F9 和桌面隔离")
    options = args.parse_args()
    if not (FILM / "site/assets/xp/local/qq2006/windows.html").is_file():
        raise SystemExit("请先按 film/engine/XP_MATERIALS.md 导入本机学习素材。")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=options.check)
        size = dict(viewport=dict(width=1280, height=720)) if options.check else dict(no_viewport=True)
        page = browser.new_page(**size, locale="zh-CN", color_scheme="dark", service_workers="block")
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack))
        machines = computers()
        studio = page.replay_studio = Studio(page, list(machines), computers=machines)
        install_cursor(page, False)
        for name in reversed(machines):
            frame = studio.select(name)
            app(frame, "panel")
            app(frame, "open", id="3453674")
        if options.check:
            check_pair(page, studio)
            assert not errors, errors
            print("PASS F9, separate drafts, XP icons, both editions without QQ Show")
        else:
            print("F9 对照 QQ 2006 / 2008，F10 录制，F11 全屏。两台电脑各自独立，关闭后清空。", flush=True)
            interactive(page)
        browser.close()


if __name__ == "__main__":
    main()
