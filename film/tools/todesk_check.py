"""Offline ToDesk shell check for the generic desktop preview.

The test uses fictional device data and only exercises local UI state.
Pass the served desktop preview URL as the first argument.
"""
import sys
from playwright.sync_api import sync_playwright


def test(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, locale="zh-CN")
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_timeout(900)
        page.locator('[data-control="menu.toggle"]').first.click()
        page.locator('[data-control="menu.todesk"]').click()
        page.wait_for_timeout(180)
        win = page.locator(".todesk-window")
        assert win.is_visible()
        page.locator('[data-control="todesk.legacy.input"]').fill("638214905")
        page.locator('[data-control="todesk.legacy.connect"]').click()
        assert page.locator('.td-legacy').is_visible()
        page.locator('[data-control="todesk.min"]').click()
        page.wait_for_timeout(220)
        assert not win.is_visible()
        page.locator('[data-control="menu.toggle"]').first.click()
        page.locator('[data-control="menu.todesk"]').click()
        page.wait_for_timeout(180)
        assert win.is_visible()
        page.screenshot(path="film/out/studio/todesk-zero.png")
        browser.close()


if __name__ == "__main__":
    test(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/site/%E6%A1%8C%E9%9D%A2%E9%A2%84%E8%A7%88.html")
    print("PASS ToDesk local control flow")
