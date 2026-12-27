"""Measure an opaque reference and candidate screenshot without resizing."""
import argparse, json
from PIL import Image, ImageChops
def measure(a,b,box=None,tolerance=0):
    if a.size!=b.size: raise ValueError("Different image dimensions")
    if not 0<=tolerance<=255: raise ValueError("Invalid tolerance")
    x,y,r,s=box or (0,0,*a.size)
    if not (0<=x<r<=a.width and 0<=y<s<=a.height): raise ValueError("Invalid region")
    def region(im):
        tile=im.crop((x,y,r,s)).convert("RGBA")
        if tile.getchannel("A").getextrema()[0]!=255: raise ValueError("Opaque screenshots required")
        return tile.convert("RGB")
    red,green,blue=ImageChops.difference(region(a),region(b)).split()
    delta=ImageChops.lighter(red,ImageChops.lighter(green,blue))
    mask=delta.point(lambda v:255 if v>tolerance else 0)
    count=mask.histogram()[255]
    bounds=mask.getbbox()
    return dict(region=[x,y,r,s],tolerance=tolerance,max_delta=delta.getextrema()[1],
                changed=count,fraction=count/(delta.width*delta.height),
                bounds=[i+j for i,j in zip(bounds,(x,y,x,y))] if bounds else None)
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("reference")
    parser.add_argument("candidate")
    parser.add_argument("--box",nargs=4,type=int)
    parser.add_argument("--tolerance",type=int,default=0)
    args=parser.parse_args()
    with Image.open(args.reference) as a, Image.open(args.candidate) as b:
        print(json.dumps(measure(a,b,args.box,args.tolerance)))
