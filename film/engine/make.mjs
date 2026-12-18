#!/usr/bin/env node
// 《离线十年》引擎入口（v0.5）
// 用法：
//   node film/engine/make.mjs                       # 编译默认剧本 → timeline.js + sfx_events.json + registry.js
//   node film/engine/make.mjs --story film/stories/xxx.json
//   node film/engine/make.mjs --check               # 只校验，不写文件
//   node film/engine/make.mjs --json                # 机器可读报告（给豆包 / 自动化校验-修复回路用）
// 输出：
//   film/site/js/timeline.js              画面时间轴（app.js 读它）
//   film/site/js/registry.js              锚点 / 点击点 / props 默认值（由 templates.mjs 生成）
//   film/out/compiled/sfx_events.json     音效事件表（film/tools/audio.py 读它）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { validateStory, validateCompiled } from './validate.mjs';
import { compileStory, autoSchedule } from './compile.mjs';
import { PROP_DEFAULTS, ANCHOR_SELECTORS, CLICK_ANCHORS, CLICK_ANCHOR_SELECTORS, TEMPLATES, JS_PROP_KEYS } from './templates.mjs';
import { buildStage } from './build_stage.mjs';

const engineDir = path.dirname(fileURLToPath(import.meta.url));
const filmDir = path.resolve(engineDir, '..');
const argv = process.argv.slice(2);
const jsonMode = argv.includes('--json');
function opt(name, def) { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; }
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('用法: node film/engine/make.mjs [--story <剧本.json>] [--check] [--json] [--out-timeline <路径>] [--out-sfx <路径>]');
  process.exit(0);
}
const checkOnly = argv.includes('--check');
const storyPath = path.resolve(process.cwd(), opt('story', path.join(filmDir, 'stories', 'ep01_first60.json')));
const outTimeline = path.resolve(opt('out-timeline', path.join(filmDir, 'site', 'js', 'timeline.js')));
const outSfx = path.resolve(opt('out-sfx', path.join(filmDir, 'out', 'compiled', 'sfx_events.json')));
const outRegistry = path.join(filmDir, 'site', 'js', 'registry.js');

const report = { ok: true, story: storyPath, errors: [], warnings: [], info: {} };
function addErrors(es) { report.errors.push(...es); if (!jsonMode) es.forEach(e => console.error('✖ ' + e)); if (es.length) report.ok = false; }
function addWarnings(ws) { report.warnings.push(...ws); if (!jsonMode) ws.forEach(w => console.warn('⚠ ' + w)); }
function finish(code) {
  if (jsonMode) { console.log(JSON.stringify(report, null, 2)); process.exit(code ?? (report.ok ? 0 : 1)); }
  if (report.ok) {
    console.log(`✓ 校验通过：${storyPath}`);
    console.log(`  beats=${report.info.beats}  duration=${report.info.duration}s  fps=${report.info.fps}`);
    console.log(`  subs=${report.info.subs}  type=${report.info.type}  ime=${report.info.ime}  xpMsgs=${report.info.xpMsgs}  sfxEvents=${report.info.sfxEvents}`);
    console.log(`  templates=${report.info.templates}  propKeys=${report.info.propKeys}  data-prop=${report.info.htmlProps}`);
  } else {
    console.error(`\n校验失败：${report.errors.length} 个错误，未写入任何文件。`);
  }
  process.exit(code ?? (report.ok ? 0 : 1));
}

let story;
try { story = autoSchedule(JSON.parse(fs.readFileSync(storyPath, 'utf8'))); }
catch (e) { addErrors(['读不到剧本或 JSON 格式错误: ' + e.message]); finish(); }

const v = validateStory(story); addWarnings(v.warnings); addErrors(v.errors); if (!report.ok) finish();

let compiled;
try { compiled = compileStory(story); }
catch (e) { addErrors(['编译失败: ' + e.message]); finish(); }

const vc = validateCompiled(compiled.timeline); addWarnings(vc.warnings); addErrors(vc.errors); if (!report.ok) finish();

/* ---- 先按注册表装配模板（templates/stage.html + templates/*.html → site/index.html），再做体检 ---- */
try { buildStage(true); } catch (e) { addErrors(['模板装配失败: ' + e.message]); finish(); }

/* ---- 模板体检：HTML 里的 data-prop 必须在注册表里；注册表的模板/锚点要存在 ---- */
const htmlPath = path.join(filmDir, 'site', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const htmlProps = [...html.matchAll(/data-prop="([^"]+)"/g)].map(m => m[1]);
const missingProps = [...new Set(htmlProps.filter(k => !(k in PROP_DEFAULTS)))];
if (missingProps.length) addErrors(missingProps.map(k => `模板里 data-prop="${k}" 未在 PROP_DEFAULTS / TEMPLATES 登记`));
const unusedProps = Object.keys(PROP_DEFAULTS).filter(k => !htmlProps.includes(k) && !JS_PROP_KEYS.includes(k));
if (unusedProps.length) addWarnings(['PROP_DEFAULTS 里这些键在 HTML 中没有对应节点: ' + unusedProps.join(', ')]);
/* B2：story.images 指向的文件必须存在（相对 film/site） */
for (const [k, v] of Object.entries(story.images || {})) {
  if (typeof v === 'string' && v && !fs.existsSync(path.join(filmDir, 'site', v))) addErrors([`images["${k}"] 指向的文件不存在：site/${v}`]);
}
for (const [id, t] of Object.entries(TEMPLATES)) {
  if (t.selector && !html.includes(t.selector.replace(/^[.#]/, ''))) addWarnings([`模板 ${id} 的 selector ${t.selector} 在 HTML 里找不到`]);
}

report.info = {
  beats: story.beats.length, duration: compiled.timeline.duration, fps: compiled.timeline.fps,
  subs: compiled.timeline.subs.length, type: compiled.timeline.typing.length, ime: compiled.timeline.ime.length,
  xpMsgs: compiled.timeline.xpMsgs.length, sfxEvents: compiled.sfx.events.length,
  templates: Object.keys(TEMPLATES).length, propKeys: Object.keys(PROP_DEFAULTS).length, htmlProps: htmlProps.length
};
if (!report.ok) finish();
if (checkOnly) finish(0);

const header = '/* AUTO-GENERATED by film/engine/make.mjs — 不要手改；改 film/stories/' + path.basename(storyPath) + ' 后重跑 make.mjs */\n';
fs.writeFileSync(outTimeline, header + 'window.TL = ' + JSON.stringify(compiled.timeline, null, 2) + ';\n', 'utf8');
fs.mkdirSync(path.dirname(outSfx), { recursive: true });
fs.writeFileSync(outSfx, JSON.stringify(compiled.sfx, null, 2) + '\n', 'utf8');
fs.writeFileSync(outRegistry, '/* AUTO-GENERATED by film/engine/make.mjs from engine/templates.mjs */\nwindow.REG = ' + JSON.stringify({ anchors: ANCHOR_SELECTORS, clickAnchors: CLICK_ANCHORS, clickAnchorSelectors: CLICK_ANCHOR_SELECTORS, props: PROP_DEFAULTS }, null, 2) + ';\n', 'utf8');
if (!jsonMode) {
  console.log('→ ' + path.relative(filmDir, outTimeline));
  console.log('→ ' + path.relative(filmDir, outSfx));
  console.log('→ ' + path.relative(filmDir, outRegistry));
}
/* C3：--audio → 顺手跑 tools/audio.py 重新合成 out/sfx.wav（可选；默认不跑） */
if (argv.includes('--audio')) {
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const r = spawnSync(py, ['-X', 'utf8', path.join(filmDir, 'tools', 'audio.py')], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('audio.py 运行失败（exit ' + r.status + '）'); process.exit(1); }
  if (!jsonMode) console.log('→ out/sfx.wav（audio.py 合成）');
}
finish(0);
