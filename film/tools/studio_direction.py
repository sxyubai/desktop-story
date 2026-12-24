"""Opt-in actor profiles, event scheduling and portable camera checkpoints."""
import json
import random
import time
from pathlib import Path

BASE = dict(speed=1.0, hesitation=0, correction=0, keyMs=94, jitter=0)
ACTORS = {"default": BASE,
          "careful": dict(speed=.84,hesitation=185,correction=4,keyMs=111,jitter=.19),
          "quick": dict(speed=1.35,hesitation=20,correction=6,keyMs=62,jitter=.23)}


class Director:
    def __init__(self,page,studio,log):
        self.page,self.studio,self.log=page,studio,log
        self.scheduled=set()
        self.sound=0
        self.actor({})

    def actor(self,settings):
        values=dict(settings)
        self.rng=random.Random(values.pop("seed",0))
        self.options={**ACTORS[values.pop("style","default")],**values}
        for k,maximum in dict(speed=8,hesitation=5000,correction=60,keyMs=3000,jitter=.9).items():
            value=self.options[k]
            if not isinstance(value,(int,float)) or not 0<=value<=maximum or k=="speed" and value==0:
                raise ValueError(f"无效的人物参数 {k}")
        if set(self.options)!=set(BASE):
            raise ValueError(f"未知人物参数 {set(self.options)-set(BASE)}")

    def motion(self,plan):
        o=self.options
        plan["ms"]/=o["speed"]
        plan["settle"]+=o["hesitation"]*self.rng.uniform(.4,1.1)
        if o["correction"]:
            offset=self.rng.uniform(.55,1)*o["correction"]
            plan["repair"]=[offset*self.rng.choice([-1,1]),self.rng.uniform(-offset,offset)]
        return plan

    def pause(self,ms=None):
        offset=self.options["jitter"]
        delay=self.options["keyMs"] if ms is None else ms
        self.page.wait_for_timeout(delay*(1+self.rng.uniform(-offset,offset)))

    def sound_level(self,level):
        self.sound=level
        for f in self.studio.frames.values():
            f.evaluate("v=>desktop.director.sound(v)",level)

    def cue(self,frame,kind):
        if kind not in {"heavy","click","key","alert","boot","message"}:
            raise ValueError("未知音效 "+kind)
        frame.evaluate("k=>desktop.director.fx(k)",kind)

    def schedule(self,items,frame):
        for item in items:
            f=self.studio.frames.get(item.get("machine"),frame)
            if "machine" in item and item["machine"] not in self.studio.frames:
                raise ValueError("并发事件指定了未知电脑")
            f.evaluate("v=>desktop.director.schedule(v)",item)
            self.scheduled.add(f)

    def join(self,timeout=30000):
        for f in self.scheduled:
            f.wait_for_function("!desktop.director.status().pending",timeout=timeout)
            errors=f.evaluate("desktop.director.status().errors")
            if errors:
                raise RuntimeError(errors)
        self.scheduled.clear()

    def type_text(self,frame,steps):
        keys=self.sound or frame.evaluate("!!window.desktop?.xpSound?.state().input")
        for step in steps if isinstance(steps,list) else [steps]:
            if isinstance(step,str):
                for char in step:
                    if keys:
                        self.cue(frame,"heavy" if char.isspace() else "key")
                    self.page.keyboard.insert_text(char)
                    self.pause()
            elif "backspace" in step:
                for _ in range(step["backspace"]):
                    self.page.keyboard.press("Backspace")
                    self.pause()
            elif "pause" in step:
                self.page.wait_for_timeout(step["pause"])
            else:
                raise ValueError("无效的输入步骤")

    def compose(self,frame,action):
        text=action.get("prefix","")
        target=action["target"]
        classic=self.studio.config[frame.name]["os"]=="xp"
        for group in action["compose"]:
            exact=isinstance(group,dict)
            if not exact:
                py,*options=group
                group=dict(py=py,options=options)
            options=group["options"]
            if not options or not all(isinstance(v,str) for v in options):
                raise ValueError("候选项必须是字符串")
            pick=group.get("pick",1)
            if not isinstance(pick,int) or not 1<=pick<=len(options):
                raise ValueError("候选序号从 1 开始")
            silent=group.get("silent",False)
            def display(py,candidates,highlight=None,key=None):
                frame.evaluate("""a=>{
                  if(a.key)desktop.director.fx(a.key)
                  desktop.director.compose(a)
                }""",dict(target=target,text=text,py=py,options=candidates,highlight=highlight,
                           exact=exact,key=key if not silent else None))
            typed=""
            for ch in group.get("keys",group.get("py","")):
                if ch=="\b":
                    typed=typed[:-1]
                else:
                    typed+=ch
                # Until a syllable is complete, the modern IME can suggest the
                # typed prefix. Do not reveal the scripted reply on the first key.
                candidates=options if exact or typed==group.get("py") or classic else []
                display(typed,candidates,1 if exact else None,"heavy" if ch=="\b" else "key")
                self.pause()
            py=group.get("py",typed)
            if py!=typed:
                display(py,options,1)
            for change in group.get("updates",[]):
                self.page.wait_for_timeout(change.get("after",100))
                options=change.get("options",options)
                py=change.get("py",py)
                display(py,options,change.get("highlight",1),None if change.get("silent",True) else "key")
            if not 1<=pick<=len(options):
                raise ValueError("候选更新后的序号越界")
            if py:
                if exact:
                    display(py,options,pick)
                self.pause(group.get("hold",130))
            text+=group.get("commit",options[pick-1])
            display("",[],key="heavy")
            self.pause(group.get("settle",120))

    def snapshot(self,root=None,at=0):
        """Capture exactly the same live state for script checkpoints and manual shoot points."""
        self.join()
        with self.studio.hold_delivery():
            return self._snapshot(root,at)

    def _snapshot(self,root,at):
        if self.page.evaluate("studio.transit.remotePending()"):
            raise ValueError("请先等待远程拖放或剪贴板传输完成，或断开共享")
        data=dict(version=1,active=self.studio.current().name,root=(root or self.studio.current()).name,at=at,actor=self.options,
                  random=self.rng.getstate(),sound=self.sound,pointer=getattr(self.page,"_studio_pointer",None),
                  computers={},shared=self.page.evaluate("studio.sharing()"))
        for key,frame in self.studio.frames.items():
            data["computers"][key]=frame.evaluate("""()=>{
              const layout=desktop.saveLayout(),machine=desktop.machine.state()
              if(machine.fault||document.querySelector('[data-picker],dialog[open]'))
                throw Error('请先处理异常或关闭弹窗再保存检查点')
              const viewers={}
              for(const [id,app] of Object.entries(desktop.viewerSessions||{}))viewers[id]=app.save()
              const unsupported=layout.native.find(w=>!['files','note'].includes(w.app))
              if(unsupported)throw Error('检查点暂不支持该原生窗口 '+unsupported.app)
              return {layout,snapshot:desktop.session.save(),remote:desktop.remote?.state(),
                  viewers,files:desktop.explorer().map(v=>v.path),note:desktop.snapshot().note,
                  noteDocument:layout.native.some(w=>w.app==='note')?desktop.notepad?.snapshot():null,
                  power:desktop.machine.power(),network:machine.network,selected:document.activeElement?.dataset.control||
                    (document.activeElement?.name==='story'?document.activeElement.contentDocument?.activeElement?.dataset.control:null)}
            }""")
        links=self.page.evaluate("Object.fromEntries([...systems.keys()].map(n=>[n,studio.linkEnabled(n)]))")
        data["transfers"]=self.page.evaluate("studio.transit.snapshot()")
        for key,info in data["computers"].items():
            info["network"]["online"]=links[key]
        data["viewport"]=getattr(self.page,"workbench_size",None) or self.page.evaluate("({width:innerWidth,height:innerHeight})")
        return data

    def checkpoint(self,name,root,at):
        if not name.isidentifier() or len(name)>64:
            raise ValueError("检查点需要有效名称")
        take=getattr(self.page,"active_take",None)
        if not take:
            raise ValueError("检查点需要开启录制")
        directory=take.path.parent/"checkpoints"
        directory.mkdir(exist_ok=True)
        path=directory/(name+".json")
        if path.exists():
            raise ValueError("检查点重名")
        data=self.snapshot(root,at)
        take.checkpoint()
        data["frame"]=round((time.monotonic()-take.start_time)*take.camera["fps"])
        tmp=path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf8")
        tmp.replace(path)
        if self.log is not None:
            self.log.append(dict(name="checkpoint",slot=name,frame=data["frame"]))

    def resume(self,data,*,hold_power=False):
        if data["version"]!=1 or set(data["computers"])!=set(self.studio.frames):
            raise ValueError("检查点与当前电脑列表不匹配")
        with self.studio.hold_delivery():
            self.page.evaluate("studio.transit.reset()")
            self._resume(data,hold_power)

    def _resume(self,data,hold_power):
        self.actor(data["actor"])
        version,keys,extra=data["random"]
        self.rng.setstate((version,tuple(keys),extra))
        self.sound_level(data["sound"])
        for name,info in data["computers"].items():
            f=self.studio.select(name)
            f.evaluate("desktop.machine.restorePower({phase:'desktop'})")
            f.evaluate("s=>desktop.session.load(s)",info["snapshot"])
            self.studio.network(name,{k:info["network"][k] for k in ("online","latency","kbps")})
            if info.get("remote"):
                f.evaluate("t=>desktop.remote.select(t)",info["remote"]["target"])
            for key,value in info.get("viewers",{}).items():
                if value:
                    f.evaluate("([k,v])=>desktop.viewerSessions[k].restore(v)",[key,value])
            layout=info["layout"]
            for win in reversed(layout["native"]):
                if win["app"]=="files":
                    f.evaluate("path=>desktop.reopenExplorer(path)",info["files"][0])
                    f.wait_for_function("desktop.explorer().length>0")
                elif win["app"]=="note":
                    if info.get("noteDocument"):
                        f.evaluate("doc=>desktop.notepad.restore(doc)", info["noteDocument"])
                    else:
                        f.evaluate("desktop.icons.get('desktop.note').launch()")
                    f.wait_for_function("desktop.snapshot().controls.includes('note.input')")
                    if info.get("note") and not info.get("noteDocument"):
                        f.locator('[data-control="note.input"]:visible').first.click()
                        self.page.keyboard.press("Control+a")
                        self.page.keyboard.insert_text(info["note"])
                self.page.wait_for_timeout(320)
                if win.get("full"):
                    f.locator(f'[data-control="{win["app"]}.max"]:visible').first.click()
                    self.page.wait_for_timeout(250)
            f.evaluate("s=>desktop.restoreLayout(desktop.rebindNative(s))",layout)
            if info.get("selected"):
                f.evaluate("""id=>{
                    const selector='[data-control="'+CSS.escape(id)+'"]'
                    const main=document.querySelector(selector),story=document.querySelector('iframe[name=story]')?.contentDocument
                    const el=main||story?.querySelector(selector)
                    if(!main&&el?.isContentEditable)el.click()
                    el?.focus({preventScroll:true})
                }""",info["selected"])
        for name,info in data["computers"].items():
            if "power" in info:
                self.studio.frames[name].evaluate("([s,hold])=>desktop.machine.restorePower(s,hold)",[info["power"],hold_power])
        self.studio.select(data["active"])
        if data.get("transfers"):
            self.page.evaluate("rows=>studio.transit.restore(rows)",data["transfers"])
        if data["shared"]:
            self.page.wait_for_function("!!studio.remote",timeout=4000)
            self.page.evaluate("studio.shareRemote(true)")
        if data.get("pointer"):
            self.page._studio_pointer=data["pointer"]
            self.page.mouse.move(*data["pointer"])
        self.page.wait_for_timeout(220)
        return self.studio.frames[data["root"]]


def resume_actions(actions,path):
    data=json.loads(Path(path).read_text(encoding="utf8"))
    matches=[i for i,a in enumerate(actions) if a.get("checkpoint")==Path(path).stem]
    if len(matches)!=1:
        raise ValueError("剧本里需要有且只有一个对应检查点")
    steps=actions[matches[0]+1:]
    return data,[dict(step,at=max(0,step["at"]-data["at"])) if "at" in step else step for step in steps]
