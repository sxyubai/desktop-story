"""Streaming audit of a finished Studio take. No ffprobe or cloud service required."""
import argparse
import json
import re
import subprocess
from pathlib import Path

FFMPEG=Path(__file__).parent/"bin/ffmpeg.exe"


def audit(path,require_audio=False,expected=None):
    import cv2
    import numpy as np
    path=Path(path)
    v=cv2.VideoCapture(str(path))
    fps=v.get(cv2.CAP_PROP_FPS)
    total=round(v.get(cv2.CAP_PROP_FRAME_COUNT))
    if not v.isOpened() or fps<=0 or total<=0:
        raise RuntimeError("录制文件没有可读取的视频流")
    seen=0
    last=None
    frozen=black=None
    flags=[]
    sample=max(1,round(fps/4))
    def flag(kind,start,end,minimum):
        if start is not None and (end-start)/fps>=minimum:
            flags.append(dict(type=kind,start=round(start/fps,2),end=round(end/fps,2)))
    try:
        while v.grab():
            if seen%sample==0:
                ok,image=v.retrieve()
                if not ok:
                    raise RuntimeError(f"视频解码失败，第 {seen} 帧")
                small=cv2.cvtColor(cv2.resize(image,(192,108),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
                if np.mean(small)<6 and np.std(small)<9:
                    if black is None:
                        black=seen
                else:
                    flag("black",black,seen,.45)
                    black=None
                if last is None or cv2.absdiff(small,last).mean()>.08:
                    flag("still",frozen,seen,8)
                    frozen=seen
                last=small
            seen+=1
    finally:
        v.release()
    flag("black",black,seen,.45)
    flag("still",frozen,seen,8)
    duration=seen/fps
    result=subprocess.run([str(FFMPEG),"-hide_banner","-nostats","-i",str(path),"-vn","-af","volumedetect",
                           "-f","null","-"],capture_output=True)
    data=result.stderr.decode("utf8",errors="replace")
    peak=re.search(r"max_volume:\s*(-?[\d.]+) dB",data)
    audio=bool(peak) and not result.returncode
    audio_time=re.findall(r"time=(\d+):(\d+):(\d+\.\d+)",data)
    seconds=sum(float(x)*s for x,s in zip(audio_time[-1],(3600,60,1))) if audio_time else None
    issues=[]
    if abs(seen-total)>1:
        issues.append("视频帧数与媒体信息不符")
    if expected is not None and abs(duration-expected)>.12:
        issues.append("画面时长与时间轴不符")
    if require_audio and (not audio or float(peak[1])<-85):
        issues.append("缺少可听音轨")
    if audio and seconds is not None and abs(duration-seconds)>.16:
        issues.append("音视频时长不匹配")
    if audio and float(peak[1])>=0:
        flags.append({"type":"audio_peak"})
    report=dict(video=path.name,width=image.shape[1],height=image.shape[0],fps=fps,frames=seen,
                duration=round(duration,3),expected=expected,audio=audio,audioDuration=seconds,
                peakDB=float(peak[1]) if audio else None,review=flags,errors=issues)
    path.with_suffix(".audit.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf8")
    print(f"核验 {seen} 帧 / {duration:.2f}s / 音频 {audio} / 复查 {len(flags)} 处",flush=True)
    if issues:
        raise RuntimeError(issues)
    return report


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("video",type=Path)
    parser.add_argument("--audio",action="store_true")
    args=parser.parse_args()
    audit(args.video,args.audio)
