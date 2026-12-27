"""Read-only UI evidence inventory. Python 3.10+, standard library."""
import sys, json, re, struct, mmap, collections
from pathlib import Path
p = Path(sys.argv[1])
report = dict(file=p.name, bytes=p.stat().st_size)
def leaves(tree, prefix=""):
    for name, entry in tree["files"].items():
        if "files" in entry:
            yield from leaves(entry, prefix+name+"/")
        else:
            yield prefix+name, entry

with p.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as data:
    if p.suffix.lower()==".asar":
        tag, size, payload, n = struct.unpack_from("<4I", data)
        if tag!=4 or payload+4!=size or not 0<n<=min(payload-4,32<<20) or size+8>len(data):
            sys.exit("Unsupported ASAR header")
        files=list(leaves(json.loads(data[16:16+n])))
        report["extensions"]=dict(collections.Counter(Path(k).suffix for k,v in files))
        report["ui_files"]=[]
        for k,v in files:
            if not k.lower().endswith((".css",".html",".js",".mjs")) or "offset" not in v or v.get("unpacked"):
                continue
            i=8+size+int(v["offset"])
            end=i+v["size"]
            if not 8+size<=i<=end<=len(data):
                sys.exit("Invalid entry range")
            block=data[i:min(i+(8<<20),end)]
            markers={t:block.count(t.encode()) for t in ("<html","display:","font-size:","border-radius:","contextmenu","keydown","dragover","compositionstart","transition:")}
            report["ui_files"].append(dict(path=k,scanned=len(block),size=v["size"],hits={k:v for k,v in markers.items() if v}))
    else:
        terms=sys.argv[2:] or ["QWidget","QtQuick","<ui version=",".qml",".qss","customContextMenuRequested"]
        report["markers"]={}
        for term in terms:
            found={}
            for enc in ["utf-8","utf-16le"]:
                offset=data.find(term.encode(enc))
                if offset>=0: found[enc]=offset
            report["markers"][term]=found
print(json.dumps(report,ensure_ascii=False,indent=2))
