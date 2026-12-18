// 逐帧确定性渲染：CDP 驱动 headless Edge 逐帧截图 → ffmpeg 编码（含音效轨）
// 用法：node film/tools/render.mjs [--fps 25] [--from 0] [--to 1500] [--out film/out/样片_离线十年_60s.mp4] [--no-audio] [--keep]
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(__dirname, '..', '..');
const SITE = path.resolve(__dirname, '..', 'site', 'index.html');
const OUT_DIR = path.resolve(__dirname, '..', 'out');
const FRAMES_DIR = path.join(OUT_DIR, 'frames');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FFMPEG = path.join(__dirname, 'bin', 'ffmpeg.exe');
const args = process.argv.slice(2);
function arg(name, def) { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; }
const PORT = parseInt(arg('port', '9342'), 10);
const PROFILE = path.resolve(__dirname, '..', arg('profile', '.edge-profile-render'));
const noEncode = args.includes('--no-encode');
const fps = parseInt(arg('fps', '25'), 10);
const from = parseInt(arg('from', '0'), 10);
const duration = parseFloat(arg('duration', '60'));
const total = Math.round(fps * duration);
const to = parseInt(arg('to', String(total)), 10);
const outFile = path.resolve(WORKSPACE, arg('out', 'film/out/样片_离线十年_60s.mp4'));
const audioFile = path.resolve(WORKSPACE, arg('audio', 'film/out/sfx.wav'));
const noAudio = args.includes('--no-audio');
const keep = args.includes('--keep');
fs.mkdirSync(OUT_DIR, { recursive: true });
if (!args.includes('--no-clear')) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
fs.mkdirSync(FRAMES_DIR, { recursive: true });

const child = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1920,1080', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
  '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  'about:blank'
], { stdio: 'ignore' });

let ws = null;
const t0 = Date.now();
try {
  let targets = null;
  for (let i = 0; i < 80; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      if (targets.some(t => t.type === 'page')) break;
    } catch { }
    await sleep(250);
  }
  const page = targets && targets.find(t => t.type === 'page');
  if (!page) throw new Error('no page target');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, (m) => m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(SITE).href + '?still=1' });
  await sleep(1000);

  // 校验渲染器就绪
  const chk = await send('Runtime.evaluate', { expression: 'typeof window.__setTime', returnByValue: true });
  console.log('renderer:', chk.result && chk.result.value);
  if (!chk.result || chk.result.value !== 'function') throw new Error('renderer not ready');

  for (let f = from; f < to; f++) {
    const t = f / fps;
    await send('Runtime.evaluate', { expression: `window.__setTime(${t})` });
    await send('Runtime.evaluate', { expression: 'new Promise(r=>requestAnimationFrame(()=>r(1)))', awaitPromise: true });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(FRAMES_DIR, `f_${String(f).padStart(5, '0')}.png`), Buffer.from(shot.data, 'base64'));
    if ((f - from) % 100 === 0 || f === to - 1) {
      const el = (Date.now() - t0) / 1000;
      console.log(`frame ${f}/${to} t=${t.toFixed(2)}s  elapsed ${el.toFixed(1)}s  (${((f - from + 1) / el).toFixed(1)} fps)`);
    }
  }
  ws.close(); ws = null;
} catch (e) {
  console.error('RENDER FAILED:', e.stack || e);
  process.exitCode = 1;
} finally {
  try { if (ws) ws.close(); } catch { }
  child.kill();
  await sleep(400);
}

if (process.exitCode) { process.exit(process.exitCode); }
if (noEncode) { console.log('frames done (' + (to - from) + ' frames)'); process.exit(0); }

// ---- ffmpeg 编码 ----
const audioArgs = noAudio ? [] : ['-i', audioFile];
const ff = spawnSync(FFMPEG, [
  '-y', '-hide_banner', '-loglevel', 'error',
  '-framerate', String(fps), '-start_number', String(from), '-i', path.join(FRAMES_DIR, 'f_%05d.png'),
  ...audioArgs,
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-vf', 'scale=1920:1080,setsar=1',
  ...(noAudio ? [] : ['-c:a', 'aac', '-b:a', '192k', '-shortest']),
  '-r', String(fps), '-movflags', '+faststart', outFile
], { encoding: 'utf8' });
if (ff.status !== 0) {
  console.error('ffmpeg failed:', ff.stderr);
  process.exit(1);
}
console.log('encoded ->', outFile, 'size', fs.statSync(outFile).size);
if (!keep) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
console.log('done in', ((Date.now() - t0) / 1000).toFixed(1), 's');
process.exit(0);
