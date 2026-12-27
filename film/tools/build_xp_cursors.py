"""Convert the fixed XP 32x32, indexed CUR/ANI pack for Chromium preview and capture."""
import base64
from io import BytesIO
import json
from pathlib import Path
from struct import unpack_from

from PIL import Image

FILES = {
    "default": "arrow_m.cur", "text": "beam_m.cur", "help": "help_m.cur",
    "move": "move_m.cur", "not-allowed": "no_m.cur", "crosshair": "cross.cur",
    "nesw-resize": "size1_m.cur", "nwse-resize": "size2_m.cur",
    "ew-resize": "size3_m.cur", "ns-resize": "size4_m.cur",
    "progress": "appstart.ani", "wait": "hourglas.ani",
}


def cur(data, ticks=0):
    if (len(data) != 766 or unpack_from('<HHH',data)!=(0,2,1)
            or unpack_from('<IiiHH',data,22)!=(40,32,64,1,4)):
        raise ValueError("Expected a single XP indexed 32px cursor")
    hx,hy = unpack_from('<HH',data,10)
    palette = [tuple(data[p:p+3][::-1]) + (255,) for p in range(62,126,4)]
    pixels = []
    for y in range(31,-1,-1):
        for x in range(32):
            bit = 128 >> (x % 8)
            masked = data[638 + y*4 + x//8] & bit
            index = data[126 + y*16 + x//2] >> (0 if x%2 else 4) & 15
            # Chromium has alpha but no XOR surface. Use dark ink for inverse text/cross pixels.
            if masked:
                pixels.append((0,0,0,255 if index else 0))
            else:
                pixels.append(palette[index])
    frame = Image.new("RGBA",(32,32))
    frame.putdata(pixels)
    buffer = BytesIO()
    frame.save(buffer,"PNG")
    src = "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")
    return [src,hx,hy,round(ticks*1000/60)]


def chunks(data):
    offset=0
    while offset < len(data):
        name,length=unpack_from("<4sI",data,offset)
        offset+=8
        if offset+length>len(data):
            raise ValueError("Truncated ANI frame")
        yield name,data[offset:offset+length]
        offset+=length+(length&1)


def ani(data):
    if data[:4]!=b"RIFF" or data[8:12]!=b"ACON":
        raise ValueError("Invalid ANI")
    fields=dict(chunks(data[12:]))
    _,count,steps,_,_,_,_,default,_=unpack_from("<9I",fields[b"anih"])
    frames=[body for key,body in chunks(fields[b'LIST'][4:]) if key==b"icon"]
    if len(frames)!=count or not count or steps>200:
        raise ValueError("Unexpected animation length")
    rates=unpack_from(f"<{steps}I",fields[b"rate"]) if b"rate" in fields else [default]*steps
    seq=unpack_from(f"<{steps}I",fields[b"seq "]) if b"seq " in fields else range(steps)
    return [cur(frames[idx],speed) for idx,speed in zip(seq,rates)]


def build(folder: Path, dest: Path):
    pack={}
    for name,file in FILES.items():
        raw=(folder/file).read_bytes()
        pack[name]=ani(raw) if file.endswith('.ani') else [cur(raw)]
    dest.parent.mkdir(exist_ok=True,parents=True)
    dest.write_text(json.dumps(pack,separators=(',',':')), encoding='utf8')
    print("XP cursors:",len(pack),"shapes,",sum(map(len,pack.values())),"frames")


if __name__=="__main__":
    from import_xp_pack import SOURCE, ART
    build(SOURCE/"windows-ui-assets/Cursors",ART/"cursors.json")
