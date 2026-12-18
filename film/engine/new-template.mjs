#!/usr/bin/env node
// 新模板骨架生成器（E2）
// 用法：node film/engine/new-template.mjs <id> [--name "显示名"] [--selector "#css-选择器"] [--slot w11|xp] [--dry-run]
//  1) 创建 film/templates/<id>.html 占位片段（若不存在）
//  2) 在 film/engine/templates.mjs 的 TEMPLATES 里追加 { name, selector, props: [] }
//  3) 可选：把 {{<id>}} 占位符插到 stage.html 的 #world-w11 / #world-xp 末尾（--slot）
// 之后：往片段里写 HTML → 在 data-prop 里用 props（记得在 templates.mjs 的 TEMPLATES props 列表 + PROP_DEFAULTS 登记）→ make.mjs 自动装配+体检。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const engineDir = path.dirname(fileURLToPath(import.meta.url));
const filmDir = path.resolve(engineDir, '..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const id = argv.find(a => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--name' && argv[argv.indexOf(a) - 1] !== '--selector' && argv[argv.indexOf(a) - 1] !== '--slot');
if (!id || argv.includes('--help') || argv.includes('-h')) {
  console.log('用法: node film/engine/new-template.mjs <id> [--name "显示名"] [--selector "#css"] [--slot w11|xp] [--dry-run]');
  process.exit(id ? 0 : 1);
}
if (!/^[a-z0-9][a-z0-9.\-]*$/.test(id)) { console.error('id 只能是小写字母/数字/. / -'); process.exit(1); }
const name = opt('name', id);
const selector = opt('selector', '#' + id.replace(/\./g, '-'));
const slot = opt('slot', null);
const dry = argv.includes('--dry-run');
const frag = path.join(filmDir, 'templates', id + '.html');
const tplmjs = path.join(filmDir, 'engine', 'templates.mjs');
const stage = path.join(filmDir, 'templates', 'stage.html');

if (fs.existsSync(frag)) { console.error('模板片段已存在：' + path.relative(filmDir, frag)); process.exit(1); }
let s = fs.readFileSync(tplmjs, 'utf8');
if (s.includes('"' + id + '":') || s.includes("'" + id + "':")) { console.error('TEMPLATES 里已有这个 id：' + id); process.exit(1); }
const tStart = s.indexOf('export const TEMPLATES = {');
if (tStart < 0) { console.error('templates.mjs 里找不到 TEMPLATES'); process.exit(1); }
const tEnd = s.indexOf('\n};', tStart);
if (tEnd < 0) { console.error('TEMPLATES 结束标记找不到'); process.exit(1); }
const entry = '  "' + id + '": { name: ' + JSON.stringify(name) + ', selector: ' + JSON.stringify(selector) + ', props: [] },\n';
let newS = s.slice(0, tEnd + 1) + entry + s.slice(tEnd + 1);

let newStage = fs.readFileSync(stage, 'utf8').replace(/\r\n/g, '\n');
if (slot) {
  const anchor = slot === 'xp' ? '  {{ime.legacy}}\n</div>' : '  {{ime.modern}}\n</div>';
  if (!newStage.includes(anchor)) { console.error('stage.html 里找不到 ' + slot + ' 的插入点'); process.exit(1); }
  newStage = newStage.replace(anchor, anchor.replace('\n</div>', '\n  {{' + id + '}}\n</div>'), 1);
}
const fragContent = [
  '<!-- 新模板 ' + id + '（由 new-template.mjs 生成）-->',
  '<div class="' + id.replace(/\./g, '-') + '" data-template="' + id + '">',
  '  <!-- 在这里写你的界面 HTML；文字节点加 data-prop 属性绑定 props（键需要在 templates.mjs 里登记） -->',
  '</div>',
  ''
].join('\n');

if (dry) {
  console.log('[dry-run] 将创建', path.relative(filmDir, frag));
  console.log('[dry-run] templates.mjs 追加：', entry.trim());
  if (slot) console.log('[dry-run] stage.html 插入 {{' + id + '}} 到 ' + slot);
  process.exit(0);
}
fs.writeFileSync(frag, fragContent, 'utf8');
fs.writeFileSync(tplmjs, newS, 'utf8');
fs.writeFileSync(stage, newStage, 'utf8');
console.log('✓ 已生成模板片段：' + path.relative(filmDir, frag));
console.log('✓ 已在 TEMPLATES 登记：' + id + '（props 先为空）');
if (slot) console.log('✓ 已在 stage.html 的 ' + slot + ' 插入 {{' + id + '}}');
console.log('下一步：1) 编辑片段 HTML  2) 需要文字 props 就登记到 PROP_DEFAULTS + TEMPLATES[id].props  3) node film/engine/make.mjs');
