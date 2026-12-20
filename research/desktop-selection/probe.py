"""Offline Edge probe after installing the pinned packages in a scratch directory."""
from pathlib import Path
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "film/tools"))
from studio import Studio, SYSTEMS, sync_playwright


PROBE = r"""async name => {
  const {fs, get, set} = window.probe
  // State-only check. Leave both clone window managers untouched.
  const make = () => probe.createWindowManager({viewport:{width:1280,height:672}})
  const wm = make()
  wm.open({id:'files'})
  wm.open({id:'music'})
  wm.maximize('music')
  wm.minimize('music')
  const restored = make()
  restored.hydrate(JSON.parse(JSON.stringify(wm.serialize())))
  if(restored.serialize().focusedId !== 'files') throw Error('focus not restored')
  restored.restore('music')
  restored.setViewport({width:1024,height:720})
  const win = restored.serialize().windows.find(w=>w.id==='music')
  if(win.stage!=='maximized'||win.bounds.width!==1024||win.bounds.height!==720)
    throw Error('incorrect window bounds '+JSON.stringify(win))
  if (fs.existsSync('/desktop') || await get('probe')) throw Error('state leaked')
  const response = await fetch('/story/out/ping/爸爸唱歌_2008.wav')
  if (!response.ok) throw Error('fixture unavailable')
  const bytes = new Uint8Array(await response.arrayBuffer())
  fs.mkdirSync('/desktop')
  fs.writeFileSync('/desktop/source.wav', bytes)
  fs.renameSync('/desktop/source.wav','/desktop/录音.wav')
  fs.copyFileSync('/desktop/录音.wav','/desktop/副本.wav')
  const copy = fs.readFileSync('/desktop/副本.wav')
  fs.unlinkSync('/desktop/副本.wav')
  if (copy.length !== bytes.length || !copy.every((v,i)=>v===bytes[i])) throw Error('bad copy')
  await set('probe',name)
  const url = URL.createObjectURL(new Blob([copy],{type:'audio/wav'}))
  const container = document.createElement('div')
  container.style.display='none'
  document.body.append(container)
  const ap = window.probePlayer = new APlayer({
    container, autoplay:false, lrcType:1, preload:'auto',
    audio:[1,2].map(i=>({name:'样本'+i,artist:'test',url,lrc:'[00:00.00]起点\n[00:03.00]三秒'}))
  })
  ap.list.switch(1)
  ap.play()
  return {files:fs.readdirSync('/desktop'), bytes:copy.length, window:win.bounds}
}"""


def main(work):
    exe = work / 'node_modules/@esbuild/win32-x64/esbuild.exe'
    bundle = work / 'probe.bundle.js'
    subprocess.run([str(exe), '--bundle', '--platform=browser', '--minify',
                    '--global-name=probe', '--outfile='+str(bundle)], cwd=work,
                   input=(b"export {fs} from '@zenfs/core'; export {get,set} from 'idb-keyval';"
                          b"export {createWindowManager} from '@surdeddd/wmkit';"),
                   check=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge')
        print('Edge', browser.version)
        ctx = browser.new_context(viewport={'width':1280,'height':720},
                                  color_scheme='dark', locale='zh-CN', service_workers='block')
        page = ctx.new_page()
        studio = Studio(page, SYSTEMS)
        for name in SYSTEMS:
            frame = studio.select(name)
            frame.add_script_tag(path=str(bundle))
            frame.add_script_tag(path=str(work / 'node_modules/aplayer/dist/APlayer.min.js'))
            page.mouse.click(900,420)
            result = frame.evaluate(PROBE,name)
            assert result['files'] == ['录音.wav']
            frame.wait_for_function('probePlayer.audio.currentTime > 0', timeout=6000)
            frame.evaluate('probePlayer.seek(3.1)')
            frame.wait_for_function("""probePlayer.audio.currentTime > 3.25 &&
                document.querySelector('.aplayer-lrc-current')?.textContent==='三秒'""", timeout=3000)
            frame.evaluate('probePlayer.pause()')
            print(name,json.dumps(result,ensure_ascii=False))
        for name in SYSTEMS:
            state = studio.select(name).evaluate("""async () => [
               await probe.get('probe'), probe.fs.statSync('/desktop/录音.wav').size,
               probePlayer.list.index, probePlayer.audio.paused, probePlayer.audio.duration,
               probePlayer.audio.currentTime]""")
            print(state)
            assert state[:5] == [name,result['bytes'],1,True,7] and 3 <= state[5] < 7
        browser.close()


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve(strict=True))
