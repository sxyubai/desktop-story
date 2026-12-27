"""Seek into four simultaneous file drags and continue on a fresh virtual disk."""
import json

from retake import Player
from studio import FILM, SYSTEMS, Studio, run_actions, sync_playwright
from studio_direction import Director
from studio_tape import RecordingTrack, install, timeline

OUT = FILM / "out/studio/pointer-replay"
DEMO = json.loads((FILM / "stories/studio/four-pointers.json").read_text(encoding="utf8"))


def inspect(frame):
    assert frame.evaluate("""()=>{
      const fs=desktop.files
      return [...'ABCD'].every(s=>{
        const dir='D:/并行工作/归档 '+s,file='线索 '+s+'.txt'
        return fs.list(dir).length===1&&!fs.exists('D:/并行工作/'+file)
          &&new TextDecoder().decode(fs.read(dir+'/'+file))==='虚构档案 '+file
      })
    }""")
    assert frame.evaluate("!desktop.drag.preview()&&!desktop.pointers.state().length")


def capture(page, studio, name):
    frame = studio.current()
    record = RecordingTrack(page, studio)
    zero = page.evaluate("performance.timeOrigin+performance.now()")
    record.start()
    try:
        run_actions(page, DEMO, studio=studio)
        inspect(frame)
        page.wait_for_timeout(120)
    finally:
        events = record.stop()
    result = record.data
    result["events"] = timeline(events, zero, {"fps": 25, "omit": []})
    batches = [e for e in result["events"] if e["kind"] == "pointers"]
    assert len(batches) > 60
    assert all(e["device"] == name for e in batches)
    assert all("x" not in e for e in batches)
    down, up = [next(e for e in batches if e["actions"][0]["type"] == op) for op in ("down", "up")]
    expected = ["AI-" + letter for letter in "ABCD"]
    assert [a["id"] for a in down["actions"]] == expected == [a["id"] for a in up["actions"]]
    assert not any(e["kind"] in ("down", "up") for e in result["events"])
    return json.loads(json.dumps(result)), up["t"] - 180


def resume(page, studio, data, at):
    frame = studio.current()
    install(studio)
    director = Director(page, studio, None)
    director.resume(data["baseline"])
    player = Player(studio, director)
    player.seek(data, at)
    held = frame.evaluate("desktop.pointers.state()")
    assert len(held) == 4 and all(p["buttons"] == 1 for p in held), held
    assert frame.evaluate("""desktop.pointers.state().every(p=>desktop.drag.preview(p.pointerId)?.effect==='move')""")
    page.screenshot(path=OUT / f"{frame.name}-held.png")
    for event in data["events"]:
        if event["t"] >= at:
            player.perform(event, {"move": True, "click": True, "typing": "auto"})
    inspect(frame)
    print(frame.name, "four independent drags restored mid-gesture and completed PASS", flush=True)


def stress(frame):
    # More than four IDs are supported. All eight targets are visible on both shells.
    frame.evaluate("""async()=>{
      const p=desktop.pointers
      for(const s of 'ABCD')desktop.files.write('D:/并行工作/线索 '+s+'.txt','click test')
      const labels=[...'ABCD'].flatMap(s=>['归档 '+s,'线索 '+s+'.txt'])
      const events=labels.map((n,i)=>({id:'test-'+i,at:0,type:'click',target:'files.item.'+n}))
      window.seenClicks=[]
      document.addEventListener('click',e=>{if(e.studioPointer)seenClicks.push([e.studioPointer,e.detail])},true)
      await p.play(events,{keep:true})
    }""")
    assert frame.evaluate("window.seenClicks") == [[f"test-{i}", 1] for i in range(8)]
    assert len(frame.evaluate("desktop.pointers.state()")) == 8
    frame.evaluate("desktop.pointers.clear()")
    # Competing drops of the same file should not overwrite or leave stuck captures.
    frame.evaluate("""async()=>{
      const p=desktop.pointers,fs=desktop.files
      fs.write('D:/并行工作/test.txt','new')
      const events=[]
      for(const [at,type,target] of [[0,'down','test.txt'],[70,'move','归档 A'],[110,'up','归档 A']])
        for(const id of ['A','B'])events.push({at,type,id,target:'files.item.'+(at?'归档 '+id:target)})
      await p.play(events)
    }""")
    assert frame.evaluate("""()=>{
      const f=desktop.files,d='D:/并行工作/归档 A'
      return !f.exists('D:/并行工作/test.txt')&&!f.exists('D:/并行工作/归档 B/test.txt')
        &&f.list(d).length===2&&new TextDecoder().decode(f.read(d+'/test.txt'))==='new'
        &&!desktop.drag.preview()&&!desktop.pointers.state().length
    }""")
    print(frame.name, "eight independent clicks and same-target conflict PASS", flush=True)


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        errors = []

        def open_stage(name):
            page = browser.new_page(locale="zh-CN", service_workers="block", color_scheme="dark")
            page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
            stage = Studio(page, [name], shoot=True, film_copy=True)
            page.set_default_timeout(7000)
            return page, stage

        try:
            for name in SYSTEMS:
                page, studio = open_stage(name)
                data, at = capture(page, studio, name)
                page.context.close()
                page, studio = open_stage(name)
                resume(page, studio, data, at)
                stress(studio.current())
                page.context.close()
            assert not errors, errors
        except Exception:
            if not page.is_closed():
                page.screenshot(path=OUT / "failure.png")
            print(errors, flush=True)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
