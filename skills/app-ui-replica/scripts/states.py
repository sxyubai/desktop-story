"""Compare per-state lists of geometry.js results. Nonzero exit on mismatch."""
import json,sys
from pathlib import Path
def check(a,b):
    if not a or a.keys()!=b.keys():raise ValueError("State sets differ or empty")
    rows=[]
    for state,items in a.items():
        if not items or len(items)!=len(b[state]):raise ValueError("Control count mismatch: "+state)
        for i,(x,y) in enumerate(zip(items,b[state])):
            dx=[q-p for p,q in zip(x["rect"],y["rect"],strict=True)]
            if len(dx)!=4:raise ValueError("Bad rectangle")
            rows.append(dict(state=state,index=i,delta=dx,color=x["css"]["color"]==y["css"]["color"],tag=x["tag"]==y["tag"]))
    return rows
if __name__=="__main__":
    rows=check(*(json.loads(Path(p).read_text(encoding="utf-8-sig")) for p in sys.argv[1:]))
    print(json.dumps(rows,ensure_ascii=False,indent=2))
    sys.exit(int(any(any(r["delta"]) or not r["color"] or not r["tag"] for r in rows)))
