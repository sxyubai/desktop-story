#!/usr/bin/env node
// loop.mjs 的模型修复适配器（D2）：读 feedback → 调 OpenAI-compatible chat/completions → 把修好的 JSON 写回剧本。
// 用法：先设环境变量：
//   LLM_BASE_URL=https://api.openai.com/v1   （任意 OpenAI 兼容端点，如 DeepSeek: https://api.deepseek.com/v1）
//   LLM_API_KEY=sk-...      LLM_MODEL=deepseek-chat
// 然后：
//   $env:FIXER_CMD = "node film/engine/fixer_http.mjs {story} {report}"
//   node film/engine/loop.mjs --story film/stories/xxx.json --max 3
// 注意：只允许改剧本 JSON；模型返回不是合法 JSON 时会拒绝写入并退出 1（原文件不动）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('fixer_http.mjs：需要环境变量 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL；参数 [story] [feedback.json]（缺省取 STORY_FILE / FEEDBACK_JSON）');
  process.exit(0);
}
const engineDir = path.dirname(fileURLToPath(import.meta.url));
const filmDir = path.resolve(engineDir, '..');
const storyPath = path.resolve(argv[0] || process.env.STORY_FILE || '');
const reportPath = path.resolve(argv[1] || process.env.FEEDBACK_JSON || '');
const base = (process.env.LLM_BASE_URL || '').replace(/\/+$/, '');
const key = process.env.LLM_API_KEY || '';
const model = process.env.LLM_MODEL || '';
if (!storyPath || !fs.existsSync(storyPath)) { console.error('找不到剧本：' + storyPath); process.exit(1); }
if (!reportPath || !fs.existsSync(reportPath)) { console.error('找不到 feedback.json：' + reportPath); process.exit(1); }
if (!base || !key || !model) { console.error('缺少环境变量 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL'); process.exit(1); }

const storyText = fs.readFileSync(storyPath, 'utf8');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const guidePath = path.join(engineDir, 'STORY_GUIDE.md');
const guide = fs.existsSync(guidePath) ? fs.readFileSync(guidePath, 'utf8').slice(0, 7000) : '';
const sys = [
  '你是桌面剧剧本修复器。只输出修复后的完整 JSON 剧本（不要解释、不要 Markdown 围栏）。',
  '规则：保留所有合法内容；只按 errors 修正（未知动作/未知字段/时间顺序/字数/锚点名/必需 props 等）。',
  '如果不会修某条，保持原样。JSON 顶层必须有 meta / props / lists / images / cursorStart / camera / beats。',
  guide ? '【剧本指南节选】\n' + guide : '',
].join('\n');
const user = [
  '【当前剧本 JSON】', storyText,
  '', '【校验错误（必须逐条修复）】', ...(report.errors || []).map((e, i) => (i + 1) + '. ' + e),
  '', '【警告（尽量修）】', ...(report.warnings || []).map((w, i) => (i + 1) + '. ' + w),
  '', '请返回修复后的完整 JSON。',
].join('\n');

async function main() {
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({ model, temperature: 0.2, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] }),
  });
  if (!res.ok) { console.error('LLM 请求失败：HTTP ' + res.status + ' ' + (await res.text()).slice(0, 300)); process.exit(1); }
  const data = await res.json();
  let content = data?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) content = content.map(p => p.text || '').join('');
  if (typeof content !== 'string') { console.error('LLM 返回里没有 choices[0].message.content'); process.exit(1); }
  content = content.trim();
  const fence = content.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/);
  if (fence) content = fence[1].trim();
  let obj;
  try { obj = JSON.parse(content); } catch (e) { console.error('模型返回的不是合法 JSON，拒绝写回：' + e.message); process.exit(1); }
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.beats)) { console.error('模型返回的 JSON 缺 beats，拒绝写回'); process.exit(1); }
  fs.writeFileSync(storyPath + '.bak', storyText, 'utf8');
  fs.writeFileSync(storyPath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
  console.log('✓ fixer_http：已把修复后的剧本写回 ' + storyPath + '（旧版备份 .bak）');
}
main().catch(e => { console.error('fixer_http 失败：' + e.message); process.exit(1); });
