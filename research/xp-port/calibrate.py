"""Findlater & Zhang (ASSETS 2020), CC BY 4.0. Aggregate only, no identity data.
https://github.com/leahkf/mouseandtouchinput/tree/376fbd0640d99f1ae89d6384a42d51966e4a04f5
First 24 DESKTOP Pointing BlockIndex=1 files in the recursive Git tree.
"""
import json
import tempfile
from pathlib import Path
import numpy as np

folder = Path(tempfile.gettempdir()) / 'xgram-motion'
rows = []
files = sorted(folder.glob('*DeviceType=DESKTOP*Pointing_BlockIndex=1*.json'))
for file in files:
    for trial in json.loads(file.read_bytes())['trials']:
        if not trial['success'] or trial['errors'] or trial['isOutlier']:
            continue
        start = next((e['t'] for e in trial['taskEvents'] if e['e']=='startAreaActive'), None)
        if start is None:
            continue
        events = [e for e in trial['mouseEvents'] if start <= e['t'] <= trial['endTime']]
        down = next((e for e in events if e['e']=='mousedown'), None)
        if down is None:
            continue
        points = np.array([(e['t'],e['p']['X'],e['p']['Y']) for e in events
                           if e['e']=='mousemove' and e['t']<=down['t']], dtype=float)
        if len(points)<8:
            continue
        duration = points[-1,0]-points[0,0]
        if not 100 <= duration <= 1500:
            continue
        pos = points[:,1:]-points[0,1:]
        dx,dy = pos[-1]
        d = np.hypot(dx,dy)
        if d<50 or np.linalg.norm(np.diff(pos,axis=0),axis=1).sum()>1.4*d:
            continue
        times = (points[:,0]-points[0,0])/duration
        along = np.interp(np.linspace(0,1,11),times,pos@[dx,dy]/d**2)
        bend = np.interp(.5,times,pos@[-dy,dx]/d**2)
        rows.append([trial['target']['amplitude'],trial['target']['width'],duration,
                     down['t']-points[-1,0],abs(bend),*along])
a=np.array(rows)
print(len(files),len(a),np.median(a,axis=0).round(3))
for pair in np.unique(a[:,:2],axis=0):
    group=a[(a[:,:2]==pair).all(axis=1)]
    print(pair,len(group),np.median(group[:,2:5],axis=0).round(3))
