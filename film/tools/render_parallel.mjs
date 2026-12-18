// 并行逐帧渲染 + 编码：多个 headless Edge 各渲染一段帧，最后统一 ffmpeg 编码。
// 用法：node film/tools/render_parallel.mjs [--workers 4] [--fps 25] [--duration 60] [--out film/out/xxx.mp4] [--audio film/out/sfx.wav] [--keep]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(__dirname, '..', '..');
const OUT_DIR = path.resolve(__dirname, '..', 'out');
const FRAMES_DIR = path.join(OUT_DIR, 'frames');
const FFMPEG = path.join(__dirname, 'bin', 'ffmpeg.exe');

const args = process.argv.slice(2);
function arg(name, def) { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; }
const fps = parseInt(arg('fps', '25'), 10);
const duration = parseFloat(arg('duration', '60'));
const total = Math.round(fps * duration);
const workers = parseInt(arg('workers', '4'), 10);
const outFile = path.resolve(WORKSPACE, arg('out', 'film/out/样片_离线十年_60s.mp4'));
const audioFile = path.resolve(WORKSPACE, arg('audio', 'film/out/sfx.wav'));
const keep = args.includes('--keep');

fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
fs.mkdirSync(FRAMES_DIR, { recursive: true });

const t0 = Date.now();
const kids = [];
for (let w = 0; w < workers; w++) {
  const from = Math.floor(total * w / workers);
  const to = Math.floor(total * (w + 1) / workers);
  const port = 9350 + w;
  const child = spawn(process.execPath, [path.join(__dirname, 'render.mjs'),
    '--fps', String(fps), '--duration', String(duration), '--from', String(from), '--to', String(to),
    '--port', String(port), '--profile', `.edge-profile-render-${w}`, '--no-encode', '--no-clear'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', d => { for (const l of d.toString().split('\n').filter(Boolean)) console.log(`[w${w}] ${l}`); });
  child.stderr.on('data', d => console.error(`[w${w}] ${d.toString().trim()}`));
  kids.push(new Promise(res => child.on('close', code => res(code))));
}
const codes = await Promise.all(kids);
console.log('workers exit codes', codes, 'elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (codes.some(c => c !== 0)) { console.error('worker failed'); process.exit(1); }

const files = fs.readdirSync(FRAMES_DIR).filter(f => f.endsWith('.png'));
console.log('frames on disk', files.length, '/', total);
if (files.length !== total) { console.error('frame count mismatch'); process.exit(1); }

const ff = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
  '-framerate', String(fps), '-start_number', '0', '-i', path.join(FRAMES_DIR, 'f_%05d.png'),
  '-i', audioFile, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-vf', 'scale=1920:1080,setsar=1', '-c:a', 'aac', '-b:a', '192k', '-shortest',
  '-r', String(fps), '-movflags', '+faststart', outFile], { encoding: 'utf8' });
if (ff.status !== 0) { console.error('ffmpeg failed', ff.stderr); process.exit(1); }
console.log('encoded ->', outFile, 'size', fs.statSync(outFile).size);
if (!keep) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
console.log('done in', ((Date.now() - t0) / 1000).toFixed(1), 's');
