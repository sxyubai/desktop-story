from studio import FILM, Studio, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(locale="zh-CN", service_workers="block")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    xp = Studio(page, ["xp"]).current()
    page.set_default_timeout(4000)
    xp.get_by_text("扫雷", exact=True).first.dblclick()
    game = xp.frame_locator('iframe[title="minesweeper"]')
    cells = game.locator("td.cell")
    cells.first.wait_for()
    assert cells.count() == 64
    cells.first.click(button="right")
    assert game.locator("td.flagged").count() == 1
    cells.last.click()
    assert game.locator("td.revealed").count() > 0
    out = FILM / "out/studio/windows"
    out.mkdir(exist_ok=True, parents=True)
    xp.locator('.window:has(iframe[title="minesweeper"])').screenshot(path=out/"minesweeper.png")
    game.locator(".reset-button").click()
    assert game.locator("td.flagged,td.revealed").count() == 0
    for option, count in [("Intermediate",256),("Expert",480),("Beginner",64)]:
        xp.get_by_text("Game",exact=True).first.click()
        xp.get_by_text(option,exact=True).first.click()
        assert cells.count() == count
    assert not errors, errors
    print("OK")
    browser.close()
