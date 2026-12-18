#!/usr/bin/env node
// 自动校验-修复回路 driver（给豆包这类模型/自动化脚本用）
// 用法：
//   node film/engine/loop.mjs --story film/stories/xxx.json            # 校验；不通过时写反馈
//   node film/engine/loop.mjs --story <path> --max 3                   # 最多 3 轮：校验失败 → 调 FIXER_CMD 修 → 再校验
//   node film/engine/loop.mjs --story <path> --check                   # 只校验不编译（通过也不写 timeline）
// 修复器接入：设置环境变量 FIXER_CMD，例如：
//   set FIXER_CMD=node my_ai_fixer.mjs {story} {report}
//   每轮会把 STORY_FILE / FEEDBACK_JSON / FEEDBACK_MD 写进环境变量；{story} {report} 占位符也会被替换。
// 没有 FIXER_CMD 时：通过 → 自动编译；不通过 → 写 feedback 文件并退出码 2（人/模型读 feedback 手改）。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const engineDir = path.dirname(fileURLToPath(import.meta.url));
const filmDir = path.resolve(engineDir, '..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const storyPath = path.resolve(process.cwd(), opt('story', path.join(filmDir, 'stories', 'ep01_first60.json')));
const maxRounds = parseInt(opt('max', '1'), 10) || 1;
const checkOnly = argv.includes('--check');
const outDir = path.join(filmDir, 'out', 'compiled');
fs.mkdirSync(outDir, { recursive: true });
const feedbackJson = path.join(outDir, 'feedback.json');
const feedbackMd = path.join(outDir, 'feedback.md');

function runMake(cmdArgs) {
  const r = spawnSync(process.execPath, [path.join(engineDir, 'make.mjs'), '--story', storyPath, '--json', ...cmdArgs], { encoding: 'utf8' });
  let rep = null;
  try { rep = JSON.parse((r.stdout || '').trim()); } catch { }
  if (!rep) rep = { ok: false, errors: ['make.mjs 输出无法解析：' + (r.stderr || r.stdout || '').slice(0, 400)], warnings: [], info: {} };
  return rep;
}

let last = null;
for (let round = 1; round <= maxRounds; round++) {
  last = runMake(['--check']);
  if (last.ok) {
    if (!checkOnly) { const r2 = runMake([]); if (!r2.ok) { last = r2; break; } }
    console.log(`✓ loop：第 ${round} 轮校验通过` + (checkOnly ? '' : '，已编译 (timeline.js / registry.js / sfx_events.json)'));
    try { fs.unlinkSync(feedbackJson); fs.unlinkSync(feedbackMd); } catch { }
    process.exit(0);
  }
  fs.writeFileSync(feedbackJson, JSON.stringify({ story: storyPath, round, ...last }, null, 2));
  const lines = [];
  lines.push('# 剧本校验反馈（第 ' + round + ' 轮）');
  lines.push('');
  lines.push('剧本：`' + storyPath + '`');
  lines.push('');
  lines.push('请逐条修正下面的错误（每条带 beats 下标），改完保存同一文件后重新校验。');
  lines.push('');
  lines.push('## 错误（必须修）');
  (last.errors || []).forEach((e, i) => lines.push(`${i + 1}. ${e}`));
  if (last.warnings && last.warnings.length) { lines.push(''); lines.push('## 警告（建议修）'); last.warnings.forEach((w, i) => lines.push(`${i + 1}. ${w}`)); }
  lines.push('');
  lines.push('参考：`film/engine/STORY_GUIDE.md`（动作词表 / 示例 / 常见错误）。');
  fs.writeFileSync(feedbackMd, lines.join('\n') + '\n');
  console.error(`✖ loop：第 ${round} 轮校验失败（${(last.errors || []).length} 个错误）→ 反馈已写入 ${path.relative(process.cwd(), feedbackJson)} / feedback.md`);
  const fixer = process.env.FIXER_CMD;
  if (!fixer || round === maxRounds) break;
  const cmd = fixer.replace(/\{story\}/g, storyPath).replace(/\{report\}/g, feedbackJson);
  console.error('→ 调用修复器：' + cmd);
  const fr = spawnSync(cmd, { shell: true, stdio: 'inherit', env: { ...process.env, STORY_FILE: storyPath, FEEDBACK_JSON: feedbackJson, FEEDBACK_MD: feedbackMd } });
  if (fr.status !== 0) { console.error('修复器退出码 ' + fr.status + '，停止'); break; }
}
if (last && last.ok) process.exit(0);
if (!process.env.FIXER_CMD) {
  console.error('\n没有配置 FIXER_CMD：把 feedback.md / feedback.json 交给写剧本的模型改，再重跑本命令。');
  process.exit(2);
}
console.error('loop：达到最大轮数仍未通过');
process.exit(1);
