#!/usr/bin/env node
// 《离线十年》逐帧视觉回归 CI（Node ESM，无第三方 npm 依赖）
//
// 一键流程：make.mjs --check → test.mjs → shot.mjs 截固定时刻 → visual_diff.py 与 golden 逐像素对比。
// 不做整片渲染。截图用当前 film/site（含 site/js/timeline.js）——改剧本后先跑
//   node film/engine/make.mjs
// 再跑 CI（make --check 只校验/装配 index.html，不重写时间轴）。
//
// 用法：
//   node film/engine/ci.mjs                        # 校验 + 单测 + 截图 + 对比 golden
//   node film/engine/ci.mjs --update               # 用当前截图重建 film/engine/golden/ 基准（覆盖）
//   node film/engine/ci.mjs --shots-only           # 跳过 make --check / test.mjs，只截图 + 对比
//   node film/engine/ci.mjs --tolerance 8 --max-ratio 0.005
//   node film/engine/ci.mjs --python python        # 也可用环境变量 PYTHON 指定解释器
//   node film/engine/ci.mjs --help
//
// 退出码：0 通过（或 --update 成功）；非 0 表示某一步失败、缺少 golden 或有视觉差异。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const FILM_DIR = path.resolve(ENGINE_DIR, '..');
const ROOT_DIR = path.resolve(FILM_DIR, '..');
const MAKE_SCRIPT = path.join(ENGINE_DIR, 'make.mjs');
const TEST_SCRIPT = path.join(ENGINE_DIR, 'test.mjs');
const SHOT_SCRIPT = path.join(FILM_DIR, 'tools', 'shot.mjs');
const DIFF_SCRIPT = path.join(ENGINE_DIR, 'visual_diff.py');
const AUDIT_SCRIPT = path.join(ENGINE_DIR, 'dom_audit.mjs');
const SHOWCASE_SCRIPT = path.join(ENGINE_DIR, 'ci_showcase.mjs');
const GOLDEN_DIR = path.join(ENGINE_DIR, 'golden');
const OUT_DIR = path.join(FILM_DIR, 'out');
const SHOTS_DIR = path.join(OUT_DIR, 'ci_shots');
const DIFF_NAME_RE = /^ci_diff_.*\.png$/i;

const DEFAULT_TOLERANCE = 8; // 每通道容差（0..255）
const DEFAULT_MAX_RATIO = 0.005; // 差异像素占比阈值（0.5%）
const STEP_TIMEOUT_MS = 180000;
const SHOT_TIMEOUT_MS = 180000;
const EXPECTED_WIDTH = 1920;
const EXPECTED_HEIGHT = 1080;

// 固定的 8 个取景（改这里 → 必须 `--update` 重建 golden）。
// 选点原则：覆盖 9 个模板（win11.desktop / toast / qq / gpt、xp.desktop / qq-panel / qq-chat、
// ime.modern / ime.legacy），都落在无镜头过渡的稳定段，避开淡入淡出、闪白与黑场。
const FRAMES = [
  { t: 1, note: 'Win11 深色桌面（win11.desktop）' },
  { t: 3.4, note: 'QQ 通知 + 底部字幕（win11.toast）' },
  { t: 7, note: '现代 QQ 聊天窗口 + 输入「？」（win11.qq）' },
  { t: 9.5, note: 'GPT 逐词输入、镜头推近 1.5×（win11.gpt + ime.modern 上屏态）' },
  { t: 16.9, note: 'GPT 回复流式中（win11.gpt）' },
  { t: 22.6, note: '「离线消息」搜狗候选条、镜头推近 1.6×（win11.gpt + ime.modern）' },
  { t: 39, note: 'QQ2009 桌面：聊天窗 + 好友面板全景（xp.desktop / xp.qq-chat / xp.qq-panel）' },
  // 53.5 / 54.1 的底部按钮区在 Edge 软件渲染下偶发 0.34% 的抖动，改取更稳的 53.3（同为候选态）
  { t: 53.3, note: 'QQ2009 聊天 + 老式输入法候选条（xp.qq-chat + ime.legacy）' },
];

const HELP = [
  '《离线十年》逐帧视觉回归 CI —— 不整片渲染，只截 8 个固定时刻静帧与 golden 对比',
  '',
  '用法：',
  '  node film/engine/ci.mjs                       # make --check → test.mjs → 截图 → 对比',
  '  node film/engine/ci.mjs --update              # 用当前截图重建 film/engine/golden/ 基准',
  '  node film/engine/ci.mjs --shots-only          # 跳过 make --check 与 test.mjs（只截图 + 对比）',
  '  node film/engine/ci.mjs --tolerance 8 --max-ratio 0.005',
  '  node film/engine/ci.mjs --python <解释器>      # 默认 python（Windows）/ python3（其它）；也可设 PYTHON',
  '  node film/engine/ci.mjs --help',
  '',
  '固定取景（改这里必须重跑 --update 重建 golden）：',
  ...FRAMES.map((f) => `  ${(f.t + 's').padEnd(5)} ${f.note}`),
  '',
  `判定：每通道容差 ±${DEFAULT_TOLERANCE}（任一通道绝对差 > ${DEFAULT_TOLERANCE} 即记为差异像素），差异像素占比 ≤ ${(DEFAULT_MAX_RATIO * 100).toFixed(2)}% 通过。`,
  '产物：film/out/ci_shots/shot_*.png（本次截图）、film/out/ci_diff_shot_*.png（差异图，红色 = 超容差像素）。',
  '退出码：0 通过 / 更新成功；非 0 表示某一步失败、缺少 golden 或有视觉差异（看中文输出）。',
].join('\n');

function shotName(t) {
  // 与 shot.mjs 的命名规则一致：String(t).replace('.', '_') → shot_9_5.png
  return `shot_${String(t).replace('.', '_')}.png`;
}

function rel(p) {
  return path.relative(ROOT_DIR, p).split(path.sep).join('/');
}

function parseArgs(argv) {
  const cfg = {
    update: false,
    shotsOnly: false,
    help: false,
    tolerance: DEFAULT_TOLERANCE,
    maxRatio: DEFAULT_MAX_RATIO,
    python: process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
  };
  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i];
    let inline;
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq > 0) {
      inline = arg.slice(eq + 1);
      arg = arg.slice(0, eq);
    }
    const value = () => {
      if (inline !== undefined) return inline;
      const v = argv[++i];
      if (v === undefined) throw new Error(`${arg} 缺少取值`);
      return v;
    };
    if (arg === '--update' || arg === '--shots-only' || arg === '--help' || arg === '-h') {
      if (inline !== undefined) throw new Error(`${arg} 不接受取值`);
      if (arg === '--update') cfg.update = true;
      else if (arg === '--shots-only') cfg.shotsOnly = true;
      else cfg.help = true;
    } else if (arg === '--tolerance') {
      cfg.tolerance = Number(value());
    } else if (arg === '--max-ratio') {
      cfg.maxRatio = Number(value());
    } else if (arg === '--python') {
      cfg.python = value();
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }
  if (!Number.isInteger(cfg.tolerance) || cfg.tolerance < 0 || cfg.tolerance > 255) {
    throw new Error('--tolerance 必须是 0..255 的整数');
  }
  if (!Number.isFinite(cfg.maxRatio) || cfg.maxRatio < 0 || cfg.maxRatio > 1) {
    throw new Error('--max-ratio 必须是 0..1 的小数（例如 0.005）');
  }
  if (!cfg.python) throw new Error('--python 不能为空');
  return cfg;
}

function runNodeStep(label, script, scriptArgs) {
  const r = spawnSync(process.execPath, [script, ...scriptArgs], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    windowsHide: true,
    timeout: STEP_TIMEOUT_MS,
  });
  if (r.error) {
    if (r.error.code === 'ETIMEDOUT') console.error(`✗ ${label} 超时（${STEP_TIMEOUT_MS / 1000}s 未结束）。`);
    else console.error(`✗ ${label} 无法启动 node 子进程：${r.error.message}`);
    return false;
  }
  if (r.status !== 0) {
    console.error(`✗ ${label} 失败（退出码 ${r.status ?? 'null'}${r.signal ? '，信号 ' + r.signal : ''}）。`);
    return false;
  }
  return true;
}

function takeShots() {
  console.log(`\n【截图】${FRAMES.length} 个固定时刻 → film/out/ci_shots/（Edge headless，1920×1080）`);
  try {
    fs.rmSync(SHOTS_DIR, { recursive: true, force: true });
    fs.mkdirSync(SHOTS_DIR, { recursive: true });
    // 上一次的差异图不再有效，先清掉 film/out/ci_diff_*.png
    for (const name of fs.readdirSync(OUT_DIR)) {
      if (DIFF_NAME_RE.test(name)) fs.rmSync(path.join(OUT_DIR, name), { force: true });
    }
  } catch (err) {
    console.error(`✗ 无法准备截图目录 film/out/ci_shots：${err.message}`);
    return false;
  }

  const times = FRAMES.map((f) => f.t).join(',');
  const r = spawnSync(process.execPath, [SHOT_SCRIPT, '--times', times, '--outdir', SHOTS_DIR], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    windowsHide: true,
    timeout: SHOT_TIMEOUT_MS,
  });
  if (r.error) {
    if (r.error.code === 'ETIMEDOUT') console.error(`✗ 截图超时（${SHOT_TIMEOUT_MS / 1000}s）：shot.mjs 未在期限内结束。`);
    else console.error(`✗ 无法启动截图脚本 shot.mjs：${r.error.message}`);
    return false;
  }
  if (r.status !== 0) {
    console.error(`✗ 截图脚本 shot.mjs 退出码 ${r.status}。`);
    return false;
  }

  // 坑：shot.mjs 的 finally 总会 process.exit(0)，出错时退出码也是 0 —— 必须按产物判定。
  const problems = [];
  for (const f of FRAMES) {
    const name = shotName(f.t);
    const file = path.join(SHOTS_DIR, name);
    if (!fs.existsSync(file)) {
      problems.push(`未生成 ${name}`);
      continue;
    }
    const buf = fs.readFileSync(file);
    if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47 || buf.toString('ascii', 12, 16) !== 'IHDR') {
      problems.push(`${name} 不是有效的 PNG（${buf.length} 字节）`);
      continue;
    }
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    if (w !== EXPECTED_WIDTH || h !== EXPECTED_HEIGHT) {
      problems.push(`${name} 尺寸 ${w}×${h}，期望 ${EXPECTED_WIDTH}×${EXPECTED_HEIGHT}`);
    }
    if (buf.length < 5000) problems.push(`${name} 只有 ${buf.length} 字节，疑似空图`);
  }
  if (problems.length) {
    console.error('✗ 截图失败，产物不完整：');
    for (const p of problems) console.error('  - ' + p);
    console.error('  shot.mjs 出错时也会以退出码 0 结束，所以这里按截图产物判定失败。');
    console.error('  请确认 Edge 已安装（C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe）、');
    console.error('  9341 端口空闲（上一次的 Edge 已退出），并且没有别的截图/渲染进程同时在跑。');
    return false;
  }
  return true;
}

function updateGolden() {
  console.log('\n【更新 golden】把本次截图复制为视觉基准（覆盖同名文件）');
  try {
    fs.mkdirSync(GOLDEN_DIR, { recursive: true });
    const expected = new Set(FRAMES.map((f) => shotName(f.t)));
    for (const name of fs.readdirSync(GOLDEN_DIR)) {
      // 取景表变短/改名后，清理不再使用的旧基准（只动 shot_*.png）
      if (/^shot_.*\.png$/i.test(name) && !expected.has(name)) {
        fs.rmSync(path.join(GOLDEN_DIR, name), { force: true });
        console.log(`  （移除不在当前取景表里的旧基准：${name}）`);
      }
    }
    for (const f of FRAMES) {
      const name = shotName(f.t);
      fs.copyFileSync(path.join(SHOTS_DIR, name), path.join(GOLDEN_DIR, name));
    }
    const manifest = {
      tool: 'film/engine/ci.mjs --update',
      updatedAt: new Date().toISOString(),
      viewport: { width: EXPECTED_WIDTH, height: EXPECTED_HEIGHT },
      defaults: { tolerance: DEFAULT_TOLERANCE, maxDiffRatio: DEFAULT_MAX_RATIO },
      frames: FRAMES.map((f) => ({ time: f.t, file: shotName(f.t), note: f.note })),
    };
    fs.writeFileSync(path.join(GOLDEN_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  } catch (err) {
    console.error(`✗ 写入 golden 失败：${err.message}`);
    return 1;
  }
  console.log(`\n✓ 已更新视觉基准：${FRAMES.length} 张 → film/engine/golden/（并写入 manifest.json）`);
  console.log('  下一步：node film/engine/ci.mjs');
  return 0;
}

function compareAll(cfg) {
  console.log(
    `\n【视觉对比】golden vs 本次截图（每通道容差 ±${cfg.tolerance}，差异像素占比阈值 ${(cfg.maxRatio * 100).toFixed(4)}%）`
  );
  const rows = [];
  for (const f of FRAMES) {
    const name = shotName(f.t);
    const golden = path.join(GOLDEN_DIR, name);
    const current = path.join(SHOTS_DIR, name);
    const diffPath = path.join(OUT_DIR, `ci_diff_${name.replace(/\.png$/i, '')}.png`);
    const pyArgs = [
      DIFF_SCRIPT, golden, current,
      '--diff', diffPath,
      '--json',
      '--tolerance', String(cfg.tolerance),
      '--max-ratio', String(cfg.maxRatio),
    ];
    const r = spawnSync(cfg.python, pyArgs, {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      windowsHide: true,
      timeout: STEP_TIMEOUT_MS,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    });
    if (r.error) {
      console.error(`✗ 无法运行 Python 视觉对比脚本（${cfg.python}）：${r.error.message}`);
      console.error('  需要 Python 3 + Pillow + numpy；可用 --python <解释器> 或环境变量 PYTHON 指定。');
      return 1;
    }
    const out = String(r.stdout || '').trim();
    let result;
    if (out) {
      const lastLine = out.split(/\r?\n/).filter(Boolean).pop();
      try { result = JSON.parse(lastLine); } catch { /* 落到下面统一报错 */ }
    }
    if (!result) {
      console.error(`✗ visual_diff.py 没有返回可解析的 JSON（${name}，退出码 ${r.status}）。`);
      if (out) console.error('  stdout：' + out.slice(0, 800));
      if (r.stderr) console.error('  stderr：' + String(r.stderr).trim().slice(0, 800));
      return 1;
    }
    if (result.status === 'error' || (result.ok !== true && result.status !== 'fail')) {
      console.error(`✗ 视觉对比脚本运行出错（${name}）：${result.error || result.reason || '未知错误'}`);
      if (r.stderr) console.error('  ' + String(r.stderr).trim().slice(0, 800));
      return 1;
    }
    rows.push({ frame: f, result });
  }

  console.log('');
  console.log('| 时刻 | 是否通过 | 差异像素比例 | 最大差异 |');
  console.log('| --- | --- | --- | --- |');
  for (const { frame, result } of rows) {
    const ok = result.ok === true;
    const ratio = typeof result.diffRatio === 'number' ? (result.diffRatio * 100).toFixed(4) + '%' : '—';
    const maxDiff = typeof result.maxDiff === 'number' ? String(result.maxDiff) : '—';
    console.log(`| ${frame.t}s | ${ok ? '通过' : '不通过'} | ${ratio} | ${maxDiff} |`);
  }

  const failures = rows.filter((r) => r.result.ok !== true);
  const passed = rows.length - failures.length;
  if (!failures.length) {
    console.log(
      `\n✓ 视觉回归全部通过：${passed}/${rows.length} 帧（每通道容差 ±${cfg.tolerance}，差异像素占比阈值 ${(cfg.maxRatio * 100).toFixed(4)}%）。`
    );
    return 0;
  }
  console.log('\n未通过的帧：');
  for (const { frame, result } of failures) {
    console.log(`  ✗ ${frame.t}s（${frame.note}）：${result.reason || '视觉差异超过阈值'}`);
    if (result.diffBBox) console.log(`    差异包围盒（像素）：${JSON.stringify(result.diffBBox)}`);
    if (result.diffPath) console.log(`    差异图：${rel(result.diffPath)}（红色 = 超过每通道容差的像素）`);
  }
  console.log(`\n✗ 视觉回归未通过：${passed}/${rows.length} 帧通过，${failures.length} 帧失败。`);
  console.log('  如果画面改动是预期的，检查通过后再用 `node film/engine/ci.mjs --update` 重建 golden。');
  return 1;
}

function main(argv) {
  let cfg;
  try {
    cfg = parseArgs(argv);
  } catch (err) {
    console.error(`✗ 参数错误：${err.message}`);
    console.error('  运行 node film/engine/ci.mjs --help 查看用法。');
    return 1;
  }
  if (cfg.help) {
    console.log(HELP);
    return 0;
  }

  console.log('《离线十年》逐帧视觉回归 CI');
  console.log(`项目根：${ROOT_DIR}`);
  console.log(`取景：${FRAMES.length} 个固定时刻 → ${FRAMES.map((f) => f.t + 's').join(', ')}`);

  for (const [name, file] of [['make.mjs', MAKE_SCRIPT], ['test.mjs', TEST_SCRIPT], ['shot.mjs', SHOT_SCRIPT], ['visual_diff.py', DIFF_SCRIPT], ['dom_audit.mjs', AUDIT_SCRIPT], ['ci_showcase.mjs', SHOWCASE_SCRIPT]]) {
    if (!fs.existsSync(file)) {
      console.error(`✗ 找不到依赖脚本：${file}（${name}）`);
      return 1;
    }
  }

  if (!cfg.update) {
    const missing = FRAMES.filter((f) => !fs.existsSync(path.join(GOLDEN_DIR, shotName(f.t))));
    if (missing.length) {
      console.error(`\n✗ 缺少视觉基准 golden：${missing.length}/${FRAMES.length} 张不存在（film/engine/golden/）。`);
      console.error('  还没有基准时请先运行：');
      console.error('    node film/engine/ci.mjs --update');
      console.error('  它会走完整校验/单测/截图，把当前画面写入 film/engine/golden/；');
      console.error('  之后直接运行 node film/engine/ci.mjs 做回归对比。');
      return 1;
    }
  }

  if (!cfg.shotsOnly) {
    console.log('\n【1/4】校验剧本与模板（make.mjs --check）');
    if (!runNodeStep('make.mjs --check', MAKE_SCRIPT, ['--check'])) {
      console.error('  请按上面的中文报错修复剧本 / 模板 / 注册表后再试。');
      return 1;
    }
    console.log('\n【2/4】引擎数据 / 编译层单测（test.mjs）');
    if (!runNodeStep('test.mjs', TEST_SCRIPT, [])) {
      console.error('  引擎单测未通过；请先修复断言，不要用 --update 掩盖失败。');
      return 1;
    }
  } else {
    console.log('\n[shots-only] 跳过 make.mjs --check 与 test.mjs。');
  }

  if (!cfg.shotsOnly) {
    console.log('\n【2.5/4】运行时锚点体检（dom_audit.mjs：缺失 / 零尺寸锚点）');
    if (!runNodeStep('dom_audit.mjs', AUDIT_SCRIPT, [])) {
      console.error('  有锚点在整段采样里都量不到（缺失或尺寸为 0）；自动鼠标与镜头焦点会回退到 center，请先修模板 / 注册表。');
      return 1;
    }
  }

  if (!takeShots()) return 1;
  if (cfg.update) return updateGolden();

  console.log('\n【4/4】逐帧视觉对比');
  const rc = compareAll(cfg);
  if (rc !== 0) return rc;
  if (!cfg.shotsOnly) {
    console.log('\n【5/5】展示故事视觉回归（S7：多会话 QQ / 新模板 / blur / 叠化）');
    const sr = spawnSync(process.execPath, [SHOWCASE_SCRIPT], { cwd: ROOT_DIR, stdio: 'inherit', windowsHide: true, timeout: STEP_TIMEOUT_MS });
    if (sr.error || sr.status !== 0) {
      console.error('✗ 展示故事视觉回归失败（' + (sr.error ? sr.error.message : '退出码 ' + sr.status) + '）。');
      return 1;
    }
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
