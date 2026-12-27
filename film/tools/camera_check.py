"""Geometry and cut-list checks. Optionally verify a recorded studio-camera take."""
import json
import math
from pathlib import Path
import sys
import subprocess

from studio_camera import crop, pose, spans, FFMPEG


def check_geometry():
    full = crop([.15,.5],1)
    corner = crop([0,1],2)
    assert full == [0,0,1] and corner == [0,.5,.5]
    keys = [{"frame":10,"frames":0,"from":full,"to":corner},
            {"frame":20,"frames":30,"from":corner,"to":full}]
    assert pose(keys,9)==full and pose(keys,10)==pose(keys,19)==corner
    assert pose(keys,35)==[0,.25,.75] and pose(keys,50)==full
    for i in range(20,50):
        x,y,s=pose(keys,i)
        assert 0<=x<=1-s+1e-8 and 0<=y<=1-s+1e-8
        assert s<=pose(keys,i+1)[2]
    # Previous sessions keep their midpoint while new moves balance magnification.
    for a,b in [(corner,full),(full,corner),(corner,[.42,.24,.5]),(full,[.16,.28,1/6])]:
        step=120
        lens=[{"frame":0,"frames":step,"from":a,"to":b,"curve":"balanced"}]
        path=[pose(lens,i) for i in range(step+1)]
        assert path[0]==a and path[-1]==b
        for i,(x,y,s) in enumerate(path):
            assert 0<=x<=1-s+1e-9 and 0<=y<=1-s+1e-9
            assert math.isclose(s*path[-i-1][2],a[2]*b[2],abs_tol=1e-10)
        assert abs(path[0][2]-path[1][2])<.00002
    assert list(spans([[0,2],[4,6],[9,10]],10))==[(2,4),(6,9)]
    try:
        list(spans([[1,4],[2,5]],8))
    except ValueError:
        pass
    else:
        raise AssertionError("overlapping cuts")
    print("camera geometry PASS")


def check_take(folder):
    import cv2
    import numpy as np
    plan=json.loads((folder/"camera.json").read_text())
    src=cv2.VideoCapture(str(folder/"wide.mp4"))
    edit=cv2.VideoCapture(str(folder/"take.mp4"))
    fps=plan["fps"]
    total=int(src.get(cv2.CAP_PROP_FRAME_COUNT))
    frames=int(edit.get(cv2.CAP_PROP_FRAME_COUNT))
    keep=list(spans(plan["omit"],total))
    assert frames==sum(b-a for a,b in keep)
    assert edit.get(cv2.CAP_PROP_FPS)==fps
    assert [edit.get(3),edit.get(4)]==plan["output"]
    src.release()
    edit.release()
    def pcm(name):
        raw=subprocess.check_output([str(FFMPEG),"-v","error","-i",str(folder/name),
             "-map","0:a","-ac","1","-ar","48000","-f","f32le","-"])
        return np.frombuffer(raw,np.float32)
    if plan["audio"]:
        wide=pcm("wide.mp4")
        sound=pcm("take.mp4")
        expected=np.concatenate([wide[a*48000//fps:b*48000//fps] for a,b in keep])
        n=min(len(sound),len(expected))
        assert abs(len(sound)-frames*48000/fps)<1920
        corr=np.corrcoef(expected[:n],sound[:n])[0,1]
        print("audio correlation",round(corr,5))
        assert corr>.98
    print("camera take PASS",total,frames)


if __name__=="__main__":
    check_geometry()
    if len(sys.argv)>1:
        check_take(Path(sys.argv[1]))
