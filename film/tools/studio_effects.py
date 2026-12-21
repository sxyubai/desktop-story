"""Build one 48 kHz track from timestamped virtual input, never from the host microphone."""
import json
from io import BytesIO
import random
import wave


def render(events,zero,duration,path):
    import numpy as np
    import audio
    rng=random.Random(141)
    mix=np.zeros(round(duration*audio.SR),np.float32)
    notes={'message':audio.make_qq(),'boot':audio.make_qq('online'),
           'alert':audio.tone(880,.16,.055)+.4*audio.tone(1320,.16,.055)}
    log=[]
    for event in events:
        t=(event["at"]-zero)/1000
        if t<0 or t>=duration:
            continue
        kind=event["kind"]
        if kind=="click":
            sample=rng.choice(audio.MOUSE_BANK)
        elif kind in ("key","heavy"):
            sample=audio.KEY_BANK[rng.choice(audio.LONG if kind=="heavy" else audio.SHORT)]
        else:
            sample=notes[kind]
        i=round(t*audio.SR)
        chunk=sample[:len(mix)-i]
        gain=event["gain"]*(.45 if kind in notes else .7)*rng.uniform(.84,1)
        mix[i:i+len(chunk)]+=chunk*gain
        log.append(dict(event,time=round(t,4)))
    if not log:
        return
    path.write_text(json.dumps(log,ensure_ascii=False,indent=2),encoding="utf8")
    out=BytesIO()
    with wave.open(out,"wb") as w:
        w.setparams((1,2,audio.SR,0,"NONE","not compressed"))
        w.writeframes((np.clip(mix,-.92,.92)*32767).astype("<i2").tobytes())
    return out.getvalue()
