// 引擎 MVP 回归测试：node film/engine/test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileStory, autoSchedule } from './compile.mjs';
import { validateStory, validateCompiled } from './validate.mjs';
import { lintTemplateDom } from './domlint.mjs';

const d = path.dirname(fileURLToPath(import.meta.url));
const storyPath = path.join(d, '..', 'stories', 'ep01_first60.json');
const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
let n = 0;
const ok = (name) => { n++; console.log('✓ ' + name); };
const clone = (o) => JSON.parse(JSON.stringify(o));

// 1) 样例剧本必须通过校验
const v = validateStory(story);
assert.equal(v.ok, true, v.errors.join('\n'));
ok('validateStory：ep01_first60 通过（beats=' + story.beats.length + '，警告=' + v.warnings.length + '）');

{
  const mixed = clone(story);
  const xp = mixed.beats.filter(b => b.act === 'ime' && b.target === 'xpqq');
  xp[0].scheme = 'classic';
  assert.equal(validateStory(mixed).ok,true);
  const compiled = compileStory(mixed);
  assert.deepEqual(compiled.timeline.ime.filter(b => b.target === 'xpqq').slice(0,2).map(b => b.scheme), ['classic','legacy']);
  assert.deepEqual(compiled.sfx,compileStory(story).sfx);
  xp[0].target = 'gpt';
  assert.equal(validateStory(mixed).ok,false);
  ok('XP 双框和旧版可逐条切换，保留原按键时序');
}

// 2) 编译产物必须与基线快照深相等（快照 = 当前 v2 剧本的编译结果；改剧本后要同步重生成）
const { timeline, sfx } = compileStory(story);
const exp = JSON.parse(fs.readFileSync(path.join(d, 'tests', 'expected_ep01_first60.json'), 'utf8'));
assert.deepEqual(timeline, exp);
ok('compileStory：与基线快照逐字段相等（tests/expected_ep01_first60.json）');
assert.equal(timeline.camera.length, 20);
assert.ok(timeline.camera.some(k => k.zoom > 1.2));
ok('compileStory：镜头关键帧 20 条（含放大 1.5–1.6×）');

// 3) 编译产后体检
const vc = validateCompiled(timeline);
assert.equal(vc.ok, true, vc.errors.join('\n'));
ok('validateCompiled：通过');

// 4) 音效事件表的基本构成（与 audio.py 对账）
const count = (k) => sfx.events.filter(e => e.kind === k).length;
assert.equal(count('key'), 97);   // 长句改为逐词输入法：字母 50 + 选词 10 + 标点 3
assert.equal(count('mouse'), 6);
assert.equal(count('qq_msg'), 8);
assert.equal(count('qq_online'), 1);
assert.equal(count('glitch'), 1);
assert.equal(count('boot'), 1);
assert.equal(count('heartbeat'), 1);
assert.equal(count('ai_tick'), 0);   // 2026-12-18：AI 流式轻响已取消
assert.equal(sfx.events.length, 115);
// RNG 抽样顺序：第一条事件应是 7.0s 的 qq「？」
assert.equal(sfx.events[0].kind, 'key');
assert.equal(sfx.events[0].at, 7);
ok('sfx 事件：115 条（key 97 / mouse 6 / qq_msg 8 / ai_tick 0（已取消）/ 其它）');

// 5) 校验器要能抓住坏剧本
const bad1 = clone(story); bad1.beats.push({ act: 'fly', at: 1 });
const r1 = validateStory(bad1);
assert.equal(r1.ok, false);
assert.ok(r1.errors.some(e => e.includes('未知动作')));
ok('validateStory：未知动作被拦截');

const bad2 = clone(story); bad2.beats.push({ act: 'subtitle', at: 1, until: 2, text: '这是一条故意写得很长很长很长很长很长很长很长的字幕用来测试长度限制' });
const r2 = validateStory(bad2);
assert.equal(r2.ok, false);
assert.ok(r2.errors.some(e => e.includes('字幕太长')));
ok('validateStory：超长字幕被拦截');

const bad3 = clone(story); bad3.beats.push({ act: 'click', at: 5, target: 'nonexistent' });
const r3 = validateStory(bad3);
assert.equal(r3.ok, false);
assert.ok(r3.errors.some(e => e.includes('未知 click target')));
ok('validateStory：坏的锚点被拦截');

const noToast = clone(story); noToast.beats = noToast.beats.filter(b => b.act !== 'toast');
const cNoToast = compileStory(noToast);
assert.equal(validateCompiled(cNoToast.timeline).ok, true);
assert.equal(cNoToast.timeline.T.toastIn, null);
ok('validateCompiled：按需体检 —— 去掉 toast 的剧本不再因 T.toastIn=null 被误判失败');
{
  const broken = clone(cNoToast.timeline); delete broken.qqMsgs;
  const vb = validateCompiled(broken);
  assert.equal(vb.ok, false);
  assert.ok(vb.errors.some(e => e.includes('缺少数组 qqMsgs')));
  ok('validateCompiled：编译产物缺数组（qqMsgs）时体检失败');
}

const bad5 = clone(story); bad5.camera.push({ at: 59.9, zoom: 4, focus: 'nowhere' });
const r5 = validateStory(bad5);
assert.equal(r5.ok, false);
assert.ok(r5.errors.some(e => e.includes('zoom')) && r5.errors.some(e => e.includes('focus')));
ok('validateStory：坏镜头（zoom/focus 越界）被拦截');

// 6) props（模板文字数据化）与字幕自动时长
assert.equal(timeline.props['toast.title'], '陈屿');
assert.equal(Object.keys(timeline.props).length, 92);
assert.ok(!('qq.firstMsg' in timeline.props) && !('qq.reply' in timeline.props));
ok('compileStory：92 个 props 进入 TL.props（清理 21 个死键后 66 个 + S6 新模板 26 个）');

const reg = await import('./templates.mjs');
{
  const all = new Set();
  for (const t of Object.values(reg.TEMPLATES)) for (const k of t.props) all.add(k);
  for (const k of Object.keys(story.props)) assert.ok(all.has(k), '模板注册表缺少 prop: ' + k);
  for (const [k, v] of Object.entries(story.props)) assert.equal(reg.PROP_DEFAULTS[k], v);
  ok('templates.mjs：9 个模板 / ' + all.size + ' 个 prop 键覆盖剧本，默认值一致');
  const regsrc = fs.readFileSync(path.join(d, '..', 'site', 'js', 'registry.js'), 'utf8');
  const regObj = JSON.parse(regsrc.slice(regsrc.indexOf('{'), regsrc.lastIndexOf('}') + 1));
  assert.deepEqual(Object.keys(regObj.anchors).sort(), [...reg.ANCHOR_NAMES].sort());
  for (const k of Object.keys(reg.CLICK_ANCHORS)) assert.deepEqual(regObj.clickAnchors[k], reg.CLICK_ANCHORS[k]);
  assert.equal(regObj.props['toast.title'], '陈屿');
  ok('registry.js 与 templates.mjs 同步：' + reg.ANCHOR_NAMES.length + ' 个镜头锚点 + ' + Object.keys(reg.CLICK_ANCHORS).length + ' 个点击锚点 + ' + Object.keys(regObj.props).length + ' props');
}
assert.equal(timeline.autoCursor, true);
assert.equal(timeline.mouse.length, 0);
assert.equal(timeline.clickTargets.length, 6);
ok('自动鼠标寻址：无 cursor 关键帧 → autoCursor=true、clickTargets 6 条');
{
  const w = clone(story); w.props['no.such.key'] = 'x';
  assert.ok(validateStory(w).warnings.some(x => x.includes('未在模板注册表')));
  ok('validateStory：未登记的 props 键给出警告');
}

const bad6 = clone(story); bad6.props['bad'] = 123;
assert.equal(validateStory(bad6).ok, false);
ok('validateStory：props 非字符串被拦截');

const auto = clone(story);
auto.beats = auto.beats.filter(b => b.act !== 'subtitle');
auto.beats.push({ act: 'subtitle', at: 1, text: '自动时长字幕测试' });
const ca = compileStory(auto);
const lastSub = ca.timeline.subs[ca.timeline.subs.length - 1];
assert.ok(lastSub[1] > lastSub[0] + 1.3 && lastSub[1] < lastSub[0] + 4.5);
ok('compileStory：subtitle 不写 until 时自动估时长（' + (lastSub[1] - lastSub[0]).toFixed(2) + 's）');

// 7) 自动排时间（flow 模式）
{
  const auto = { meta: { fps: 25, duration: 'auto' }, autoSchedule: true, beats: [
    { act: 'subtitle', text: '第一句自动字幕' },
    { act: 'type', target: 'gpt', iv: 0.1, text: '你好' },
    { act: 'send', target: 'gpt' },
    { act: 'gpt_reply', segs: ['有三种可能。', { text: '账号被盗。' }] },
    { act: 'ime', scheme: 'sogou', target: 'gpt', iv: 0.085, pinyin: 'xiexie', groups: ['xie', 'xie'], candidates: ['谢谢', '写写'], commit: '谢谢' },
    { act: 'fade' },
  ] };
  const nm = autoSchedule(auto);
  assert.equal(nm.beats[0].at, 0);
  assert.ok(nm.beats[1].at > nm.beats[0].until);
  assert.ok(nm.beats[3].segs[0].t1 > nm.beats[3].segs[0].t0);
  assert.ok(nm.beats[4].selectAt > nm.beats[4].at);
  assert.ok(nm.meta.duration >= 5);
  const va = validateStory(nm); assert.equal(va.ok, true, va.errors.join('\n'));
  const cc = compileStory(nm);
  assert.ok(cc.timeline.ime[0].end > cc.timeline.ime[0].selectAt);
  ok('autoSchedule：省略 at 自动排程（字幕/打字/回复/输入法/fade，duration=' + nm.meta.duration + 's）');
}

// 8) lists / images
assert.equal(timeline.lists['qq.sessions'].length, 4);
assert.equal(timeline.lists['xp.friends'].length, 9);
assert.equal(timeline.images['xp.wall'], 'assets/xp_bliss.png');
ok('lists/images：4 个其他会话、9 个好友、3 个图片资源进入 TL');
{
  const badL = clone(story); badL.lists['qq.sessions'] = 'x';
  assert.equal(validateStory(badL).ok, false);
  ok('validateStory：lists 非数组被拦截');
}

// 9) C2：autoSchedule 升级（times 相对偏移 / beat.focus 自动镜头 / overlap）
{
  const a2 = { meta: { fps: 25, duration: 'auto' }, autoSchedule: true, beats: [
    { act: 'subtitle', text: '自动镜头测试字幕', focus: 'gpt.compose', zoom: 1.5 },
    { act: 'type', target: 'gpt', iv: 0.1, text: '你好', times: [0, 0.12, 0.3] },
    { act: 'send', target: 'gpt' },
    { act: 'gpt_reply', segs: ['好。'], overlap: 0.2 },
  ] };
  const n2 = autoSchedule(clone(a2));
  assert.ok(Array.isArray(n2.beats[1].times) && n2.beats[1].times.length === 3);
  assert.ok(n2.beats[1].times[0] >= n2.beats[1].at - 1e-6, 'times 应转成绝对时间');
  assert.ok(Array.isArray(n2.camera) && n2.camera.length >= 4, 'beat.focus 应生成 camera 关键帧');
  assert.ok(n2.camera.some(k => k.focus === 'gpt.compose' && k.zoom === 1.5));
  assert.ok(n2.beats[3].at <= n2.beats[2].at + 1e-6, 'overlap 应让下一 beat 与前一个重叠');
  ok('autoSchedule C2：type.times 相对偏移 / beat.focus 自动镜头 / overlap 重叠');
}

// 10) A1：world_switch 数组化（可多次切换；旧 T.* 字段只反映第一次切换）
{
  assert.ok(Array.isArray(timeline.worldSwitches));
  assert.deepEqual(timeline.worldSwitches, [{ at: 36.5, to: 'xp', fx: { glitchAt: 35, whiteAt: 35.85, blackAt: 36.22, fullAt: 37 } }]);
  assert.equal(timeline.T.xpOn, timeline.worldSwitches[0].at);
  ok('world_switch 数组化：ep01 编译出 1 条切换（{at,to,fx}），旧 T.* 字段同步保留');

  const multi = {
    meta: { fps: 25, duration: 20 },
    beats: [
      { act: 'world_switch', at: 6, to: 'xp', fx: { glitchAt: 4.5, whiteAt: 5.35, blackAt: 5.72, fullAt: 6.5 } },
      { act: 'world_switch', at: 12, to: 'w11', fx: { glitchAt: 10.5, whiteAt: 11.35, blackAt: 11.72, fullAt: 12.5 } },
    ],
  };
  const vm = validateStory(multi);
  assert.equal(vm.ok, true, vm.errors.join('\n'));
  assert.ok(!vm.errors.some(e => e.includes('world_switch')), '不应再限制 world_switch 次数');
  const cm = compileStory(multi);
  assert.equal(cm.timeline.worldSwitches.length, 2);
  assert.deepEqual(cm.timeline.worldSwitches[0], { at: 6, to: 'xp', fx: multi.beats[0].fx });
  assert.deepEqual(cm.timeline.worldSwitches[1], { at: 12, to: 'w11', fx: multi.beats[1].fx });
  assert.equal(cm.sfx.events.filter(e => e.kind === 'glitch').length, 2);
  assert.equal(cm.sfx.events.filter(e => e.kind === 'boot').length, 2);
  assert.equal(cm.timeline.T.xpOn, 6);
  assert.equal(cm.timeline.T.glitch, 4.5);
  assert.equal(cm.timeline.T.xpFull, 6.5);
  ok('world_switch：允许多次切换（xp → w11），每次进 TL.worldSwitches 并各配 glitch + boot；旧字段只取第一次');

  const badTo = clone(multi); badTo.beats[1].to = 'mac';
  const vt = validateStory(badTo);
  assert.equal(vt.ok, false);
  assert.ok(vt.errors.some(e => e.includes('world_switch.to')));
  ok('validateStory：world_switch.to 非 xp / w11 被拦截');
}

// 11) A1：现代 QQ 通用消息流（TL.qqMsgs 数据驱动，不再依赖 msg1/qqSend2 静态两块）
{
  assert.ok(Array.isArray(timeline.qqMsgs));
  assert.deepEqual(timeline.qqMsgs, [
    { at: 6.4, self: false, from: '陈屿', text: '北哥，在吗。', chat: '陈屿' },
    { at: 33.95, self: true, from: '北', text: '陈屿？', chat: '陈屿' },
  ]);
  ok('QQ 通用消息流：ep01 编译出 2 条（陈屿 6.4s 来消息 + 自己在 33.95s 发送「陈屿？」）');

  const qstory = {
    meta: { fps: 25, duration: 30 },
    cast: { bei: { name: '顾北', qqName: '北' } },
    beats: [
      { act: 'msg', chat: 'qq', at: 1, from: '陈屿', text: '在吗' },
      { act: 'msg', chat: 'qq', at: 2, from: '陈屿', text: '在不在' },
      { act: 'type', target: 'qq', at: 3, iv: 0.1, text: '在', eraseAt: 3.5 },
      { act: 'type', target: 'qq', at: 4, iv: 0.1, text: '来了' },
      { act: 'send', target: 'qq', at: 5 },
      { act: 'ime', scheme: 'sogou', target: 'qq', at: 6, iv: 0.1, pinyin: 'hao', groups: ['hao'], showAt: 6.1, selectAt: 6.4, candidates: ['好'], commit: '好', tail: { at: 6.5, text: '！' }, end: 7 },
      { act: 'send', target: 'qq', at: 7 },
      { act: 'msg', chat: 'qq', at: 8, from: '陈屿', text: '等你' },
      { act: 'msg', chat: 'qq', at: 9, from: '北', text: '自己写的消息不出提示音' },
    ],
  };
  const vq = validateStory(qstory);
  assert.equal(vq.ok, true, vq.errors.join('\n'));
  const cq = compileStory(qstory);
  assert.deepEqual(cq.timeline.qqMsgs, [
    { at: 1, self: false, from: '陈屿', text: '在吗', chat: '陈屿' },
    { at: 2, self: false, from: '陈屿', text: '在不在', chat: '陈屿' },
    { at: 5, self: true, from: '北', text: '来了', chat: '陈屿' },   // 被 eraseAt 清掉的「在」不算
    { at: 7, self: true, from: '北', text: '好！', chat: '陈屿' },   // ime.end == send.at：先读取发送、再清空
    { at: 8, self: false, from: '陈屿', text: '等你', chat: '陈屿' },
    { at: 9, self: true, from: '北', text: '自己写的消息不出提示音', chat: '陈屿' },
  ]);
  assert.equal(cq.sfx.events.filter(e => e.kind === 'qq_msg' && e.tag === 'qq_msg').length, 3);
  ok('QQ 通用消息流：多条来消息 / 多次发送（草稿经 eraseAt 清空、输入法 commit+tail、end==send）/ 自己消息不出提示音');
}

// 12) B2：模板 / 剧情 DOM 体检 —— 未使用 props 与孤立锚点告警
{
  const indexHtml = fs.readFileSync(path.join(d, '..', 'site', 'index.html'), 'utf8');
  const clean = lintTemplateDom(story, indexHtml);
  assert.deepEqual(clean.errors, []);
  assert.deepEqual(clean.warnings, []);
  ok('DOM 体检（B2）：ep01 装配后的模板无未使用 props / 孤立锚点告警');

  const noNode = indexHtml.replace('data-prop="qq.search"', 'data-x="qq.search"');
  assert.notEqual(noNode, indexHtml);
  const lu = lintTemplateDom(story, noNode);
  assert.equal(lu.errors.length, 0);
  assert.ok(lu.warnings.some(w => w.includes('（模板未使用 props）') && w.includes('qq.search')));
  assert.ok(lu.warnings.some(w => w.includes('（未使用 props）') && w.includes('剧本 props') && w.includes('qq.search')));
  ok('DOM 体检（B2）：模板缺 data-prop 节点 → 模板侧与剧本侧都告警「未使用 props」');

  const badProp = indexHtml.replace('data-prop="qq.search"', 'data-prop="qq.notRegistered"');
  const lb = lintTemplateDom(story, badProp);
  assert.ok(lb.errors.some(e => e.includes('qq.notRegistered') && e.includes('未在 PROP_DEFAULTS')));
  ok('DOM 体检（B2）：HTML 里未登记的 data-prop 被报错');

  const gone = indexHtml.replace('id="qq-chat"', 'id="qq-chat-gone"');
  assert.notEqual(gone, indexHtml);
  const la = lintTemplateDom(story, gone);
  assert.equal(la.errors.length, 0);
  assert.ok(la.warnings.some(w => w.includes('（孤立锚点）') && w.includes('锚点 xp.chat') && w.includes('#qq-chat')));
  const laStory = lintTemplateDom({ beats: [], camera: [{ at: 0, zoom: 1, focus: 'xp.chat' }] }, gone);
  assert.ok(laStory.warnings.some(w => w.includes('camera[0].focus "xp.chat"') && w.includes('（孤立锚点）')));
  ok('DOM 体检（B2）：注册锚点的节点不存在 → 孤立锚点告警（注册表侧 + camera.focus 引用侧）');

  const capGone = indexHtml.replace('data-anchor="taskbar.qq"', 'data-anchor="taskbar.qq.renamed"');
  assert.notEqual(capGone, indexHtml);
  const lc = lintTemplateDom(story, capGone);
  assert.equal(lc.errors.length, 0);
  assert.ok(lc.warnings.some(w => w.includes('（孤立锚点）') && w.includes('点击锚点 taskbar.qq')));
  assert.ok(lc.warnings.some(w => w.includes('（孤立锚点）') && w.includes('click.target "taskbar.qq"')));
  assert.ok(lc.warnings.some(w => w.includes('（孤立锚点）') && w.includes('taskbar.qq.renamed') && w.includes('未在 CLICK_ANCHOR_SELECTORS 登记')));
  ok('DOM 体检（B2）：点击锚点 data-anchor 缺失/未登记 → 孤立锚点告警（注册表侧 + click.target 引用侧 + DOM 侧）');
}

// 13) C3：audio.py 参数化（事件表携带 dur/相位；函数按参数合成）
{
  const g = sfx.events.find(e => e.kind === 'glitch');
  assert.deepEqual(g, { kind: 'glitch', at: 35, gain: 0.85, dur: 2, whiteAt: 35.85, blackAt: 36.22, switchAt: 36.5 });
  const b = sfx.events.find(e => e.kind === 'boot');
  assert.equal(b.at, 36.5); assert.equal(b.dur, 3.6);
  const h = sfx.events.find(e => e.kind === 'heartbeat');
  assert.deepEqual(h, { kind: 'heartbeat', at: 53.3, gain: 0.3, dur: 6, beats: 6, interval: 0.95, fadeFrom: 0.25 });
  ok('C3 事件表：ep01 的 glitch 带 dur/whiteAt/blackAt/switchAt，boot 带 dur，heartbeat 带 dur/beats/interval/fadeFrom');

  const c3 = { meta: { fps: 25, duration: 30 }, beats: [
    { act: 'world_switch', at: 6, to: 'xp', fx: { glitchAt: 4.5, whiteAt: 5, blackAt: 5.5, fullAt: 6.5 }, bootDur: 2 },
    { act: 'world_switch', at: 12, to: 'w11', fx: { glitchAt: 10, whiteAt: 10.5, blackAt: 11, fullAt: 12.5 }, bootDur: 1.2 },
    { act: 'heartbeat', at: 20, gain: 0.2, dur: 3.8, beats: 4, interval: 0.8, fadeFrom: 0.5 },
  ] };
  const vc3 = validateStory(c3);
  assert.equal(vc3.ok, true, vc3.errors.join('\n'));
  const cc3 = compileStory(c3);
  assert.deepEqual(cc3.sfx.events.filter(e => e.kind === 'glitch').map(e => [e.at, e.dur, e.whiteAt, e.blackAt, e.switchAt]), [[4.5, 2, 5, 5.5, 6], [10, 2.5, 10.5, 11, 12]]);
  assert.deepEqual(cc3.sfx.events.filter(e => e.kind === 'boot').map(e => [e.at, e.dur]), [[6, 2], [12, 1.2]]);
  assert.deepEqual(cc3.sfx.events.filter(e => e.kind === 'heartbeat'), [{ kind: 'heartbeat', at: 20, gain: 0.2, dur: 3.8, beats: 4, interval: 0.8, fadeFrom: 0.5 }]);
  ok('C3 参数化：两次 world_switch（不同 fx / bootDur）与自定义 heartbeat 都按 beat 写入事件表');

  const badC3 = clone(c3); badC3.beats[2].beats = 0; badC3.beats[2].fadeFrom = 2; badC3.beats[0].bootDur = -1;
  const vb = validateStory(badC3);
  assert.equal(vb.ok, false);
  assert.ok(vb.errors.some(e => e.includes('bootDur')) && vb.errors.some(e => e.includes('beats')) && vb.errors.some(e => e.includes('fadeFrom')));
  ok('validateStory：bootDur / heartbeat 参数非法被拦截');

  const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const audioPath = path.join(d, '..', 'tools', 'audio.py').split(path.sep).join('/');
  const pySrc = [
    'import importlib.util, numpy as np',
    'spec = importlib.util.spec_from_file_location("film_audio", ' + JSON.stringify(audioPath) + ')',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'SR = m.SR',
    'g = m.make_glitch(34.5, 1.9, 35.35, 35.72, 36.0); g2 = m.make_glitch(35.0, 2.0, 35.85, 36.22, 36.5)',
    'assert len(g) == int(1.9 * SR) and len(g2) == int(2.0 * SR) and not np.array_equal(g, g2)',
    'b = m.make_boot(3.6); b2 = m.make_boot(1.2)',
    'assert len(b) == int(3.6 * SR) and len(b2) == int(1.2 * SR) and not np.array_equal(b, b2)',
    'h = m.make_heartbeat(6.0, 6, 0.95, 0.25); h2 = m.make_heartbeat(3.8, 4, 0.8, 0.5)',
    'assert len(h) == int(6.0 * SR) and len(h2) == int(3.8 * SR) and not np.array_equal(h, h2)',
    'print("AUDIO_PARAM_OK")',
  ].join('\n');
  const pr = spawnSync(py, ['-X', 'utf8', '-c', pySrc], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  assert.equal(pr.status, 0, 'audio.py 函数检查失败: ' + (pr.error ? pr.error.message : (pr.stderr || pr.stdout)));
  assert.ok(String(pr.stdout).includes('AUDIO_PARAM_OK'));
  ok('audio.py 函数：make_glitch / make_boot / make_heartbeat 接受事件参数（长度随 dur/beats 变化、波形随参数变化）');
}

// 14) S1：任意条数的 gpt_reply / typing_indicator（槽位限制解除）
{
  const many = { meta: { fps: 25, duration: 30 }, beats: [
    { act: 'gpt_reply', at: 1, segs: [{ t0: 1.1, t1: 2, text: '一' }] },
    { act: 'typing_indicator', at: 2.5, until: 3 },
    { act: 'gpt_reply', at: 3.2, segs: [{ t0: 3.3, t1: 4, text: '二' }] },
    { act: 'typing_indicator', at: 4.5, until: 5 },
    { act: 'gpt_reply', at: 5.2, segs: [{ t0: 5.3, t1: 6, text: '三' }] },
    { act: 'typing_indicator', at: 6.5, until: 7 },
  ] };
  const vm = validateStory(many);
  assert.equal(vm.ok, true, vm.errors.join('\n'));
  const cm = compileStory(many);
  assert.equal(cm.timeline.gptReplies.length, 3);
  assert.equal(cm.timeline.typingIndicators.length, 3);
  assert.equal(cm.timeline.reply1.length && cm.timeline.reply2.length, 1);
  assert.equal(cm.timeline.typingInd2[1], 5);
  assert.equal(validateCompiled(cm.timeline).ok, true, validateCompiled(cm.timeline).errors.join('\n'));
  ok('S1 解除槽位限制：3 条 gpt_reply / 3 段 typing_indicator 通过校验、全部进入数组，旧字段只保留前两段');
}

// 15) S1：最小新故事（只有 subtitle + fade）可以直接通过校验 + 编译体检 + make --check
{
  const fixturePath = path.join(d, 'tests', 'fixtures', 'minimal_story.json');
  const mini = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const vmin = validateStory(mini);
  assert.equal(vmin.ok, true, vmin.errors.join('\n'));
  const cmin = compileStory(mini);
  assert.equal(cmin.timeline.subs.length, 1);
  assert.equal(cmin.timeline.worldSwitches.length, 0);
  assert.equal(cmin.timeline.qqMsgs.length, 0);
  const vcmin = validateCompiled(cmin.timeline);
  assert.equal(vcmin.ok, true, vcmin.errors.join('\n'));
  const mr = spawnSync(process.execPath, [path.join(d, 'make.mjs'), '--story', fixturePath, '--check', '--json'], { encoding: 'utf8' });
  assert.equal(mr.status, 0, (mr.stderr || '') + (mr.stdout || ''));
  const rep = JSON.parse(mr.stdout.slice(mr.stdout.indexOf('{'), mr.stdout.lastIndexOf('}') + 1));
  assert.equal(rep.ok, true);
  assert.deepEqual(rep.errors, []);
  ok('S1 最小新故事：只有 subtitle + fade 也能过 make --check（不再被样片固定动作清单拦住）');
}

// 16) S2：audio.py 通用化（时长/输出由事件表 meta 决定；环境声 / 外部片段 / 全片淡出；ep01 音频 golden）
{
  assert.equal(sfx.meta.duration, 60);
  assert.equal(sfx.meta.fadeOut, 58.9);
  assert.equal(sfx.meta.fadeUntil, 59.85);
  const mini = JSON.parse(fs.readFileSync(path.join(d, 'tests', 'fixtures', 'minimal_story.json'), 'utf8'));
  const cmini = compileStory(mini);
  assert.equal(cmini.sfx.meta.duration, 6);
  assert.equal(cmini.sfx.meta.fadeOut, 5);
  assert.equal(cmini.sfx.meta.fadeUntil, 5.8);
  ok('S2 sfx meta：duration / fadeOut / fadeUntil 来自剧本（ep01: 60s, 58.9→59.85；minimal: 6s, 5→5.8）');

  const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const audioPath = path.join(d, '..', 'tools', 'audio.py').split(path.sep).join('/');
  const bankDir = path.join(d, '..', 'assets_audio_src', 'user_keys');
  const sampleWav = path.join(bankDir, fs.readdirSync(bankDir).find(f => f.endsWith('.wav'))).split(path.sep).join('/');
  const pySrc = [
    'import importlib.util, numpy as np',
    'spec = importlib.util.spec_from_file_location("film_audio", ' + JSON.stringify(audioPath) + ')',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'SR = m.SR',
    'rain = m.make_ambient(1.2, "rain", 0.1, 0.2); wind = m.make_ambient(1.2, "wind", 0.0, 0.0); hiss = m.make_ambient(0.3, "hiss", 0.0, 0.0)',
    'assert len(rain) == int(1.2 * SR) and len(wind) == int(1.2 * SR) and len(hiss) == int(0.3 * SR)',
    'assert not np.array_equal(rain, wind) and rain[0] == 0.0 and float(np.abs(rain[-1])) < 1e-4',
    'p = np.ones(SR, dtype=np.float32)',
    'f = m.apply_master_fade(p, 1.0, 0.5, 0.8)',
    'assert f[0] == 1.0 and abs(float(f[int(0.65 * SR)]) - 0.5) < 0.01 and f[-1] == 0.0',
    'assert m.apply_master_fade(p, 1.0, None, None) is p',
    'c = m.shape_clip(np.ones(4800, dtype=np.float32) * 0.5, gain=0.5, fade_in=0.05, fade_out=0.05, loop=True, dur=0.2)',
    'assert len(c) == int(0.2 * SR) and c[0] == 0.0 and c[-1] == 0.0',
    'assert np.allclose(c[3000:6000], 0.25)',
    'clip = m.load_clip(' + JSON.stringify(sampleWav) + ')',
    'assert len(clip) > 0 and clip.dtype == np.float32',
    'print("AUDIO_GENERIC_OK")',
  ].join('\n');
  const pr = spawnSync(py, ['-X', 'utf8', '-c', pySrc], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  assert.equal(pr.status, 0, 'audio.py 通用函数检查失败: ' + (pr.error ? pr.error.message : (pr.stderr || pr.stdout)));
  assert.ok(String(pr.stdout).includes('AUDIO_GENERIC_OK'));
  ok('S2 audio.py 函数：make_ambient（rain/wind/hiss）、shape_clip（循环/淡入淡出）、apply_master_fade、load_clip（ffmpeg 解码真实样本）');

  const tmpDir = fs.mkdtempSync(path.join(d, '..', 'out', 'test-s2-'));
  try {
    const evPath = path.join(tmpDir, 'events.json');
    const wavPath = path.join(tmpDir, 'mini.wav');
    fs.writeFileSync(evPath, JSON.stringify({ meta: { duration: 1.5, fadeOut: 1.0, fadeUntil: 1.4 }, events: [
      { kind: 'ambient', at: 0, dur: 0.6, gain: 0.2, flavor: 'rain', fadeIn: 0.05, fadeOut: 0.05 },
      { kind: 'boot', at: 0.2, gain: 0.3, dur: 0.8 },
    ] }));
    const ar = spawnSync(py, ['-X', 'utf8', path.join(d, '..', 'tools', 'audio.py'), '--events', evPath, '--out', wavPath], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    assert.equal(ar.status, 0, (ar.stderr || '') + (ar.stdout || ''));
    const wb = fs.readFileSync(wavPath);
    assert.equal(wb.toString('ascii', 0, 4), 'RIFF');
    const sr = wb.readUInt32LE(24), ch = wb.readUInt16LE(22), dataSize = wb.readUInt32LE(40);
    assert.equal(sr, 48000); assert.equal(ch, 2);
    assert.equal(dataSize / (ch * 2), Math.round(1.5 * 48000));
    ok('S2 audio.py --events/--out：WAV 时长由 meta.duration 决定（1.5s 临时事件表 → 72000 帧），ambient + boot 参与合成');

    const epWav = path.join(tmpDir, 'ep01.wav');
    const er = spawnSync(py, ['-X', 'utf8', path.join(d, '..', 'tools', 'audio.py'), '--out', epWav], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    assert.equal(er.status, 0, (er.stderr || '') + (er.stdout || ''));
    const hash = crypto.createHash('sha256').update(fs.readFileSync(epWav)).digest('hex');
    const expected = fs.readFileSync(path.join(d, 'tests', 'expected_sfx_sha256.txt'), 'utf8').trim().split(/\s+/)[0];
    assert.equal(hash, expected, 'ep01 sfx.wav 与 golden 不一致：若有意改了音效/音频代码，请重跑 audio.py 并更新 engine/tests/expected_sfx_sha256.txt');
    ok('S2 音频 golden：ep01 重合成结果与 expected_sfx_sha256.txt 一致（sha256 ' + hash.slice(0, 12) + '…）');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 17) S3：现代 QQ 增强（多会话 / 群聊 / 消息类型 / 头像 / typing 按会话）
{
  const s3 = { meta: { fps: 25, duration: 40 }, cast: { bei: { name: '顾北', qqName: '北' }, chen: { name: '陈屿', qqName: '陈屿' } }, beats: [
    { act: 'qq_chat', at: 0.5, chat: '高三(7)班' },
    { act: 'msg', chat: 'qq', at: 1, from: '陈屿', text: '群消息一' },
    { act: 'msg', chat: 'qq', at: 2, from: '王胖子', text: '我也在', avatar: '胖' },
    { act: 'msg', chat: 'qq', at: 3, from: '陈屿', kind: 'image', src: 'assets/avatars/chenyu.svg', text: '合照' },
    { act: 'msg', chat: 'qq', at: 4, from: '陈屿', kind: 'voice', dur: 3.5 },
    { act: 'msg', chat: 'qq', at: 5, kind: 'system', text: '你撤回了一条消息' },
    { act: 'typing_indicator', at: 6, until: 7, chat: '高三(7)班' },
    { act: 'qq_chat', at: 8, chat: '陈屿' },
    { act: 'msg', chat: 'qq', at: 9, from: '陈屿', text: '私聊一' },
    { act: 'typing_indicator', at: 9.5, until: 10.5, chat: '高三(7)班' },
    { act: 'type', target: 'qq', at: 11, iv: 0.1, text: '好的' },
    { act: 'send', target: 'qq', at: 12 },
    { act: 'qq_chat', at: 13, chat: '高三(7)班' },
    { act: 'msg', chat: 'qq', at: 13.5, from: '陈屿', text: '群聊后续' },
  ] };
  const v3 = validateStory(s3);
  assert.equal(v3.ok, true, v3.errors.join('\n'));
  const c3 = compileStory(s3);
  const t3 = c3.timeline, m = t3.qqMsgs;
  assert.equal(t3.qqDefaultChat, '陈屿');
  assert.deepEqual(t3.qqChatSwitches, [{ at: 0.5, chat: '高三(7)班' }, { at: 8, chat: '陈屿' }, { at: 13, chat: '高三(7)班' }]);
  assert.equal(m.length, 8);
  assert.equal(m.find(x => x.at === 1).chat, '高三(7)班');
  assert.equal(m.find(x => x.at === 2).from, '王胖子');
  assert.equal(m.find(x => x.at === 2).avatar, '胖');
  assert.deepEqual([m.find(x => x.at === 3).kind, m.find(x => x.at === 3).src, m.find(x => x.at === 3).text], ['image', 'assets/avatars/chenyu.svg', '合照']);
  assert.deepEqual([m.find(x => x.at === 4).kind, m.find(x => x.at === 4).dur, m.find(x => x.at === 4).text], ['voice', 3.5, '']);
  assert.deepEqual([m.find(x => x.at === 5).kind, m.find(x => x.at === 5).self, m.find(x => x.at === 5).from], ['system', false, '']);
  assert.equal(m.find(x => x.at === 9).chat, '陈屿');
  assert.deepEqual(m.find(x => x.at === 12), { at: 12, self: true, from: '北', text: '好的', chat: '陈屿' });
  assert.equal(m.find(x => x.at === 13.5).chat, '高三(7)班');
  assert.deepEqual(t3.typingIndicators, [[6, 7, '高三(7)班'], [9.5, 10.5, '高三(7)班']]);
  assert.equal(c3.sfx.events.filter(e => e.kind === 'qq_msg' && e.tag === 'qq_msg').length, 6);   // system 和 self 都不出声
  assert.equal(validateCompiled(t3).ok, true, validateCompiled(t3).errors.join('\n'));
  ok('S3 QQ 增强：qq_chat 多会话切换 / 群聊多发送者 / 图片·语音·system 消息 / 自定义头像 / 草稿按会话 / typing 带会话且 system 不出提示音');

  const badKind = clone(s3); badKind.beats[4] = { ...badKind.beats[4] }; delete badKind.beats[4].dur;
  const badImg = clone(s3); badImg.beats[3] = { ...badImg.beats[3] }; delete badImg.beats[3].src;
  const badChat = clone(s3); badChat.beats[0] = { ...badChat.beats[0], chat: '' };
  const badAll = clone(s3);
  badAll.beats[3] = { ...badAll.beats[3], kind: 'sticker' };
  for (const [name, st] of [['voice 缺 dur', badKind], ['image 缺 src', badImg], ['qq_chat 缺 chat', badChat], ['未知 kind', badAll]]) {
    assert.equal(validateStory(st).ok, false, name + ' 应被拦截');
  }
  ok('S3 校验：voice 缺 dur / image 缺 src / qq_chat 缺 chat / 未知 kind 都被拦截');
}

// 18) S4：props/lists 清理 + domlint 新体检（模板归属 / 重复 id / selector 多命中）
{
  assert.ok(!('qq.s2.name' in timeline.props) && !('xp.friend1' in timeline.props));
  assert.equal(Object.keys(timeline.props).length, 92);
  assert.equal(timeline.lists['qq.sessions'].length, 4);
  assert.equal(timeline.lists['xp.friends'].length, 9);
  ok('S4 props/lists 清理：被 lists 覆盖的 qq.s2..s5.* / xp.friend1..9 共 21 个死 props 已移除（原 87 → 66；再加 S6 新模板 26 个现为 92）；lists 数据仍在（4 会话 / 9 好友）');

  const s4Html = fs.readFileSync(path.join(d, '..', 'site', 'index.html'), 'utf8');
  const fragments = {};
  for (const id of Object.keys(reg.TEMPLATES)) fragments[id] = fs.readFileSync(path.join(d, '..', 'templates', id + '.html'), 'utf8');
  const cf = lintTemplateDom(story, s4Html, fragments);
  assert.deepEqual(cf.errors, []);
  assert.deepEqual(cf.warnings, []);
  ok('S4 domlint：ep01 模板片段 props 归属一致（TEMPLATES.props ↔ 片段 data-prop，JS 动态键豁免），0 告警');

  const fragMissing = { ...fragments, 'win11.qq': fragments['win11.qq'].replace(' data-prop="qq.search"', '') };
  const l1 = lintTemplateDom(story, s4Html, fragMissing);
  assert.ok(l1.warnings.some(w => w.includes('模板 win11.qq') && w.includes('qq.search') && w.includes('模板归属不符')));
  const fragExtra = { ...fragments, 'win11.gpt': fragments['win11.gpt'] + '<span data-prop="toast.title"></span>' };
  const l2 = lintTemplateDom(story, s4Html, fragExtra);
  assert.ok(l2.warnings.some(w => w.includes('模板片段 win11.gpt.html') && w.includes('toast.title') && w.includes('模板归属不符')));
  ok('S4 domlint：片段缺声明节点 / 片段用了未声明 data-prop → 模板归属不符告警');

  const dupId = lintTemplateDom({ beats: [] }, s4Html + '<div id="qq-modern"></div>');
  assert.ok(dupId.warnings.some(w => w.includes('id="qq-modern"') && w.includes('重复出现 2 次')));
  const multi = lintTemplateDom({ beats: [] }, s4Html + '<div class="qqm-msgs"></div>');
  assert.ok(multi.warnings.some(w => w.includes('qq.messages') && w.includes('命中 2 个元素') && w.includes('应唯一')));
  ok('S4 domlint：重复 id / selector 多命中告警');
}

// 19) S5：镜头能力（任意选择器 / 像素坐标焦点、blur 景深、world_switch.crossfade 叠化）
{
  const camStory = { meta: { fps: 25, duration: 20 }, beats: [
    { act: 'open', at: 0.2, app: 'qq' },
    { act: 'world_switch', at: 8, to: 'xp', crossfade: 1.2, fx: { glitchAt: 6.5, whiteAt: 7.2, blackAt: 7.6, fullAt: 8.8 } },
  ], camera: [
    { at: 0, zoom: 1, focus: 'center' },
    { at: 1, zoom: 1.4, focus: '#qq-modern', blur: 4 },
    { at: 3, zoom: 1.6, focus: 'px:960,540', blur: 0 },
    { at: 5, zoom: 1.2, focus: { x: 100, y: 200 } },
    { at: 6, zoom: 1, focus: 'center' },
  ] };
  const v5 = validateStory(camStory);
  assert.equal(v5.ok, true, v5.errors.join('\n'));
  const c5 = compileStory(camStory);
  assert.deepEqual(c5.timeline.camera[1], { at: 1, zoom: 1.4, focus: '#qq-modern', blur: 4 });
  assert.ok(!('blur' in c5.timeline.camera[0]));
  assert.deepEqual(c5.timeline.camera[3].focus, { x: 100, y: 200 });
  assert.equal(c5.timeline.worldSwitches[0].crossfade, 1.2);
  const vc5 = validateCompiled(c5.timeline);
  assert.equal(vc5.ok, true, vc5.errors.join('\n'));
  ok('S5 镜头：camera 支持 CSS 选择器 / px:x,y / {x,y} 焦点、blur 景深、world_switch.crossfade 叠化，编译进 TL 并过体检');

  const badCam = clone(camStory);
  badCam.camera[1].blur = 40;
  badCam.camera[2].focus = 'px:2000,100';
  badCam.camera[3].focus = 'nonsense-name';
  const vb = validateStory(badCam);
  assert.equal(vb.ok, false);
  assert.ok(vb.errors.some(e => e.includes('blur')) && vb.errors.some(e => e.includes('focus')));
  const badCf = clone(camStory); badCf.beats[1].crossfade = -1;
  assert.equal(validateStory(badCf).ok, false);
  const epCopy = clone(story);
  assert.equal(typeof epCopy.camera[0].blur, 'undefined');
  ok('S5 校验：blur 越界 / px 越界 / 未知 focus / 负 crossfade 被拦截');
}

// 20) S6：通用窗口机制（open/close） + 7 个新模板
{
  const s6 = { meta: { fps: 25, duration: 20 }, beats: [
    { act: 'open', at: 1, app: 'notepad' },
    { act: 'click', at: 2, target: 'notepad.close' },
    { act: 'close', at: 2.5, app: 'notepad' },
    { act: 'open', at: 3, app: 'browser' },
    { act: 'window_drag', at: 3.5, until: 4, target: 'app.browser', dx: 20, dy: 10 },
    { act: 'click', at: 5, target: 'browser.tab1' },
    { act: 'open', at: 6, app: 'image_viewer' },
    { act: 'close', at: 7, app: 'image_viewer' },
    { act: 'open', at: 8, app: 'qq_group' },
    { act: 'open', at: 8.2, app: 'gallery' },
    { act: 'open', at: 8.4, app: 'video_player' },
    { act: 'open', at: 8.6, app: 'qq_history' },
  ], camera: [
    { at: 0, zoom: 1, focus: 'center' },
    { at: 3.2, zoom: 1.2, focus: 'app.browser' },
    { at: 4.5, zoom: 1, focus: '#app-browser' },
  ] };
  const v6 = validateStory(s6);
  assert.equal(v6.ok, true, v6.errors.join('\n'));
  const c6 = compileStory(s6);
  assert.deepEqual(c6.timeline.appEvents, [
    { at: 1, app: 'notepad', open: true }, { at: 2.5, app: 'notepad', open: false },
    { at: 3, app: 'browser', open: true }, { at: 6, app: 'image_viewer', open: true },
    { at: 7, app: 'image_viewer', open: false }, { at: 8, app: 'qq_group', open: true },
    { at: 8.2, app: 'gallery', open: true }, { at: 8.4, app: 'video_player', open: true },
    { at: 8.6, app: 'qq_history', open: true },
  ]);
  assert.equal(c6.timeline.windowMoves.length, 1);
  assert.deepEqual(c6.timeline.windowMoves[0], { target: 'app.browser', at: 3.5, until: 4, dx: 20, dy: 10 });
  assert.equal(c6.sfx.events.filter(e => e.kind === 'mouse').length, 2);
  for (const a of reg.APP_WINDOWS) assert.ok(c6.timeline.appEvents.some(e => e.app === a), '缺 app: ' + a);
  const vc6 = validateCompiled(c6.timeline);
  assert.equal(vc6.ok, true, vc6.errors.join('\n'));
  ok('S6 通用窗口：7 个新 app 均可 open/close（→ TL.appEvents）、通用点击锚点出鼠标声、window_drag 支持 app.browser、camera 用 app.browser / #app-browser 焦点，校验+体检通过');

  const bad6 = clone(s6); bad6.beats.push({ act: 'open', at: 9, app: 'explorer' });
  const bad6b = clone(s6); bad6b.beats.push({ act: 'close', at: 9, app: 'qq' });
  const bad6c = clone(s6); bad6c.beats.push({ act: 'window_drag', at: 9, until: 10, target: 'app.nope', dx: 1, dy: 1 });
  for (const [name, st] of [['未知窗口 app', bad6], ['close 内置 app', bad6b], ['window_drag 未知窗口', bad6c]]) assert.equal(validateStory(st).ok, false, name + ' 应被拦截');
  ok('S6 校验：未知窗口 app / close 内置 app / window_drag 未知窗口都被拦截');

  assert.equal(Object.keys(reg.TEMPLATES).length, 16);
  assert.deepEqual([...reg.APP_WINDOWS].sort(), ['browser', 'gallery', 'image_viewer', 'notepad', 'qq_group', 'qq_history', 'video_player']);
  ok('S6 模板注册表：TEMPLATES 共 16 个（原 9 + 7 新模板），APP_WINDOWS 含全部 7 个');
}

for (const [target, scheme, groups, pass] of [
  ['xpqq','classic',['h','j'],false], ['xpqq','legacy',['hui','j'],false],
  ['xpqq','classic',['hui','jia'],true], ['qq','sogou',['h','j'],true],
]) {
  const item = clone(story);
  const beat = item.beats.find(b=>b.act==='ime' && b.target===target);
  Object.assign(beat,{scheme, groups, pinyin:groups.join(''), commit:'回家', candidates:['回家']});
  const result = validateStory(item);
  assert.equal(result.ok,pass,result.errors.join(' / '));
  if (!pass) assert.ok(result.errors.some(e=>e.includes('XP 中文须用全拼')));
}
ok('XP 全拼，现代允许简拼');
console.log(`\n全部通过：${n} 项`);
