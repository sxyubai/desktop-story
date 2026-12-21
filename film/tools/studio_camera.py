"""Frame-based camera edits over the composited Studio capture, including its cursor."""
from pathlib import Path
import argparse
import json
import math
import subprocess
from tempfile import TemporaryDirectory
import time

FFMPEG = Path(__file__).resolve().parent / "bin/ffmpeg.exe"


def crop(center, zoom):
    if not math.isfinite(zoom) or not 1 <= zoom <= 6:
        raise ValueError("zoom 需在 1 到 6 之间")
    side = 1 / zoom
    return [max(0, min(1-side, c-side/2)) for c in center] + [side]


def pose(keys, frame):
    for key in reversed(keys):
        if key["frame"] <= frame:
            length = key["frames"]
            if not length or frame >= key["frame"] + length:
                return key["to"]
            u = (frame-key["frame"]) / length
            ease = u**3 * (10 + u*(-15 + 6*u))
            return [a+(b-a)*ease for a,b in zip(key["from"],key["to"])]
    return [0,0,1]


def subject(page, studio, frame, action):
    """Resolve the subject once. A moving mouse or a new message cannot move the camera."""
    w,h = page.evaluate("[innerWidth,innerHeight]")
    if "point" in action:
        x,y = action["point"]
    elif "target" in action or "label" in action:
        target = action.get("target","")
        story = next((f for f in frame.child_frames if f.name=="story"),None)
        root = story if story and (action.get("story") or target.split(".")[0] in
                                   {"qq","chat","gpt","scan","shop"}) else frame
        if "label" in action:
            locator = root.get_by_text(action["label"],exact=True).filter(visible=True)
        else:
            locator = root.locator('[data-control='+json.dumps(target,ensure_ascii=False)+']:visible')
        item = locator.nth(action.get("index",0))
        item.wait_for(state="visible",timeout=3500)
        x,y = item.evaluate("""el=>{
          const r=el.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2
          if(!el.contains(document.elementFromPoint(cx,cy)))throw Error('镜头目标被遮挡')
          if(window.name!=='story')return [cx,cy]
          const box=frameElement.getBoundingClientRect()
          if(parent.document.elementFromPoint(cx+box.x,cy+box.y)!==frameElement)throw Error('剧情窗口被遮挡')
          return [cx+box.x,cy+box.y]
        }""")
        if frame!=studio.current():
            remote=page.evaluate("studio.remote")
            if not remote:
                raise ValueError("远程窗口不可见")
            x,y = remote["left"]+x*remote["scale"],remote["top"]+y*remote["scale"]
        if not page.evaluate("([x,y,id])=>document.elementFromPoint(x,y)===systems.get(id)",[x,y,frame.name]):
            raise ValueError("镜头目标被其他窗口遮挡")
    else:
        x,y=w/2,h/2
    dx,dy=action.get("offset",[0,0])
    return [(x+dx)/w,(y+dy)/h]


def auto_frame(page,studio,frame,settings,x,y,width,height):
    take=getattr(page,"active_take",None)
    if not take:
        raise ValueError("自动跟拍需要录制")
    w,h=take.camera["output"]
    zoom=min(settings.get("zoom",1.5),max(1,w/(width+128)),max(1,h/(height+100)))
    plan=take.camera
    left,top,size=pose(plan["keys"],round((time.monotonic()-take.start_time)*plan["fps"]))
    # Keep the shot still if the subject is already in its safe reading area.
    if size<1 and left+size*.18<x/w<left+size*.82 and top+size*.2<y/h<top+size*.8:
        return
    cue(page,studio,frame,dict(camera="move",point=[x,y],zoom=zoom,offset=settings.get("offset",[0,0]),
                                duration=settings.get("duration",.65),waitForMove=False))


def cue(page,studio,frame,action):
    take=getattr(page,"active_take",None)
    if not take:
        raise ValueError("镜头动作需用 --auto 或 --record 启动")
    kind=action["camera"]
    plan=take.camera
    fps=plan["fps"]
    def now():
        return round((time.monotonic()-take.start_time)*fps)
    if kind=="follow":
        duration=float(action.get("duration",2))
        if not 0<duration<=3600:
            raise ValueError("跟随时长需在 0 到 3600 秒之间")
        end=time.monotonic()+duration
        while time.monotonic()<end:
            cue(page,studio,frame,dict(action,camera="move",duration=.28,waitForMove=False))
            page.wait_for_timeout(min(200,max(0,1000*(end-time.monotonic()))))
        return
    if kind in ("skip","resume"):
        if kind=="skip":
            if take.skip_start is not None:
                raise ValueError("重复开始跳切")
            take.skip_start=now()
        else:
            if take.skip_start is None:
                raise ValueError("缺少跳切起点")
            take.checkpoint()
            if now()>take.skip_start:
                plan["omit"].append([take.skip_start,now()])
            take.skip_start=None
        return
    if kind not in ("cut","move","wide","hold"):
        raise ValueError("未知镜头 "+kind)
    center=subject(page,studio,frame,action)
    start=now()
    before=pose(plan["keys"],start)
    frames=round(float(action.get("duration",1.2))*fps) if kind=="move" else 0
    if frames<0:
        raise ValueError("移动时长不能为负")
    after=before if kind=="hold" else crop(center,1 if kind=="wide" else action.get("zoom",1))
    plan["keys"].append(dict(frame=start,frames=frames,**{"from":before,"to":after},cue=action))
    if frames and action.get("waitForMove",True):
        page.wait_for_timeout(frames*1000/fps)


def spans(omit,total):
    start=0
    for a,b in omit:
        if not start<=a<b<=total:
            raise ValueError("跳切区间超出范围或重叠")
        if start<a:
            yield start,a
        start=b
    if start<total:
        yield start,total


def render(folder):
    import cv2
    import numpy as np
    cv2.setNumThreads(3)
    plan=json.loads((folder/"camera.json").read_text(encoding="utf8"))
    fps=plan["fps"]
    src=folder/"wide.mp4"
    cap=cv2.VideoCapture(str(src))
    total=round(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    keep=list(spans(plan["omit"],total))
    if not keep:
        raise ValueError("无可用画面")
    w,h=plan["output"]
    with TemporaryDirectory(dir=folder) as temp:
        out=Path(temp)/"take.mp4"
        cmd=[str(FFMPEG),"-v","error","-f","rawvideo","-pix_fmt","bgr24","-s",f"{w}x{h}",
             "-r",str(fps),"-i","pipe:0","-i",str(src),"-map","0:v"]
        if plan["audio"] and plan["omit"]:
            # Boundaries are multiples of 1920 samples at 48 kHz and 25 fps.
            cuts=[f"[1:a]atrim=start_sample={a*48000//fps}:end_sample={b*48000//fps},asetpts=PTS-STARTPTS[a{i}]"
                  for i,(a,b) in enumerate(keep)]
            cuts.append("".join(f"[a{i}]" for i in range(len(keep)))+f"concat=n={len(keep)}:v=0:a=1[m]")
            cmd+=["-filter_complex",";".join(cuts),"-map","[m]","-c:a","aac","-b:a","192k"]
        elif plan["audio"]:
            cmd+=["-map","1:a","-c:a","copy"]
        cmd+=["-c:v","libx264","-preset","veryfast","-threads","4","-crf","15","-pix_fmt","yuv420p","-movflags","+faststart",str(out)]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
            try:
                n=0
                for a,b in keep:
                    while n<a:
                        cap.grab()
                        n+=1
                    while n<b:
                        ok,img=cap.read()
                        if not ok:
                            raise RuntimeError(f"读取第 {n} 帧失败")
                        x,y,s=pose(plan["keys"],n)
                        ih,iw=img.shape[:2]
                        if s==1:
                            if (iw,ih)!=(w,h):
                                img=cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA)
                        else:
                            # Fractional coordinates avoid one-pixel jumps on slow zooms.
                            sx,sy=s*iw/w,s*ih/h
                            transform=np.array([[sx,0,x*iw+(sx-1)/2],[0,sy,y*ih+(sy-1)/2]])
                            img=cv2.warpAffine(img,transform,(w,h),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,
                                               borderMode=cv2.BORDER_REPLICATE)
                        enc.stdin.write(img.tobytes())
                        n+=1
            finally:
                cap.release()
                enc.stdin.close()
        if enc.returncode:
            raise RuntimeError("镜头合成失败")
        out.replace(folder/"take.mp4")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("folder",type=Path)
    render(parser.parse_args().folder)
