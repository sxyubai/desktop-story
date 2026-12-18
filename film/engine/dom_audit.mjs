#!/usr/bin/env node
// 运行时 DOM 锚点审计（S4）：Edge headless 打开 film/site/index.html?still=1，
// 读取 app.js 启动时 measureAnchors() 的结果（window.__auditAnchors()）：
//   - missing: 注册表里有 selector，但页面上找不到节点
//   - zero   : 节点存在但尺寸为 0（隐藏 / 还没显示 / 布局塌陷）→ 自动鼠标与镜头焦点会静默回退到 center
// 用法：node film/engine/dom_audit.mjs [--json] [--help]
// 退出码：0 全部锚点都量到；1 有缺失/零尺寸锚点或启动失败（中文报错）。
// 注意：只做静态起点审计（setTime 之前）；它不替代 CI 的逐帧视觉对比。
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILM = path.resolve(HERE, '..');
const SITE = path.join(FILM, 'site', 'index.html');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9345;
const PROFILE = path.join(FILM, '.edge-profile');
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('用法: node film/engine/dom_audit.mjs [--json]\n  启动 Edge headless 读 window.__auditAnchors()：missing（找不到节点）/ zero（尺寸为 0）锚点告警。');
  process.exit(0);
}
const jsonMode = argv.includes('--json');

const child = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1920,1080', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
  '--mute-audio', 'about:blank',
], { stdio: 'ignore' });

try {
  if (!fs.existsSync(EDGE)) { console.error('✗ 找不到 Edge: ' + EDGE + '（可用环境变量 EDGE_PATH 指定）'); process.exitCode = 1; }
  let targets;
  for (let i = 0; i < 60; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      if (targets.some(t => t.type === 'page')) break;
    } catch { }
    await sleep(250);
  }
  const page = targets && targets.find(t => t.type === 'page');
  if (!page) throw new Error('Edge 没有就绪（9345 端口没有 page target）；请确认没有别的审计/截图进程占着端口');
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
  const readAudit = async () => {
    const ev = await send('Runtime.evaluate', { expression: 'typeof window.__auditAnchors === "function" ? JSON.stringify(window.__auditAnchors()) : ""', returnByValue: true });
    const raw = ev.result && ev.result.value;
    if (!raw) throw new Error('页面没有暴露 window.__auditAnchors（app.js 加载失败？）');
    return JSON.parse(raw);
  };
  const startup = await readAudit();
  const durInfo = await send('Runtime.evaluate', { expression: 'JSON.stringify({ duration: window.TL && window.TL.duration, fps: window.TL && window.TL.fps })', returnByValue: true });
  const dur = JSON.parse(durInfo.result.value || '{}').duration || 60;
  /* 隐藏锚点懒测量：按 1/fps 采样整个 duration，让 IME 候选条等临时可见的锚点都获得测量机会 */
  for (let t = 0; t < dur; t += 1 / 25) await send('Runtime.evaluate', { expression: `window.__setTime(${t.toFixed(4)})` });
  const report = await readAudit();
  const ok = report.missing.length === 0 && report.zero.length === 0;
  if (jsonMode) console.log(JSON.stringify({ ok, startup, ...report }, null, 2));
  else {
    if (startup.zero.length || startup.missing.length) console.log('启动时暂时未量到 ' + startup.zero.length + ' 个隐藏锚点 + ' + startup.missing.length + ' 个缺失锚点（接下来按帧采样 ' + dur + 's 让临时可见的锚点补测）');
    console.log('锚点审计：量到 ' + report.measured.length + ' 个；缺失 ' + report.missing.length + ' 个；零尺寸 ' + report.zero.length + ' 个');
    for (const m of report.missing) console.warn('⚠ 孤立锚点 ' + m.name + '（' + m.selector + '）：页面上找不到节点');
    for (const z of report.zero) console.warn('⚠ 零尺寸锚点 ' + z.name + '（' + z.selector + '）：' + z.width + '×' + z.height + '，自动鼠标/镜头焦点会回退到 center');
    if (ok) console.log('✓ 运行时锚点体检通过：' + report.measured.join(', '));
  }
  process.exitCode = ok ? 0 : 1;
  ws.close();
} catch (e) {
  console.error('✗ dom_audit 失败：' + e.message);
  process.exitCode = 1;
} finally {
  child.kill();
  await sleep(300);
  process.exit(process.exitCode || 0);
}
