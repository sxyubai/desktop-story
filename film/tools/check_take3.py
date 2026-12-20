from pathlib import Path
import numpy as np, cv2,subprocess,sys
from PIL import Image
import take3
out=take3.out
v=cv2.VideoCapture(str(out/'YouThere-60.mp4'))
assert (v.get(3),v.get(4),v.get(5),v.get(7))==(1920,1080,25,1500)
idx=[100,164,180,260,413,521,561,785,836,868,940,1060,1324,1337,1353,1426]
sheet=Image.new('RGB',(1440,1620))
changes=[];errors=[];prev=None
for i in range(1500):
 ok,frame=v.read()
 assert ok and frame.shape==(1080,1920,3)
 small=cv2.resize(frame,(320,180),interpolation=cv2.INTER_AREA)
 ref=cv2.imdecode(np.frombuffer((take3.frames/f'{i:04}.jpg').read_bytes(),np.uint8),cv2.IMREAD_REDUCED_COLOR_4)
 diff=cv2.absdiff(small,cv2.resize(ref,(320,180),interpolation=cv2.INTER_AREA)).mean()
 errors.append(diff)
 if prev is not None:changes.append((cv2.absdiff(prev,small).mean(),i))
 prev=small
 if i in idx:
  pos=idx.index(i)
  rgb=Image.fromarray(cv2.cvtColor(frame,cv2.COLOR_BGR2RGB))
  sheet.paste(rgb.resize((480,270),1),(pos%3*480,pos//3*270))
  if i in (413,785,1337,1426):rgb.save(out/f'still-{i}.png')
assert not v.read()[0] and prev.mean()<3
sheet.save(out/'decoded.jpg',quality=92)
a=np.frombuffer(subprocess.check_output([take3.ff,'-loglevel','error','-i',str(out/'YouThere-60.mp4'),'-vn','-ac','1','-ar','48000','-f','f32le','-']),np.float32)
assert 60<=a.size/48000<60.04 and np.abs(a).max()<1
print('frames=1500, audio seconds',a.size/48000,'peak',abs(a).max(),'max avg image delta',max(errors))
print('largest cuts',[(round(float(d),2),i) for d,i in sorted(changes,reverse=True)[:12]])
print('block boundaries',[(round(float(d),2),i) for d,i in changes if i%75==0])

