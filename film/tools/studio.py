"""Record just the local virtual desktop. Optional JSON actions precede manual control."""
import argparse
import hashlib
from datetime import datetime
import json
import os
import subprocess
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.sync_api import sync_playwright
import clone_preview
import xp_desktop
import xp_audio
from studio_cast import device_path, read_json, save_json, studio_configs, validate_snapshot

from studio_paths import BLISS, FILM, XP_WALLPAPERS
PAGES = {"xp-port": FILM.parent / "research/xp-port/index.html",
         "ping": FILM / "site/桌面预览.html"}
BACKENDS = {"xp":xp_desktop, "w11":clone_preview, "w11-cn":clone_preview}

# Only the native shell supplies the short-lived, per-instance view bundle.
# Match an exact route instead of resolving arbitrary URLs under its profile.
_profile = os.environ.get("XINGMANG_PROFILE")
_views = {f"site/ping/{file.name}": file for file in (Path(_profile)/"views").glob("*")
          if file.suffix in (".js", ".css") and file.is_file()} if _profile else {}


def serve_story(route):
    path=unquote(urlsplit(route.request.url).path).removeprefix("/story/")
    if path in _views:
        return route.fulfill(path=_views[path], headers={"X-Xingmang-View":"embedded"})
    if path.startswith("xp-audio/") and path.endswith(".wav"):
        local=xp_audio.path(path[len("xp-audio/"):-4])
        if local and local.is_file():
            return route.fulfill(path=local,content_type="audio/wav")
        return route.abort()
    if path=="site/assets/bliss.jpg":
        return route.fulfill(path=BLISS)
    if path.startswith("site/assets/xp-") and path.endswith(".jpg"):
        wall=XP_WALLPAPERS.get(path[len("site/assets/"):-4])
        if wall:
            return route.fulfill(path=wall[0])
    file=(FILM/path).resolve()
    if (file.is_relative_to(FILM/"site") or file==FILM/"out/ping/爸爸唱歌_2008.wav") and file.is_file():
        return route.fulfill(path=file)
    route.abort()


def attach_desktop(page, os_name, shoot=False, machine_id=None, demo=False, qq=None, wechat=None, user="许满", role_name=None, avatar=None):
    BACKENDS[os_name].ready(page)
    if os_name == "w11":
        page.evaluate((FILM/"engine/studio/window_defaults.js").read_text(encoding="utf-8-sig"),
                      dict(saved=getattr(page.page, "_note_bounds", None), shoot=shoot))
    page.add_script_tag(path=str(FILM/"engine/studio/desktop_bridge.js"))
    for script in ("vendor/zenfs/core.js", "core/filesystem.js"):
        page.add_script_tag(path=str(FILM/"engine"/script))
    page.evaluate((FILM/"engine/studio/windows_disk.js").read_text(encoding="utf-8-sig"),
                      dict(os=os_name, machineId=machine_id or os_name, user=user,
                           hasRecording=(FILM/"out/ping/爸爸唱歌_2008.wav").is_file()))
    page.add_script_tag(path=str(FILM/"engine/core/applications.js"))
    page.add_script_tag(path=str(FILM/"engine/core/pointers.js"))
    page.add_script_tag(path=str(FILM/"engine/studio/pointers.js"))
    for script in ("studio/drag.js", "studio/interaction.js", "studio/selection.js", "studio/picker.js", "core/qq.js", "studio/qq.js", "core/pcm.js", "studio/sound.js", "studio/chat_files.js", "studio/qq_media.js", "studio/conversations.js", "studio/gpt_tools.js"):
        page.add_script_tag(path=str(FILM/"engine"/script))
    page.evaluate("""([qqProfile,wechatProfile,user,roleAvatar])=>
        {Object.assign(desktop,{qqProfile,wechatProfile,user,roleAvatar})}""",
                  [qq,wechat,role_name or user,avatar])
    if os_name=="xp":
        pack=FILM/"site/assets/xp/local/qq2006"
        page.evaluate("on=>desktop.qqBanner08=on",(pack/"about2008.jpg").is_file())
        page.evaluate("on=>desktop.qqShow08=on",(pack/"show2008.jpg").is_file())
        # The vintage renderer is optional.  Keep the 2008 skin flags when its
        # image pack is present, but fall back to the maintained classic
        # renderer if the optional module itself is absent.
        page.evaluate("on=>desktop.vintageQQ=on",all((pack/f).is_file() for f in
                      ("windows.html","skin.css","img/im/IMBorderTop.png")) and
                      (FILM/"site/qq-preview/xp.js").is_file())
    page.add_script_tag(path=str(FILM/"engine/vendor/wmkit/core.js"))
    page.add_script_tag(path=str(FILM/"engine/vendor/aplayer/APlayer.min.js"))
    page.add_style_tag(path=str(FILM/"engine/studio/music.css"))
    page.add_script_tag(path=str(FILM/"engine/studio/music.js"))
    page.add_script_tag(path=str(FILM/"engine/studio/window_input.js"))
    page.add_script_tag(path=str(FILM/"engine/studio/windows.js"))
    page.evaluate((FILM/"engine/studio/story_layer.js").read_text(encoding="utf8"),os_name)
    page.add_style_tag(path=str(FILM/"engine/studio/explorer.css"))
    page.evaluate((FILM/"engine/studio/explorer.js").read_text(encoding="utf-8-sig"),
                  dict(xp=os_name=="xp",demo=demo and (FILM/"out/ping/爸爸唱歌_2008.wav").is_file()))
    if os_name != "xp":
        for skin in ("ime.css", "qq-toast.css"):
            page.add_style_tag(path=str(FILM/"site/css"/skin))
        page.evaluate("""html => {
          const template = document.createElement('template')
          template.id = 'studio-qq-toast'
          template.innerHTML = html
          document.body.append(template)
        }""", (FILM/"templates/win11.toast.html").read_text(encoding="utf8"))
    page.add_style_tag(path=str(FILM/"engine/studio/shell.css"))
    page.add_style_tag(path=str(FILM/"engine/studio/theme.css"))
    page.add_style_tag(path=str(FILM/"engine/studio/wechat.css"))
    for script in ("shell.js","notifications.js","session.js","theme.js","notepad.js","cross.js","snip.js","direction.js","viewers.js","browser.js","wechat_art.js","wechat.js"):
        page.add_script_tag(path=str(FILM/"engine/studio"/script))
    page.evaluate("desktop.wechatReady")
    if os_name=="xp" and xp_audio.available():
        page.add_script_tag(path=str(FILM/"engine/studio/xp_sound.js"))
    page.wait_for_function("""()=>Array.from(document.querySelectorAll('.story-task:not([hidden])')).every(e=>{
      const r=e.getBoundingClientRect()
      return r.bottom<=innerHeight && r.top>=innerHeight-50
    })""",timeout=3000)


STAGE = "https://studio.xgram.invalid/"
SYSTEMS = ("w11", "xp")
XP_CURSORS = FILM / "site/assets/xp/local/cursors.json"


class Studio:
    """One page and recording. Each live OS retains its own app state."""
    def __init__(self, page, systems, *, shoot=False, machines=None, clocks=None, demo=False, qq_accounts=None, wechat_accounts=None, computers=None, role_directory=None, film_copy=False, away=None):
        self.page = page
        computers=computers or {}
        systems=list(dict.fromkeys([*systems,*computers]))
        if not systems or not all(isinstance(n,str) and n.isidentifier() and len(n)<=50 for n in systems):
            raise ValueError("请指定有效的虚拟电脑名称")
        self.config={n:dict(computers.get(n,{})) for n in systems}
        origins={}
        self.role_dir=Path(role_directory or FILM/"out/studio/roles")
        self.film_copy=film_copy
        self.away=away or {}
        self._holding=0
        self.shoot=shoot
        storage=set()
        for i,(name,c) in enumerate(self.config.items()):
            os_name=c.setdefault("os",name)
            if os_name not in SYSTEMS or (name in SYSTEMS and name!=os_name):
                raise ValueError("虚拟机系统需要指定 xp 或 w11")
            role=c.get("role")
            if role is not None:
                if not isinstance(role,str) or not role.strip() or len(role)>80 or "\x00" in role:
                    raise ValueError("无效的角色编号")
                c.setdefault("device",name)
                if c["device"]!=name:
                    raise ValueError("电脑配置与编号不匹配")
                path=device_path(self.role_dir,c)
                if path in storage:
                    raise ValueError("电脑存档位置重复")
                storage.add(path)
                c.setdefault("user",role)
            c["machineId"]=c.get("machineId") or (machines or {}).get(name) or name
            origins[name]=BACKENDS[os_name].ORIGIN if name in SYSTEMS else f"https://desktop-{i}.xgram.invalid"
            if getattr(page,"workbench_id",None):
                origins[name]=f"https://{page.workbench_id}-{i}.xgram.invalid"
        if len(set(c["machineId"] for c in self.config.values()))!=len(systems):
            raise ValueError("每台电脑需要独立 machineId")
        from music_track import MusicTrack
        page.music_track = MusicTrack(page)
        from asset_bridge import attach_reader
        attach_reader(page)
        self.frames = {}
        def save_role(source,snapshot):
            f=source["frame"]
            if f not in self.frames.values():
                raise ValueError("只允许从角色桌面保存")
            self.write_role(f.name,snapshot)
        page.expose_binding("saveRoleDesktop",save_role)
        def snip(source, rect):
            import base64
            frame = source["frame"]
            if frame not in self.frames.values() or self.current() != frame:
                raise ValueError("请在当前虚拟电脑上截图")
            if not frame.evaluate("""r=>r.x>=0 && r.y>=0 && r.width>=3 && r.height>=3 &&
                                    r.x+r.width<=innerWidth && r.y+r.height<=innerHeight""",rect):
                raise ValueError("截图区域超出虚拟桌面")
            data=page.screenshot(clip=rect, type="png", scale="css")
            return base64.b64encode(data).decode("ascii")
        page.expose_binding("studioSnip",snip)
        # A native workbench may host multiple independent stages in the same WebView2 environment.
        ctx = page if getattr(page, "workbench_id", None) else page.context
        ctx.route("**/*", lambda r: r.abort())
        page.route(STAGE, lambda r: r.fulfill(path=FILM/"engine/studio/studio.html", content_type="text/html"))
        page.add_init_script(path=str(FILM/"engine/studio/studio_input.js"))
        epoch=time.time()
        offsets={}
        for name,c in self.config.items():
            value=c.get("clock") or (clocks or {}).get(name)
            offsets[origins[name]]=round((datetime.fromisoformat(value).timestamp()-epoch)*1000) if value else 0
        config=(FILM/"engine/studio/story_clock.js").read_text(encoding="utf-8-sig")
        page.add_init_script(script=config.replace("__CLOCK_OFFSETS__",json.dumps(offsets)))
        page.goto(STAGE)
        page.evaluate("names=>{studio.xpMachines=names}",[n for n,c in self.config.items() if c["os"]=="xp"])
        if getattr(page,"workbench_id",None):
            # A physical WebView can round by one CSS pixel at fractional Windows DPI.
            page.evaluate("document.body.classList.add('workbench')")
            # Guest layout and recordings must not change with the size of the control panel.
            w,h=page.workbench_size["width"],page.workbench_size["height"]
            page.add_style_tag(content=f"body>iframe{{width:{int(w)}px;height:{int(h)}px}}")
        page.add_script_tag(path=str(FILM/"engine/studio/remote_stage.js"))
        page.add_script_tag(path=str(FILM/"engine/core/network_queue.js"))
        page.evaluate((FILM/"engine/studio/network.js").read_text(encoding="utf-8-sig"),
                      dict(names=systems,away=list(self.away)))
        page.add_script_tag(path=str(FILM/"engine/studio/chat_transit.js"))
        page.evaluate("labels=>{studio.labels=labels}",{k:c.get('label') or c['user']+' · '+c['os'].upper()
                                                        for k,c in self.config.items() if c.get('user')})
        qq_accounts = {**{k:c["qq"] for k,c in self.config.items() if c.get("qq")},**(qq_accounts or {})}
        wechat_accounts = {**{k:c["wechat"] for k,c in self.config.items() if c.get("wechat")},**(wechat_accounts or {})}
        for channel,accounts in (("qq",qq_accounts),("wechat",wechat_accounts)):
            if not set(accounts).issubset(systems):
                raise ValueError(f"{channel} 账号对应的系统没有加载")
            for key, profile in accounts.items():
                self.config[key][channel]=profile
            directory={**accounts,**{k:c[channel] for k,c in self.away.items() if channel in c}}
            page.evaluate((FILM/"engine/studio/qq_router.js").read_text(encoding="utf-8-sig"),
                          dict(profiles=directory,channel=channel,machines=[*systems,*self.away]))
        for name in systems:
            if name in self.frames:
                continue
            c=self.config[name]
            if getattr(page,"workbench_id",None):
                page.progress(len(self.frames)+1,len(systems),c.get("label",name))
            backend = BACKENDS[c["os"]]
            url = backend.mount(ctx, isolated=False, origin=origins[name])
            page.route(origins[name]+"/story/**", serve_story)
            page.evaluate("a=>studio.mount(...a)", [name, url])
            frame = page.wait_for_selector(f'iframe[name="{name}"]').content_frame()
            frame.wait_for_url(url, wait_until="domcontentloaded")
            peers=[dict(name=key,role=other.get("role"),label=other.get("label") or
                        ((other.get("user") or key)+" · "+other["os"].upper() if other.get("user") or key not in SYSTEMS else key.upper()))
                   for key,other in self.config.items() if key!=name]
            if c.get("remoteTarget"):
                if not any(p["name"]==c["remoteTarget"] for p in peers):
                    raise ValueError("远程目标未载入或为本机")
                peers.sort(key=lambda p:p["name"]!=c["remoteTarget"])
            frame.evaluate("p=>{window.remotePeers=p}",peers)
            if peers:
                frame.add_script_tag(path=str(FILM/"engine/studio/remote.js"))
            attach_desktop(frame, c["os"], shoot, c["machineId"], demo, qq_accounts.get(name), wechat_accounts.get(name), c.get("user","许满"),
                           c.get("roleName"),c.get("roleAvatar"))
            if c.get("proofing"):
                frame.add_style_tag(path=str(FILM/"engine/studio/proofing.css"))
                frame.evaluate((FILM/"engine/studio/proofing.js").read_text(encoding="utf8"),c["proofing"])
            if c["os"]=="xp" and XP_CURSORS.is_file():
                frame.evaluate((FILM/"engine/studio/xp_cursor.js").read_text(encoding="utf8"),read_json(XP_CURSORS))
            frame.evaluate((FILM/"engine/studio/machine.js").read_text(encoding="utf-8-sig"),
                           dict(c,clock=c.get('clock') or (clocks or {}).get(name)))
            self.frames[name] = frame
            saved=None
            if not self.film_copy and c.get("role") and self.role_path(name).is_file():
                saved=read_json(self.role_path(name))
                validate_snapshot(c,saved)
            frame.evaluate((FILM/"engine/studio/role.js").read_text(encoding="utf-8-sig"),
                           dict(c,saved=saved,filmCopy=self.film_copy,xpWalls=list(XP_WALLPAPERS)))
        self.select(systems[0])
        for name,c in self.config.items():
            self.network(name,c.get("network",{}))
        page.evaluate("()=>{studio.ready=true; studio.project(); document.getElementById('boot').remove()}")

    def role_path(self,name):
        return device_path(self.role_dir,self.config[name])

    @contextmanager
    def hold_delivery(self):
        """Stop the virtual network clock while serializing multiple desktops."""
        if not self._holding:
            self.page.evaluate("studio.transit.pause()")
        self._holding+=1
        try:
            yield
        finally:
            self._holding-=1
            if not self._holding and not self.page.is_closed():
                self.page.evaluate("studio.transit.resume()")

    def write_role(self,name,snapshot):
        if self.film_copy:
            raise ValueError("拍摄副本不能写回布置，请使用拍摄进度存档")
        validate_snapshot(self.config[name],snapshot)
        path=self.role_path(name)
        save_json(path,snapshot)
        return path

    def network(self,name,options):
        result=self.page.evaluate("([n,p])=>studio.configureNetwork(n,p)",[name,options])
        self.frames[name].wait_for_function("s=>Object.keys(s).every(k=>k==='pending'||desktop.network[k]===s[k])",arg=result)
        return result

    def select(self, name):
        if name not in self.frames:
            raise ValueError(f"系统未载入 {name}")
        self.page.evaluate("name=>studio.select(name)", name)
        return self.frames[name]

    def current(self):
        return self.frames[self.page.evaluate("studio.active")]

    def transfer(self, source, path, destination):
        """Explicit transfer between virtual disks, never through the host filesystem."""
        remote=self.page.evaluate("studio.remote")
        if not remote or source not in (remote["host"],remote["guest"]):
            raise RuntimeError("请先显示与来源电脑相连的远程窗口")
        target=self.frames[remote["guest"] if source==remote["host"] else remote["host"]]
        payload = self.frames[source].evaluate("""path=>{
            const f=desktop.files, {size,modified}=f.stat(path)
            return {bytes:f.read(path).toBase64(),size,modified}
        }""",path)
        return target.evaluate("""({path,bytes,size,modified})=>{
            const f=desktop.files
            if(f.exists(path))throw Error('已存在同名项目')
            return f.write(path,Uint8Array.fromBase64(bytes),{size,modified})
        }""",dict(path=destination,**payload))

    def disk_snapshot(self, slot, *, load=False, directory=None, frame=None, session=False):
        """Named per-machine checkpoints outside browser storage."""
        if not isinstance(slot, str) or not slot.isidentifier() or len(slot)>64:
            raise ValueError("存档名只支持文字、数字和下划线，不能以数字开头")
        frame = frame or self.current()
        folder = directory or FILM/"out/studio"/("sessions" if session else "disks")
        machine = frame.evaluate("desktop.files.machineId")
        key = hashlib.sha256(machine.encode()).hexdigest()[:24]
        prefix="session-" if session else ""
        path = folder / f"{prefix}{frame.name}-{key}-{slot}.json"
        if load:
            data = json.loads(path.read_text(encoding="utf-8"))
            frame.evaluate("s=>desktop.session.load(s)" if session else "s=>desktop.files.restore(s)", data)
        else:
            data = frame.evaluate("desktop.session.save()" if session else "desktop.files.snapshot()")
            folder.mkdir(exist_ok=True, parents=True)
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(data,ensure_ascii=False),encoding="utf-8")
            tmp.replace(path)
        return path


def run_actions(page, actions, log=None, studio=None, *, director=None, root_frame=None):
    if not actions:
        return
    # A resizable preview has no configured Playwright viewport.
    size = page.viewport_size or page.evaluate("({width: innerWidth, height: innerHeight})")
    last = getattr(page, "_studio_pointer", [size["width"] * 1234 / 1920, size["height"] / 3])
    from studio_direction import Director
    director=director or Director(page,studio,log)
    root_frame = root_frame or (studio.current() if studio else page)
    auto_camera=None
    layouts = {}
    epoch = time.monotonic()
    for action in actions:
        if "at" in action:
            page.wait_for_timeout(max(0,(epoch+action["at"]-time.monotonic())*1000))
        recorder=getattr(page,"recording_track",None)
        if recorder:
            recorder.cue(action,root_frame)
        if "actor" in action:
            director.actor(action["actor"])
            continue
        if "sound" in action:
            director.sound_level(action["sound"])
            continue
        if "cue" in action:
            director.cue(root_frame,action["cue"])
            continue
        if "schedule" in action:
            director.schedule(action["schedule"],root_frame)
            continue
        if "join" in action:
            director.join(action.get("timeout",30000))
            continue
        if "type" in action:
            director.type_text(root_frame,action["type"])
            continue
        if "checkpoint" in action:
            director.checkpoint(action["checkpoint"],root_frame,time.monotonic()-epoch)
            continue
        if "camera" in action:
            from studio_camera import cue
            if action["camera"]=="auto":
                auto_camera=action
                continue
            auto_camera=None
            cue(page,studio,root_frame,action)
            continue
        if "system" in action:
            root_frame = studio.select(action["system"])
            continue
        if "pointers" in action:
            events=action["pointers"]
            if events:
                root_frame.evaluate("([events,keep])=>desktop.pointers.play(events,{keep})",
                                    [events,action.get("keep",False)])
            else:
                root_frame.evaluate("desktop.pointers.clear()")
            continue
        if "computers" in action:
            continue
        if "saveRole" in action:
            root_frame.evaluate("()=>desktop.role.save(false)")
            continue
        if "network" in action:
            result=studio.network(action.get("machine",root_frame.name),action["network"])
            if log is not None:
                log.append(dict(name="network",result=result))
            continue
        if "shareRemote" in action:
            enable=action["shareRemote"]
            if not isinstance(enable,bool):
                raise ValueError("shareRemote 需要布尔值")
            page.evaluate("v=>studio.shareRemote(v)",enable)
            pair=page.evaluate("studio.remote")
            if not pair:
                continue
            for key in (pair["host"],pair["guest"]):
                studio.frames[key].wait_for_function("v=>desktop.cross.active()===v",arg=enable,timeout=3000)
            continue
        if "linkUp" in action:
            up=action["linkUp"]
            if not isinstance(up,bool):
                raise ValueError("linkUp expects a boolean")
            studio.current().evaluate("up=>desktop.setLink(up)",up)
            page.wait_for_function("up=>!!studio.remote===up",arg=up,timeout=4000)
            root_frame=studio.current()
            continue
        if "transfer" in action:
            result=studio.transfer(**action["transfer"])
            if log is not None:
                log.append(dict(name="transfer",result=result))
            continue
        if "connect" in action:
            root_frame=studio.current()
            root_frame.evaluate("name=>desktop.apps.send('remote','connect',{target:name})",action["connect"])
            page.wait_for_function("n=>studio.remote?.guest===n",arg=action["connect"],timeout=5000)
            continue
        if "remote" in action:
            if action["remote"]=="host":
                root_frame=studio.current()
            else:
                name=action["remote"]
                page.wait_for_function("n=>studio.remote&&(n==='guest'||studio.remote.guest===n)",arg=name,timeout=4000)
                root_frame=studio.frames[page.evaluate("studio.remote.guest")]
            continue
        if "saveSession" in action or "loadSession" in action:
            load="loadSession" in action
            studio.disk_snapshot(action["loadSession" if load else "saveSession"],load=load,frame=root_frame,session=True)
            continue
        if "saveDisk" in action or "loadDisk" in action:
            load = "loadDisk" in action
            studio.disk_snapshot(action["loadDisk" if load else "saveDisk"],load=load,frame=root_frame)
            continue
        if "qqAccounts" in action or "wechatAccounts" in action:
            continue  # Boot configuration consumed before mounting the desktops.
        if "qqWait" in action or "wechatWait" in action:
            channel="qq" if "qqWait" in action else "wechat"
            root_frame.wait_for_function("""({id,count,channel})=>{
                const s=desktop.apps.send(channel,'state')
                return s.dialogs.find(d=>d.id===id)?.messages.length>=count
            }""",arg=dict(action[channel+"Wait"],channel=channel),timeout=action.get("timeout",5000))
            continue
        if "app" in action:
            result=root_frame.evaluate("""({app,verb='launch',data})=>desktop.apps.send(app,verb,data)""",action)
            if "expect" in action and result!=action["expect"]:
                raise AssertionError((action,result))
            if log is not None:
                log.append(dict(name=action["app"]+"."+action.get("verb","launch"),result=result))
            continue
        if "importAsset" in action:
            from asset_bridge import import_asset
            path=import_asset(root_frame,**action["importAsset"])
            if log is not None:
                log.append(dict(name="importAsset",path=path))
            continue
        if "file" in action:
            result=root_frame.evaluate("""({file,args=[]})=>{
                const disk=desktop.files
                if(!Object.hasOwn(disk,file)||typeof disk[file]!=='function'||
                   ['subscribe','restore','snapshot','read'].includes(file))throw Error('未知文件动作 '+file)
                return disk[file](...args)
            }""",action)
            if "expect" in action and action["expect"]!=result:
                raise AssertionError((action,result))
            if log is not None:
                log.append(dict(name=action["file"],result=result))
            continue
        if "saveLayout" in action:
            layouts[root_frame, action["saveLayout"]] = root_frame.evaluate("desktop.saveLayout()")
            continue
        if "restoreLayout" in action:
            root_frame.evaluate("v=>desktop.restoreLayout(v)", layouts[root_frame, action["restoreLayout"]])
            continue
        if "check" in action:
            check=action["check"]
            root_frame.wait_for_function("""expected=>{
                const s=desktop.snapshot()
                return (!expected.system||s.os===expected.system)
                    && (!expected.phase||desktop.machine.state().phase===expected.phase)
                    && (!expected.front||s.windows.find(w=>w.focused)?.app===expected.front)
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
            director.compose(root_frame,action)
            continue
        if "text" in action:
            page.keyboard.insert_text(action["text"])
            continue
        target=action.get("dragFrom",action.get("target",""))
        # Keep previously scripted task names when a native pin now owns the button.
        if studio and target.startswith("task."):
            pin=root_frame.locator(f'[data-task-alias="{target}"]')
            if pin.count():
                target=pin.first.get_attribute("data-control")
        # Older takes used pinned buttons. Launch closed apps via their desktop shortcuts.
        if studio and target.startswith("task.") and root_frame.locator(
                f'.story-task[hidden][data-control="{target}"]').count():
            if target in {"task.qq","task.qqPanel","task.qqLogin"} and root_frame.evaluate("!!desktop.qqSkin"):
                # Old scores use task.qq to open a conversation directly.
                # Double-clicking desktop.qq now opens the independent buddy window.
                verb={"task.qq":"launch","task.qqPanel":"panel","task.qqLogin":"login"}[target]
                root_frame.evaluate("v=>desktop.apps.send('qq',v)",verb)
                continue
            target="desktop."+target[5:]
            action={**action,"double":True}
        story=next((f for f in root_frame.child_frames if f.name=="story"),None) if studio else None
        root=story if story and target.split(".")[0] in {"qq","qqPanel","qqLogin","qqLogging","chat","gpt","scan","shop","friends"} else root_frame
        if "dragTo" in action:
            # An app can register sources in either surface, regardless of its name.
            selector='[data-drag-source][data-control='+json.dumps(target,ensure_ascii=False)+']:visible'
            root=next((f for f in (root_frame,story) if f and f.locator(selector).count()),None)
            if not root:
                raise RuntimeError(f"拖动来源未显示或未注册 {target}")
            item=root.locator(selector).first
        else:
            item = (root.get_by_text(action["label"], exact=True) if "label" in action
                else root.locator('[data-control="' + target + '"]:visible').first)
        item.scroll_into_view_if_needed()
        projected=studio and root_frame!=studio.current()
        if projected:
            view=page.evaluate("studio.remote")
            if not view:
                raise RuntimeError("远程桌面不可见")
            box=item.evaluate("""el=>{
                const r=el.getBoundingClientRect()
                return {x:r.x,y:r.y,width:r.width,height:r.height}
            }""")
            for k in box:
                box[k]*=view["scale"]
            box["x"]+=view["left"]
            box["y"]+=view["top"]
        else:
            box = item.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        if projected and not page.evaluate("""([x,y])=>document.elementFromPoint(x,y)===systems.get(studio.remote.guest)""",[x,y]):
            raise RuntimeError(f"远程目标被遮挡 {target}")
        if auto_camera:
            from studio_camera import auto_frame
            auto_frame(page,studio,root_frame,auto_camera,x,y,box["width"],box["height"])
        motion = director.motion(root_frame.evaluate("args => pointerMotion.plan(...args)",
                               [last, [x, y], min(box["width"], box["height"])]))
        start = root_frame.evaluate("performance.now()")
        while True:
            px, py, done = root_frame.evaluate("""([p,start]) => new Promise(resolve =>
              requestAnimationFrame(t=>{
                const u=(t-start)/p.ms
                const [x,y]=pointerMotion.point(p,u)
                const k=p.repair&&u>.48?Math.sin(Math.PI*(u-.48)/.52)**2:0
                resolve([x+(p.repair?.[0]||0)*k,y+(p.repair?.[1]||0)*k,u>=1])
              }))""", [motion, start])
            page.mouse.move(px, py)
            if done:
                break
        page.wait_for_timeout(motion["settle"])
        last = page._studio_pointer = [x, y]
        if "dragTo" in action:
            zone=action["dragTo"]
            if zone=="gpt":
                zone="gpt.composer"
            dest=studio.frames[action["toSystem"]] if "toSystem" in action else root_frame
            if dest!=root_frame and not page.evaluate("studio.sharing()"):
                raise RuntimeError("请先开启远程共享")
            if dest!=root_frame and {root_frame.name,dest.name}!=set(page.evaluate("[studio.remote.host,studio.remote.guest]")):
                raise RuntimeError("未连接这两台电脑")
            point=dest.evaluate("key=>desktop.drag.point(key)",zone)
            if dest!=root_frame:
                view=page.evaluate("studio.remote")
                if zone=="desktop.grid" and dest==studio.current():
                    point=dest.evaluate("""()=>{
                      for(let x=innerWidth-15;x>0;x-=24)for(let y=innerHeight-72;y>0;y-=24){
                        const el=document.elementFromPoint(x,y)
                        if(el?.closest('[data-drop-zone]')?.dataset.dropZone==='desktop.grid'&&!el.closest('[data-control],.sys-window,#studioRemote,.floatTab'))return [x,y]
                      }
                      throw Error('主机无可用桌面区域')
                    }""")
            if dest!=studio.current():
                point=[point[i]*view["scale"]+view[k] for i,k in enumerate(("left","top"))]
            root_frame.evaluate("desktop.drag.cancel()")
            action=dict(action,dx=point[0]-x,dy=point[1]-y)
        if "dx" in action:
            if studio and not item.evaluate("""el=>{
                const r=el.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2
                return el.contains(document.elementFromPoint(x,y)) &&
                  (window.name!=='story'||parent.document.elementFromPoint(x,y)===frameElement)
            }"""):
                raise RuntimeError(f"拖动目标已被遮挡 {target}")
            expected=action.get("effect") if "dragTo" in action else None
            modifier={"move":"Shift","copy":"Control"}.get(expected)
            try:
                page.mouse.down()
                # Apply modifiers after selection, as in a physical drag.
                if modifier:
                    page.keyboard.down(modifier)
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
                if "dragTo" in action:
                    page.wait_for_timeout(320)
                    pending=root_frame.evaluate("desktop.drag.preview()")
                    if not pending or pending["target"]!=zone or (expected and pending["effect"]!=expected):
                        root_frame.evaluate("desktop.drag.cancel()")
                        raise RuntimeError(f"接收区域不可用 {target} → {zone} {pending}")
            finally:
                page.mouse.up()
                if modifier:
                    page.keyboard.up(modifier)
            if "dragTo" in action:
                if dest!=root_frame:
                    root_frame.wait_for_function("!!desktop.drag.result()",timeout=action.get("timeout",15000))
                result=root_frame.evaluate("desktop.drag.result()")
                if result!=pending:
                    raise RuntimeError(f"拖放未完成 {target} → {zone} {result}")
        elif projected:
            page.mouse.click(x,y,button="right" if action.get("right") else "left",
                             click_count=2 if action.get("double") else 1)
        elif action.get("double"):
            item.dblclick(modifiers=action.get("modifiers"))
        elif action.get("right"):
            item.click(button="right",modifiers=action.get("modifiers"))
        else:
            item.click(modifiers=action.get("modifiers"))
        if target.startswith("music.") and getattr(page,"active_take",None):
            page.active_take.checkpoint()
    director.join()


def install_cursor(page, recording):
    # Browser video omits the hardware pointer. Draw a pointer inside the page.
    page.evaluate((FILM/"engine/studio/record_cursor.js").read_text(encoding="utf8"),
                  dict(recording=recording,pack=read_json(XP_CURSORS) if XP_CURSORS.is_file() else None))


def remember_notepad(page, path):
    def save(source, bounds):
        if source["frame"].url != clone_preview.ORIGIN + "/":
            return
        normal = bounds["normal"]
        if not all(type(normal.get(k)) is int for k in ("x","y","width","height")):
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(bounds), encoding="utf8")

    if path.exists():
        try:
            page._note_bounds = json.loads(path.read_text(encoding="utf8"))
        except (ValueError, OSError):
            pass
    page.expose_binding("saveNoteBounds", save)


def main():
    from capture_master import film_browser, SUPPORTED_FPS
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("os", nargs="?", default="studio", choices=["studio", *PAGES, *BACKENDS])
    parser.add_argument("--resume-from",type=Path,help="从录制的检查点恢复并重拍后续操作")
    parser.add_argument("--until",help="录制到这个检查点后结束")
    parser.add_argument("--record", action="store_true", help="record interactive desktop until F10")
    parser.add_argument("--preview", action="store_true", help="open in preview mode, F10 toggles recording")
    parser.add_argument("--actions", type=Path)
    parser.add_argument("--cast",type=Path,help="旧版角色表或多电脑角色库")
    parser.add_argument("--role-dir",type=Path,help="独立的角色桌面存储目录")
    parser.add_argument("--from-point",type=Path,help="从角色管理器的拍摄存档启动隔离副本")
    parser.add_argument("--w11-theme", choices=["light","dark"], default="dark", help="Initial Win11 theme")
    parser.add_argument("--xp-time", help="XP initial wall time (ISO local)")
    parser.add_argument("--w11-time", help="Win11 initial wall time (ISO local)")
    parser.add_argument("--xp-machine", help="XP virtual computer ID")
    parser.add_argument("--w11-machine", help="Win11 virtual computer ID")
    parser.add_argument("--auto", action="store_true", help="finish without manual takeover")
    parser.add_argument("--fps", type=int, choices=SUPPORTED_FPS, help="自动拍摄合成帧率，默认 60")
    args = parser.parse_args()
    if args.os == "studio" and not (args.record or args.auto):
        args.preview = True
    if args.preview and args.record:
        parser.error("--preview cannot be combined with --record")
    if args.preview and args.auto:
        parser.error("--preview cannot be combined with --auto")
    if (args.resume_from or args.until) and not args.auto:
        parser.error("检查点重拍使用 --auto")
    if args.auto and not args.actions:
        parser.error("--auto requires --actions")
    # Older command examples used film/tools/studio-*.json.
    if args.actions and not args.actions.exists() and args.actions.resolve().parent == FILM / "tools":
        args.actions = FILM / "stories/studio" / args.actions.name
    actions = json.loads(args.actions.read_text(encoding="utf-8-sig")) if args.actions else []
    unified = args.os not in PAGES
    if args.fps and not (unified and args.auto):
        parser.error("--fps 适用于桌面引擎 --auto 拍摄")
    initial = "xp" if args.os == "xp" else "w11"
    configs=[a["computers"] for a in actions if "computers" in a]
    if len(configs)>1:
        parser.error("只能设置一次 computers")
    computers=configs[0] if configs else {}
    scene = None
    if args.from_point:
        if not unified or computers or args.cast or args.role_dir or any(
                "qqAccounts" in a or "wechatAccounts" in a for a in actions):
            parser.error("拍摄存档已包含角色和账号配置，请只提供后续操作")
        from cast_library import read_scene
        cast,scene=read_scene(args.from_point)
        computers=studio_configs(cast)
    if args.cast:
        if computers:
            parser.error("角色表与 computers 请只选一个")
        computers=studio_configs(read_json(args.cast))
    systems = list(computers) if computers else ([initial] if args.auto else list(SYSTEMS))
    if args.auto and actions and "system" in actions[0]:
        systems = [actions[0]["system"]]
    for step in actions:
        if "system" in step:
            if not unified or step["system"] not in (computers if computers else SYSTEMS):
                parser.error("system 需要指定已配置的电脑名称")
            systems.append(step["system"])
    if not computers and any("connect" in step or "remote" in step or "transfer" in step or step.get("target") in ("task.remote","desktop.remote")
           or step.get("app")=="remote" for step in actions):
        systems.extend(SYSTEMS)
    profiles = [step["qqAccounts"] for step in actions if "qqAccounts" in step]
    if len(profiles)>1:
        parser.error("只能设置一次 qqAccounts")
    qq_accounts = profiles[0] if profiles else {}
    profiles = [step["wechatAccounts"] for step in actions if "wechatAccounts" in step]
    if len(profiles)>1:
        parser.error("只能设置一次 wechatAccounts")
    wechat_accounts = profiles[0] if profiles else {}
    systems.extend(wechat_accounts)
    systems.extend(qq_accounts)
    systems = list(dict.fromkeys(systems))
    if not args.auto and initial == "xp":
        systems.reverse()
    out = FILM / "out/studio" / datetime.now().strftime(args.os + "-%Y%m%d-%H%M%S-%f")
    manual = unified and not args.auto
    if not args.preview and not manual:
        out.mkdir(parents=True)
    size = (scene or {}).get("viewport",dict(width=1280, height=720))
    with sync_playwright() as pw:
        scale = 2 if unified and args.auto and size["width"] <= 1280 and size["height"] <= 720 else 1
        browser = film_browser(pw, scale, headless=args.auto)
        options = (dict(no_viewport=True) if args.preview or manual else
                   dict(viewport=size, record_video_dir=out, record_video_size=size))
        capture = None
        if unified and args.auto:
            # Record from the first action using the same clock as the mixer.
            options = dict(viewport=size, device_scale_factor=scale)
        if unified:
            options.update(color_scheme="dark", locale="zh-CN", service_workers="block")
        ctx = browser.new_context(**options)
        studio = None
        page = ctx.new_page()
        if manual and not actions and not computers:
            remember_notepad(page, FILM / "out/studio/preferences/w11-note.json")
        page.set_default_timeout(25000 if unified else 5000)
        errors = []
        log=[]
        page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
        try:
            if unified:
                studio = Studio(page, systems, shoot=args.auto or bool(actions), demo=manual and not actions and not computers,
                                qq_accounts=qq_accounts, wechat_accounts=wechat_accounts, computers=computers, clocks={"xp":args.xp_time,"w11":args.w11_time},
                                machines={"xp":args.xp_machine,"w11":args.w11_machine},
                                role_directory=args.role_dir,film_copy=scene is not None,
                                away=cast.get("away") if scene else None)
                page.replay_studio=studio
                if "w11" in studio.frames and "theme" not in computers.get("w11",{}) and not computers.get("w11",{}).get("role"):
                    studio.frames["w11"].evaluate("mode=>desktop.theme.set(mode)",args.w11_theme)
            else:
                page.goto(PAGES[args.os].as_uri(),wait_until="domcontentloaded")
                page.wait_for_selector("#files" if args.os == "xp-port" else "body[data-ready]")
            if manual:
                from manual_record import interactive
                print("F9 切换系统，F10 开始或结束录制，F11 全屏。", flush=True)
                install_cursor(page, False)
                if scene:
                    from studio_direction import Director
                    Director(page,studio,log).resume(scene)
                if args.preview:
                    run_actions(page, actions, studio=studio)
                    interactive(page)
                else:
                    interactive(page, start=True, on_start=lambda: run_actions(page, actions, log, studio))
                return
            if args.preview:
                run_actions(page, actions, studio=studio)
                print("桌面预览已就绪，关闭窗口退出。", flush=True)
                page.wait_for_event("close",timeout=0)
                return
            install_cursor(page, True)
            from studio_direction import Director, resume_actions
            director=Director(page,studio,log)
            first_frame=None
            if args.resume_from:
                saved,actions=resume_actions(actions,args.resume_from)
                first_frame=director.resume(saved)
            elif scene:
                first_frame=director.resume(scene)
            if args.until:
                markers=[i for i,a in enumerate(actions) if a.get("checkpoint")==args.until]
                if len(markers)!=1:
                    raise ValueError("缺少或重复结束检查点")
                actions=actions[:markers[0]+1]
            if unified:
                from manual_record import Take
                capture = Take(page,out/"take.mp4",film_scale=scale,fps=args.fps)
                capture.start()
            started=time.monotonic()
            page.wait_for_timeout(400)
            run_actions(page, actions,log,studio,director=director,root_frame=first_frame)
            if args.auto:
                page.wait_for_timeout(700)
            else:
                print("现在可以手动操作。按 F10 结束录制。", flush=True)
                page.wait_for_function("""() => {
                  if(!window.__studioListening){
                    window.__studioListening=true
                    window.addEventListener('keydown',e=>{if(e.key==='F10') window.__studioDone=true},true)
                  }
                  return window.__studioDone
                }""", timeout=0)
            if errors:
                raise RuntimeError(errors)
            if unified:
                log.append(dict(name="end",state=studio.current().evaluate("desktop.snapshot()")))
            elapsed=time.monotonic()-started
        finally:
            if capture:
                capture.stop()
            ctx.close()
            if not args.preview and not manual and not unified:
                video=page.video.path()
                print(video)
            browser.close()
    (out/"take.json").write_text(json.dumps(dict(os=args.os,actions=actions,checks=log),
                                           indent=2,ensure_ascii=False),encoding="utf-8")
    if capture:
        from studio_verify import audit
        audit(capture.path,expected=round(capture.duration,3),require_audio=capture.camera.get("audio",False) or (out/"music.json").exists())
        return
    subprocess.run([str(FILM/"tools/bin/ffmpeg.exe"),"-v","error","-sseof",str(-elapsed),
                    "-i",str(video),"-an","-c:v","libx264","-crf","16",
                    "-pix_fmt","yuv420p","-movflags","+faststart",str(out/"take.mp4")],check=True)


if __name__ == "__main__":
    main()
