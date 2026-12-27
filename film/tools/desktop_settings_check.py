"""Check desktop settings, visible tray state and per-machine preferences without recording."""
from studio import FILM, SYSTEMS, Studio, sync_playwright

OUT = FILM / "out/studio/desktop-settings"


def inspect(page, frame, theme):
    def item(key):
        return frame.locator(f'[data-control="{key}"]').first

    def menu(key):
        page.mouse.click(815, 380, button="right")
        return item("desktop.menu." + key)

    def quiet():
        return frame.evaluate("desktop.role.state().quiet")

    modern = frame.name == "w11"
    if modern:
        frame.evaluate("v=>desktop.theme.set(v)", theme)
        frame.wait_for_function("v=>document.body.dataset.theme===v", arg=theme)
        assert frame.evaluate("desktop.role.state().theme") == theme
    else:
        assert not frame.evaluate("!!desktop.theme")
    assert not quiet()
    menu("notifications").click()
    assert item("notifications.quiet").get_attribute("aria-pressed") == "false"
    item("notifications.close").click()
    toggle = menu("quiet")
    assert toggle.get_attribute("aria-checked") == "false"
    toggle.click()
    assert quiet()
    bell = item("task.notifications")
    assert bell.is_visible() and bell.get_attribute("data-quiet") == "true"
    assert "免打扰" in bell.get_attribute("title")
    frame.evaluate("""desktop.notifications.push({id:'settings',app:'web',title:'示例',message:'静默提醒'})""")
    assert frame.evaluate("desktop.notifications.currentToast()") is None
    assert "1 条未读" in bell.get_attribute("aria-label")
    if modern:
        assert not item("task.browser").evaluate("el=>el.classList.contains('sys-unread')")
    bell.click()
    assert bell.get_attribute("aria-expanded") == "true"
    assert item("notifications.quiet").get_attribute("aria-pressed") == "true"
    assert "静默提醒" in item("notifications.item.settings").inner_text()
    page.screenshot(path=OUT / f"{frame.name}-{theme}.png")
    item("notifications.clear").click()
    item("notifications.close").click()
    assert bell.is_visible() and bell.get_attribute("aria-expanded") == "false"
    toggle = menu("quiet")
    assert toggle.get_attribute("aria-checked") == "true"
    toggle.click()
    assert not quiet()
    frame.evaluate("""desktop.notifications.push({id:'settings',app:'web',message:'恢复提醒'})""")
    assert frame.evaluate("desktop.notifications.currentToast()?.id") == "settings"
    if modern:
        assert item("task.browser").evaluate("el=>el.classList.contains('sys-unread')")
    bell.click()
    item("notifications.clear").click()
    item("notifications.close").click()
    assert not bell.is_visible()
    if modern:
        assert not item("task.browser").evaluate("el=>el.classList.contains('sys-unread')")
    print(frame.name, theme, "desktop menu, quiet, tray, center and unread state PASS", flush=True)


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(locale="zh-CN", color_scheme="dark", service_workers="block")
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
        try:
            studio = Studio(page, SYSTEMS)
            page.set_default_timeout(6000)
            w = studio.select("w11")
            for theme in ("light", "dark"):
                inspect(page, w, theme)
            w.evaluate("desktop.apps.send('notifications','quiet',{value:true})")
            inspect(page, studio.select("xp"), "classic")
            assert studio.select("w11").evaluate("desktop.role.state().quiet")
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print(errors, flush=True)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
