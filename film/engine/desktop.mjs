// One offline entry for both live interaction and deterministic playback.
import { readFileSync,writeFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8').replace(/^\uFEFF/,'')
const data = ['site/qq-preview/tiles.json','stories/ping_01_qq.json'].map(f=>JSON.parse(read(f)))
// The project WAV is mono PCM16. Compute the same 700 peak bins as ping.py.
const wav=readFileSync(new URL('../out/ping/爸爸唱歌_2008.wav',import.meta.url))
const offset=wav.indexOf('data')+8
if(offset<8||wav.readUInt16LE(22)!==1||wav.readUInt16LE(34)!==16||
   wav.readUInt32LE(offset-4)!==7*48000*2)throw Error('七秒录音格式不正确')
const peaks=Array.from({length:700},(_,i)=>{
  let peak=0
  for(let j=0;j<480;j++)peak=Math.max(peak,Math.abs(wav.readInt16LE(offset+2*(i*480+j))))
  return peak/32767
})
const used = new Set(['xp.desktop','win11.desktop','win11.gpt','browser','ime.modern'])
const page = read('templates/stage.html').split('<script src=')[0]
  .replace(/{{([\w.-]+)}}/g,(_,key)=>used.has(key)?read('templates/'+key+'.html'):'')
  .replace(/<title>.*?<\/title>/,'<title>报平安 · 桌面交互预览（离线）</title>')
writeFileSync(new URL('../site/桌面预览.html',import.meta.url), page+
  '<link rel="stylesheet" href="ping/desktop.css">'+
  ['qq-preview/windows','ime-preview/candidates','ping/desktop','ping/open','ping/codex_effort','ping/codex_view','ping/gpt_view','ping/score','ping/timeline','ping/runtime']
    .map(name=>'<script src="'+name+'.js"></script>').join('')+
  '<script>const bootDesktop=(wave='+JSON.stringify(peaks)+',auto=false)=>startDesktop(...'+
  JSON.stringify(data).replaceAll('<','\\u003c')+
  ',wave,auto);if(!location.search.includes("driver"))window.ready=bootDesktop()'+
  '.catch(e=>{document.body.textContent=e.message;document.body.style.color="white";throw e})</script></body></html>')
