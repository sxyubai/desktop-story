"""Batch RGB comparisons. Explicit same-origin rectangles permit unequal windows."""
from pathlib import Path
import sys,json
from PIL import Image
from compare import measure
def run(path):
    jobs=json.loads(path.read_text(encoding="utf-8-sig"))
    if not jobs:raise ValueError("No jobs")
    rows=[]
    for job in jobs:
        with Image.open(path.parent/job["ref"]) as a,Image.open(path.parent/job["actual"]) as b:
            dims=[a.size,b.size]
            if "box" in job:
                x,y,r,s=job["box"]
                if not (0<=x<r<=min(a.width,b.width) and 0<=y<s<=min(a.height,b.height)):
                    raise ValueError("Box outside shared area")
                data=measure(a.crop(job["box"]),b.crop(job["box"]),tolerance=job["tolerance"])
                data["region"]=job["box"]
                if data["bounds"]: data["bounds"]=[v+d for v,d in zip(data["bounds"],[x,y,x,y])]
            else:
                data=measure(a,b,tolerance=job["tolerance"])
            rows.append(dict(name=job["name"],dimensions=dims,tolerance=job["tolerance"],**{k:v for k,v in data.items() if k!="tolerance"}))
    return rows
if __name__=="__main__":print(json.dumps(run(Path(sys.argv[1])),ensure_ascii=False,indent=2))
