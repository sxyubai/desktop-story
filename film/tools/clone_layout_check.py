"""Regression check for the Win11React_CN workspace scrolling out of frame."""
from playwright.sync_api import sync_playwright
import clone_preview


def check(page):
    page.locator(".msfiles").wait_for()
    page.wait_for_timeout(350)
    metrics = page.evaluate("""() => {
      const desk = document.querySelector('.desktop')
      desk.scrollTo(1000,1000)
      const bounds = selector => document.querySelector(selector).getBoundingClientRect()
      const win = bounds('.msfiles')
      return [desk.scrollLeft,desk.scrollTop,win.x,win.y,
              bounds('.msfiles .toolbar').top,win.bottom-bounds('.taskbar').top,
              win.width-desk.clientWidth]
    }""")
    assert max(map(abs, metrics)) < 1, (page.viewport_size, metrics)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        ctx = browser.new_context(viewport=dict(width=1699, height=828),
                                  device_scale_factor=1.5, color_scheme="dark",
                                  locale="zh-CN", service_workers="block")
        url = clone_preview.mount(ctx)
        page = ctx.new_page()
        page.set_default_timeout(20000)
        page.goto(url, wait_until="domcontentloaded")
        clone_preview.ready(page)
        files = page.locator('[data-control="task.files"]')
        files.click()
        check(page)
        files.click()
        page.locator(".msfiles").wait_for(state="hidden")
        files.click()
        check(page)
        for width,height in [(1707,960),(1280,720),(900,540),(1699,828)]:
            page.set_viewport_size(dict(width=width, height=height))
            check(page)
            if width == 900:
                assert page.locator(".msfiles .contentwrap").evaluate(
                    "e=>{e.scrollTop=100;return e.scrollTop>0}")
        print("Explorer launch, restore, resize, desktop clipping and pane scroll passed")
        browser.close()
