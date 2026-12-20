"""Record just the local virtual desktop. Optional JSON actions precede manual control."""
import argparse
from datetime import datetime
import json
import subprocess
import time
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.sync_api import sync_playwright
import clone_preview
import xp_desktop

FILM = Path(__file__).resolve().parents[1]
PAGES = {"xp-port": FILM.parent / "research/xp-port/index.html",
         "ping": FILM / "site/桌面预览.html"}
BACKENDS = {"xp":xp_desktop, "w11":clone_preview, "w11-cn":clone_preview}


def serve_story(route):
    path=unquote(urlsplit(route.request.url).path).removeprefix("/story/")
    file=(FILM/path).resolve()
    if (file.is_relative_to(FILM/"site") or file==FILM/"out/ping/爸爸唱歌_2008.wav") and file.is_file():
        return route.fulfill(path=file)
    route.abort()


def attach_desktop(page, os_name):
    BACKENDS[os_name].ready(page)
    page.add_script_tag(path=str(FILM/"engine/studio/desktop_bridge.js"))
    page.evaluate((FILM/"engine/studio/story_layer.js").read_text(encoding="utf8"),os_name)
    page.wait_for_function("""()=>Array.from(document.querySelectorAll('.story-task')).every(e=>{
      const r=e.getBoundingClientRect()
      return r.bottom<=innerHeight && r.top>=innerHeight-50
    })""",timeout=3000)


STAGE = "https://studio.xgram.invalid/"
SYSTEMS = ("w11", "xp")


class Studio:
    """One page and recording. Each live OS retains its own app state."""
    def __init__(self, page, systems):
        self.page = page
        self.frames = {}
        ctx = page.context
        ctx.route("**/*", lambda r: r.abort())
        page.route(STAGE, lambda r: r.fulfill(path=FILM/"engine/studio/studio.html", content_type="text/html"))
        page.add_init_script(path=str(FILM/"engine/studio/studio_input.js"))
        page.goto(STAGE)
        for name in systems:
            if name in self.frames:
                continue
            backend = BACKENDS[name]
            url = backend.mount(ctx, isolated=False)
            page.route(backend.ORIGIN+"/story/**", serve_story)
            page.evaluate("a=>studio.mount(...a)", [name, url])
            frame = page.wait_for_selector(f'iframe[name="{name}"]').content_frame()
            frame.wait_for_url(url, wait_until="domcontentloaded")
            attach_desktop(frame, name)
            self.frames[name] = frame
        self.select(systems[0])
        page.evaluate("()=>{studio.ready=true; document.getElementById('boot').remove()}")

    def select(self, name):
        if name not in self.frames:
            raise ValueError(f"系统未载入 {name}")
        self.page.evaluate("name=>studio.select(name)", name)
        return self.frames[name]

    def current(self):
        return self.frames[self.page.evaluate("studio.active")]


def run_actions(page, actions, log=None, studio=None):
    if not actions:
        return
    # A resizable preview has no configured Playwright viewport.
    size = page.viewport_size or page.evaluate("({width: innerWidth, height: innerHeight})")
    last = getattr(page, "_studio_pointer", [size["width"] * 1234 / 1920, size["height"] / 3])
    root_frame = studio.current() if studio else page
    epoch = time.monotonic()
    for action in actions:
        if "at" in action:
            page.wait_for_timeout(max(0,(epoch+action["at"]-time.monotonic())*1000))
        if "system" in action:
            root_frame = studio.select(action["system"])
            continue
        if "check" in action:
            check=action["check"]
            root_frame.wait_for_function("""expected=>{
                const s=desktop.snapshot()
                return (!expected.system||s.os===expected.system)
                    && (!expected.front||s.windows[0]?.app===expected.front)
                    && (!expected.absent||!s.windows.some(w=>w.app===expected.absent))
                    && (expected.note===undefined||s.note===expected.note)
                    && (expected.sent===undefined||s.messages[s.chat].at(-1)?.mine&&s.messages[s.chat].at(-1).text===expected.sent)
                    && (expected.prompt===undefined||s.thread.at(-1)===expected.prompt)
                    && (expected.playing===undefined||!!s.audio===expected.playing)
                    && (!expected.control||s.controls.includes(expected.control))
            }""",arg=check,timeout=4000)
            continue
        if "snapshot" in action:
            state=root_frame.evaluate("desktop.snapshot()")
            if log is not None:
                log.append(dict(name=action["snapshot"],state=state))
            else:
                print(state)
            continue
        if "wait" in action:
            page.wait_for_timeout(action["wait"])
            continue
        if "key" in action:
            page.keyboard.press(action["key"])
            continue
        if "compose" in action:
            target=action["target"]
            text=""
            for group in action["compose"]:
                py, *options=group
                for count in range(1,len(py)+1):
                    root_frame.evaluate("a=>desktop.compose(a)",dict(target=target,text=text,
                                  py=py[:count],options=options))
                    page.wait_for_timeout(94)
                if py:
                    page.wait_for_timeout(130)
                text+=options[0]
                root_frame.evaluate("a=>desktop.compose(a)",dict(target=target,text=text,py="",options=[]))
                page.wait_for_timeout(120)
            continue
        if "text" in action:
            page.keyboard.insert_text(action["text"])
            continue
        target=action.get("target","")
        story=next((f for f in root_frame.child_frames if f.name=="story"),None) if studio else None
        root=story if story and target.split(".")[0] in {"qq","chat","gpt","scan","shop"} else root_frame
        item = (root.get_by_text(action["label"], exact=True) if "label" in action
                else root.locator('[data-control="' + target + '"]:visible').first)
        item.scroll_into_view_if_needed()
        box = item.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        motion = root_frame.evaluate("args => pointerMotion.plan(...args)",
                               [last, [x, y], min(box["width"], box["height"])])
        start = root_frame.evaluate("performance.now()")
        while True:
            px, py, done = root_frame.evaluate("""([p,start]) => new Promise(resolve =>
              requestAnimationFrame(t=>{
                const u=(t-start)/p.ms
                resolve([...pointerMotion.point(p,u),u>=1])
              }))""", [motion, start])
            page.mouse.move(px, py)
            if done:
                break
        page.wait_for_timeout(motion["settle"])
        last = page._studio_pointer = [x, y]
        if "dx" in action:
            page.mouse.down()
            try:
                drag_start=time.monotonic()
                duration=max(.04,action.get("duration",.6))
                while True:
                    u=min(1,(time.monotonic()-drag_start)/duration)
                    v=u*u*(6-8*u+3*u*u)
                    last=page._studio_pointer=[x+action["dx"]*v,y+action.get("dy",0)*v]
                    page.mouse.move(*last)
                    if u==1:
                        break
                    page.wait_for_timeout(12)
            finally:
                page.mouse.up()
        elif action.get("double"):
            item.dblclick()
        elif action.get("right"):
            item.click(button="right")
        else:
            item.click()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("os", nargs="?", default="studio", choices=["studio", *PAGES, *BACKENDS])
    parser.add_argument("--record", action="store_true", help="record interactive desktop until F9")
    parser.add_argument("--preview", action="store_true", help="interactive inspection without recording")
    parser.add_argument("--actions", type=Path)
    parser.add_argument("--auto", action="store_true", help="finish without manual takeover")
    args = parser.parse_args()
    if args.os == "studio" and not (args.record or args.auto):
        args.preview = True
    if args.preview and args.record:
        parser.error("--preview cannot be combined with --record")
    if args.preview and args.auto:
        parser.error("--preview cannot be combined with --auto")
    if args.auto and not args.actions:
        parser.error("--auto requires --actions")
    # Older command examples used film/tools/studio-*.json.
    if args.actions and not args.actions.exists() and args.actions.resolve().parent == FILM / "tools":
        args.actions = FILM / "stories/studio" / args.actions.name
    actions = json.loads(args.actions.read_text(encoding="utf-8-sig")) if args.actions else []
    unified = args.os not in PAGES
    initial = "xp" if args.os == "xp" else "w11"
    systems = [initial] if args.auto else list(SYSTEMS)
    if args.auto and actions and "system" in actions[0]:
        systems = [actions[0]["system"]]
    for step in actions:
        if "system" in step:
            if not unified or step["system"] not in SYSTEMS:
                parser.error("system must be xp or w11 in studio")
            systems.append(step["system"])
    systems = list(dict.fromkeys(systems))
    if not args.auto and initial == "xp":
        systems.reverse()
    out = FILM / "out/studio" / datetime.now().strftime(args.os + "-%Y%m%d-%H%M%S-%f")
    if not args.preview:
        out.mkdir(parents=True)
    size = dict(width=1280, height=720)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=args.auto)
        options = (dict(no_viewport=True) if args.preview else
                   dict(viewport=size, record_video_dir=out, record_video_size=size))
        if unified:
            options.update(color_scheme="dark", locale="zh-CN", service_workers="block")
        ctx = browser.new_context(**options)
        studio = None
        page = ctx.new_page()
        page.set_default_timeout(25000 if unified else 5000)
        errors = []
        log=[]
        page.on("pageerror", lambda e: errors.append(str(e)))
        try:
            if unified:
                studio = Studio(page, systems)
            else:
                page.goto(PAGES[args.os].as_uri(),wait_until="domcontentloaded")
                page.wait_for_selector("#files" if args.os == "xp-port" else "body[data-ready]")
            if studio and not args.auto:
                print("F8 切换 Win11 / XP，F11 全屏。", flush=True)
            if args.preview:
                run_actions(page, actions, studio=studio)
                print("桌面预览已就绪，关闭窗口退出。", flush=True)
                page.wait_for_event("close",timeout=0)
                return
            # Browser video omits the hardware pointer. Draw a pointer inside the page.
            page.evaluate("""() => {
              window.__recording=true
              const cursor=document.createElement('div')
              cursor.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;left:-40px;top:0'
              cursor.innerHTML='<svg width="18" height="24"><path fill="white" stroke="black" stroke-width="1.5" d="M1 1V19L6 14L10 22L13 20L9 13H16Z"/></svg>'
              document.body.append(cursor)
              window.addEventListener('pointermove',e=>{
                cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px'
              },true)
              const style=document.createElement('style')
              style.textContent='html,body,body *{cursor:none!important}'
              document.head.append(style)
            }""")
            started=time.monotonic()
            page.wait_for_timeout(400)
            run_actions(page, actions,log,studio)
            if args.auto:
                page.wait_for_timeout(700)
            else:
                print("现在可以手动操作。按 F9 结束录制。", flush=True)
                page.wait_for_function("""() => {
                  if(!window.__studioListening){
                    window.__studioListening=true
                    window.addEventListener('keydown',e=>{if(e.key==='F9') window.__studioDone=true},true)
                  }
                  return window.__studioDone
                }""", timeout=0)
            if errors:
                raise RuntimeError(errors)
            if unified:
                log.append(dict(name="end",state=studio.current().evaluate("desktop.snapshot()")))
            elapsed=time.monotonic()-started
        finally:
            ctx.close()
            if not args.preview:
                video=page.video.path()
                print(video)
            browser.close()
    (out/"take.json").write_text(json.dumps(dict(os=args.os,actions=actions,checks=log),
                                           indent=2,ensure_ascii=False),encoding="utf-8")
    subprocess.run([str(FILM/"tools/bin/ffmpeg.exe"),"-v","error","-sseof",str(-elapsed),
                    "-i",str(video),"-an","-c:v","libx264","-crf","16",
                    "-pix_fmt","yuv420p","-movflags","+faststart",str(out/"take.mp4")],check=True)


if __name__ == "__main__":
    main()
