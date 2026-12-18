// 单帧/多帧截图工具（调试用）：node film/tools/shot.mjs --times 0.5,6.4,40
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(__dirname, '..', 'site', 'index.html');
const OUT_DIR = path.resolve(__dirname, '..', 'out', 'shots');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9341;
const PROFILE = path.resolve(__dirname, '..', '.edge-profile');

const args = process.argv.slice(2);
function arg(name, def) { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; }
const times = (arg('times', arg('t', '1'))).split(',').map(Number).filter(x => !isNaN(x));
const outDir = arg('outdir', OUT_DIR);
fs.mkdirSync(outDir, { recursive: true });

const child = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1920,1080', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
  '--mute-audio', 'about:blank'
], { stdio: 'ignore' });

try {
  let targets;
  for (let i = 0; i < 60; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      if (targets.some(t => t.type === 'page')) break;
    } catch { }
    await sleep(250);
  }
  const page = targets.find(t => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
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
  await sleep(900);
  /* S7：等所有 <img> 加载/解码完成再开始截帧（避免大图/壁纸在负载高时只加载一半导致像素抖动） */
  await send('Runtime.evaluate', {
    expression: 'Promise.all(Array.from(document.images).map(im => im.complete ? (im.decode ? im.decode().catch(() => 0) : 0) : new Promise(r => { im.addEventListener("load", () => (im.decode ? im.decode().catch(() => 0).then(r) : r()), { once: true }); im.addEventListener("error", r, { once: true }); }))).then(() => 1)',
    awaitPromise: true,
  });
  for (const t of times) {
    await send('Runtime.evaluate', { expression: `window.__setTime(${t})` });
    await send('Runtime.evaluate', { expression: 'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))', awaitPromise: true });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(outDir, `shot_${String(t).replace('.', '_')}.png`);
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log('saved', file);
  }
  ws.close();
} finally {
  child.kill();
  await sleep(300);
  process.exit(0);
}
