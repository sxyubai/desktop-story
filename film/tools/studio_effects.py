"""Build one 48 kHz track from timestamped virtual input, never from the host microphone."""
import json
from io import BytesIO
import random
import wave
import xp_audio


def mouse_parts(pcm, rate):
    """Separate the two transients of a mouse_keys sample at the quiet gap."""
    import numpy as np
    ms = rate // 1000
    # The project bank was recorded with the two onsets 30–66 ms apart.
    start = 24 * ms
    tail = abs(pcm[start:])
    edge = start + int(np.argmax(tail > tail.max() * .19))
    down = pcm[:start].copy()
    down[-3*ms:] *= np.linspace(1, 0, 3*ms)
    up = pcm[edge-3*ms:].copy()
    up[:2*ms] *= np.linspace(0, 1, 2*ms)
    return down, up


def render(events,zero,duration,path):
    import numpy as np
    import audio
    rng=random.Random(141)
    mix=np.zeros(round(duration*audio.SR),np.float32)
    notes={'message':audio.make_qq(),'boot':audio.make_qq('online'),
           'alert':audio.tone(880,.16,.055)+.4*audio.tone(1320,.16,.055)}
    log=[]
    bank={}
    def load(name):
        if name not in bank:
            source=xp_audio.path(name)
            if not source or not source.is_file():
                raise ValueError("缺少 XP 声音素材 "+str(name))
            bank[name]=audio._load_wav(str(source))
        return bank[name]
    events=sorted(events,key=lambda e:e["at"])
    ends={}
    fan_stop={}
    for j in range(len(events)-1,-1,-1):
        event=events[j]
        if event.get("xp") and event["kind"]=="fan":
            device=event["system"]
            fan_stop[j]=ends.get(device,len(mix))
            ends[device]=min(len(mix),round((event["at"]-zero)*audio.SR/1000))
    used_fan=False
    for j,event in enumerate(events):
        t=(event["at"]-zero)/1000
        if t<0 or t>=duration:
            continue
        kind=event["kind"]
        if event.get("xp"):
            i=round((t+event.get("delay",0))*audio.SR)
            gain=event["gain"]
            log.append(dict(event,time=round(t,4)))
            if not gain:
                continue
            sample=load(event["sample"])
            if kind=="fan":
                used_fan=True
                start=round(event.get("offset",0)*audio.SR)%len(sample)
                end=fan_stop[j]
                fade=min((end-i)//2,960)
                while i<end:
                    count=min(len(sample)-start,end-i)
                    part=sample[start:start+count]*gain
                    if fade:
                        left=i-round(t*audio.SR)
                        right=end-i-count
                        if left<fade:
                            part*=np.clip((np.arange(count)+left)/fade,0,1)
                        if right<fade:
                            part*=np.clip((np.arange(count)[::-1]+right)/fade,0,1)
                    mix[i:i+count]+=part
                    start=0
                    i+=count
            elif i<len(mix):
                if event.get("pair"):
                    offset=round(event["offset"]*audio.SR)
                    sample=sample[offset:offset+round(event["duration"]*audio.SR)]
                chunk=sample[:len(mix)-i]
                mix[i:i+len(chunk)]+=chunk*gain
            continue
        if event.get("pair") and kind in ("click","release"):
            pair=event["pair"]
            index=(pair-1)%len(audio.MOUSE_BANK)
            down,up=mouse_parts(audio.MOUSE_BANK[index],audio.SR)
            sample=up if kind=="release" else down
            # Playwright's tap may last only 2 ms. Keep it sounding like a
            # single normal mechanical click. Drags keep their exact timing.
            delay=max(0,.056-event["held"]/1000) if kind=="release" else 0
            event=dict(event,sample=f"m_{index:02d}",delay=delay)
        elif kind=="click":
            sample=rng.choice(audio.MOUSE_BANK)
        elif kind in ("key","heavy"):
            sample=audio.KEY_BANK[rng.choice(audio.LONG if kind=="heavy" else audio.SHORT)]
        else:
            sample=notes[kind]
        i=round((t+event.get("delay",0))*audio.SR)
        if i>=len(mix):
            continue
        chunk=sample[:len(mix)-i]
        gain=event["gain"]*(.45 if kind in notes else .7)*rng.uniform(.84,1)
        mix[i:i+len(chunk)]+=chunk*gain
        log.append(dict(event,time=round(t,4)))
    if not log:
        return
    if used_fan:
        path.with_name("XP声音署名.txt").write_text(xp_audio.CREDIT,encoding="utf8")
    path.write_text(json.dumps(log,ensure_ascii=False,indent=2),encoding="utf8")
    out=BytesIO()
    with wave.open(out,"wb") as w:
        w.setparams((1,2,audio.SR,0,"NONE","not compressed"))
        w.writeframes((np.clip(mix,-.92,.92)*32767).astype("<i2").tobytes())
    return out.getvalue()
