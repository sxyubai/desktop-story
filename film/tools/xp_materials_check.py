"""Exercise XP on disposable Studio desktops. Never load the daily cast."""
import argparse
from studio import FILM, Studio, install_cursor, run_actions, sync_playwright
from studio_paths import XP_WALLPAPERS
from qq_file_check import app, story, click, PROFILES

OUT = FILM / "out/studio/xp-materials"


def check(pw, baseline=False):
    folder = OUT / ("before" if baseline else "after")
    folder.mkdir(exist_ok=True, parents=True)
    errors = []
    browser = pw.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page(viewport={"width":1280,"height":720}, locale="zh-CN",
                            color_scheme="dark", service_workers="block")
    page.set_default_timeout(8500)
    page.on("pageerror", lambda e: errors.append(e.stack))
    studio = Studio(page, ["xp","w11"], qq_accounts=PROFILES,
                    clocks={"xp":"2008-10-23T20:17:00"})
    xp = studio.frames["xp"]
    chat = story(xp)
    if not baseline:
        install_cursor(page,False)
        assert xp.evaluate("getComputedStyle(document.body).cursor.includes('data:image/png')")
        assert page.evaluate("studioCursor.hidden")
        page.evaluate("studio.recording(true,'')")
        page.mouse.move(900,530)
        page.wait_for_function("studioCursor.dataset.shape==='default' && studioCursor.style.left==='900px'")
        assert page.evaluate("studioCursor.style.transform")== "translate(-2px, -4px)"

    def snap(name):
        page.wait_for_timeout(350)
        page.screenshot(path=folder/(name+".png"))

    xp.evaluate("""()=>{for(const name of ['晚霞.jpg','车站录像.mp4','家书.txt','旧录音.wav','日记.zip','说明.pdf'])
        desktop.files.write(desktop.files.desktop+'/'+name,'')}""")
    snap("desktop")
    if not baseline:
        # Exercise the URL used by the scene, not just the JPEG on disk.
        assert "xp-autumn" in XP_WALLPAPERS
        for name in XP_WALLPAPERS:
            assert xp.evaluate("""async key=>{
                const state=desktop.apps.send("role","configure",{wallpaper:key})
                const bg=getComputedStyle(document.querySelector(".zf-desk")).backgroundImage
                const image=new Image()
                image.src=bg.slice(5,-2)
                await image.decode()
                return bg.endsWith("/"+key+'.jpg")')&&state.wallpaper===key&&image.naturalWidth>0
            }""",name),name
        xp.evaluate("""()=>{
            const set=wallpaper=>desktop.apps.send("role","configure",{wallpaper})
            set("xp-autumn")
            const snapshot=desktop.session.save()
            set("system")
            desktop.session.load(snapshot)
        }""")
        assert xp.evaluate("desktop.apps.send('role','state').wallpaper")=="xp-autumn"
        snap("autumn")
        xp.evaluate("desktop.apps.send('role','configure',{wallpaper:'system'})")
        run_actions(page,[{"target":"task.qq"},{"check":{"front":"qq","control":"qq.input"}}],studio=studio)
        click(xp,"qq.close")
        page.wait_for_timeout(760)
    app(xp,"open",id="man")
    if not baseline:
        page.wait_for_function("studioCursor.dataset.shape==='progress'")
        first=page.evaluate("studioCursor.dataset.frame")
        page.wait_for_function("f=>studioCursor.dataset.frame!==f",arg=first)
        page.wait_for_function("studioCursor.dataset.shape==='default'")
        chat.locator('#chat-draft').hover()
        page.wait_for_function("studioCursor.dataset.shape==='text'")
        chat.locator('.qq-im .qq-title-icon').hover()
        page.wait_for_function("studioCursor.dataset.shape==='pointer'")
        page.mouse.move(1075,400)
        xp.evaluate("desktop.apps.send('machine','fail',{kind:'hang',app:'qq'})")
        page.wait_for_function("studioCursor.dataset.shape==='wait'")
        snap("hourglass")
        xp.evaluate("desktop.apps.send('machine','recover')")
        page.wait_for_function("studioCursor.dataset.shape==='default'")
        studio.select("w11")
        assert page.evaluate("studioCursor.dataset.shape==='native'")
        studio.select("xp")
        assert page.evaluate("studioCursor.dataset.shape==='default'")
        page.evaluate("studio.recording(false,'')")
        assert page.evaluate("studioCursor.hidden")
    app(xp,"incoming",text="爸，到家了跟我说一声。",**{"from":"man"})
    app(xp,"send",text="到了。你也早点睡。")
    app(xp,"draft",text="对了，明天别忘了带伞。")
    if not baseline:
        assert app(xp,"version")["actual"]=="2008"
        snap("qq2008")
        app(xp,"version",mode="2006")
    snap("qq")
    click(xp,"qq.friends")
    snap("friends")
    if not baseline:
        app(xp,"login")
        snap("login")
        app(xp,"logging",duration=3000)
        snap("logging")
    print(xp.evaluate('desktop.snapshot().windows'))
    print("errors", errors)
    browser.close()
    assert not errors, errors


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--baseline", action="store_true")
    with sync_playwright() as pw:
        check(pw,args.parse_args().baseline)
