"""Replay a JSON sequence against a trusted, isolated local HTML prototype."""
from pathlib import Path
import json,sys
from playwright.sync_api import sync_playwright
def run(plan,output):
    spec=json.loads(plan.read_text(encoding="utf-8-sig"))
    src=(plan.parent/spec["html"]).resolve(strict=True)
    if src.suffix.lower() not in (".htm",".html"):raise ValueError("Expected local HTML")
    output.mkdir(parents=True,exist_ok=False)
    probe=Path(__file__).with_name("geometry.js").read_text(encoding="utf8")
    states={}
    errors=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(**({"channel":spec["channel"]} if spec.get("channel") else {}))
        p=b.new_page(viewport=spec["viewport"],locale=spec.get("locale","zh-CN"),offline=True,
                     device_scale_factor=spec.get("scale",1),service_workers="block",accept_downloads=False)
        p.set_default_timeout(5000)
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto(src.as_uri())
        for i,step in enumerate(spec["steps"]):
            key=step["state"]
            if key in states:raise ValueError("Duplicate state")
            if "viewport" in step:p.set_viewport_size(step["viewport"])
            for op,selector,value in step.get("actions",[]):
                item=p.locator(selector)
                if op=="click": item.click()
                elif op=="fill": item.fill(value)
                elif op=="press": item.press(value)
                elif op=="hover": item.hover()
                else: raise ValueError(op)
            p.evaluate("()=>document.fonts.ready.then(()=>true)")
            p.wait_for_timeout(step.get("settle_ms",400))
            for selector,attr,expected in step.get("expect",[]):
                item=p.locator(selector)
                got=item.input_value() if attr=="value" else item.get_attribute(attr)
                if got!=expected:raise ValueError((key,selector,attr,expected,got))
            states[key]=[]
            for sel in spec["controls"]:
                node=p.locator(sel)
                node.wait_for(state="visible")
                states[key].append(node.evaluate(probe))
            p.screenshot(path=output/f"{i:03}.png")
        b.close()
    if errors or not states or not spec["controls"]:raise ValueError(errors or "Empty trace")
    (output/"states.json").write_text(json.dumps(states,ensure_ascii=False,indent=2),encoding="utf8")
if __name__=="__main__":run(Path(sys.argv[1]),Path(sys.argv[2]))
