import { checkXpPinyin } from './xp-pinyin.mjs';
// 《离线十年》剧本校验器（引擎 MVP）
// 给 AI 写的故事做"写前检查"：动作白名单、字段、时间范围、引用、长度估算。
// 返回 { ok, errors, warnings }，错误文案尽量写成人话。

import { PROP_DEFAULTS, ANCHOR_SELECTORS, CLICK_ANCHORS, TEMPLATES, APP_WINDOWS } from './templates.mjs';

export const ACTS = ['subtitle', 'type', 'send', 'ime', 'gpt_reply', 'gpt_think', 'toast', 'online', 'msg', 'typing_indicator', 'qq_chat', 'click', 'open', 'close', 'world_switch', 'fade', 'heartbeat', 'window_drag'];
export const WINDOW_KEYS = ['gpt.window', 'qq.window', 'xp.chat', 'xp.panel', ...APP_WINDOWS.map(a => 'app.' + a)];
export const CLICK_TARGETS = Object.keys(CLICK_ANCHORS);
export const OPEN_APPS = ['qq', 'gpt', 'qq2009', 'qq2009.chat', ...APP_WINDOWS];
export const CAMERA_FOCUS = Object.keys(ANCHOR_SELECTORS);

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
/* S5：camera.focus 除了内置锚点名，还接受 px:x,y、{x,y} 像素坐标与任意 CSS 选择器（#id / .class / [attr]…） */
export function isValidCameraFocus(f) {
  if (typeof f === 'string') {
    if (f === 'center' || CAMERA_FOCUS.includes(f)) return true;
    if (f.startsWith('px:')) {
      const m = f.slice(3).split(',').map(s => Number(s.trim()));
      return m.length === 2 && m.every(isNum) && m[0] >= 0 && m[0] <= 1920 && m[1] >= 0 && m[1] <= 1080;
    }
    return /^[#.\[].+/.test(f);
  }
  return !!f && typeof f === 'object' && isNum(f.x) && isNum(f.y) && f.x >= 0 && f.x <= 1920 && f.y >= 0 && f.y <= 1080;
}

export function validateStory(story) {
  const errors = [], warnings = [];
  if (!story || typeof story !== 'object') return { ok: false, errors: ['剧本不是一个 JSON 对象'], warnings };
  const meta = story.meta;
  let duration = 0;
  if (!meta || typeof meta !== 'object') errors.push('缺少 meta（需要 fps / duration）');
  else {
    if (!(isNum(meta.fps) && meta.fps > 0)) errors.push('meta.fps 必须是正数');
    if (!(isNum(meta.duration) && meta.duration > 0)) errors.push('meta.duration 必须是正数');
    else duration = meta.duration;
  }
  if (!Array.isArray(story.beats)) { errors.push('缺少 beats 数组'); return { ok: false, errors, warnings }; }

  const counts = {};
  story.beats.forEach((b, i) => {
    const tag = `beats[${i}] ${b && b.act ? b.act : '?'}${b && b.at != null ? ' @' + b.at : ''}`;
    if (!b || typeof b !== 'object') { errors.push(tag + '：不是对象'); return; }
    if (typeof b.act !== 'string') { errors.push(tag + '：缺少 act'); return; }
    if (!ACTS.includes(b.act)) { errors.push(tag + `：未知动作「${b.act}」；可用：` + ACTS.join(' / ')); return; }
    counts[b.act] = (counts[b.act] || 0) + 1;
    if (!isNum(b.at)) { errors.push(tag + '：缺少数字 at（动作发生的秒数）'); return; }
    if (b.at < 0 || b.at > duration) errors.push(tag + `：时间 ${b.at} 超出 0–${duration}`);

    switch (b.act) {
      case 'subtitle': {
        if (!isStr(b.text)) errors.push(tag + '：text 不能为空');
        else {
          const n = [...b.text.replace(/\s/g, '')].length;
          if (n > 30) errors.push(tag + `：字幕太长（${n} 字 > 30），请拆成两条`);
          else if (n > 24) warnings.push(tag + `：字幕偏长（${n} 字），可能超出画面`);
        }
        if (b.until != null) {
          if (!isNum(b.until) || b.until <= b.at) errors.push(tag + '：until 必须大于 at');
          else if (b.until - b.at < 0.8) warnings.push(tag + '：字幕不足 0.8 秒，可能读不完');
        }
        break;
      }
      case 'type': {
        if (!['qq', 'gpt'].includes(b.target)) errors.push(tag + '：target 只能是 qq / gpt');
        if (!isStr(b.text)) errors.push(tag + '：text 不能为空');
        if (!(isNum(b.iv) && b.iv > 0)) errors.push(tag + '：iv（每字间隔）必须是正数');
        if (b.times != null) {
          if (!Array.isArray(b.times) || b.times.length !== [...(b.text || '')].length)
            errors.push(tag + '：times 的个数必须等于 text 的字数');
          else if (b.times.some((x) => !isNum(x)) || b.times.some((x, i) => i > 0 && x <= b.times[i - 1]))
            errors.push(tag + '：times 必须是递增的数字数组');
        }
        if (b.eraseAt != null) {
          if (!isNum(b.eraseAt) || b.eraseAt <= b.at) errors.push(tag + '：eraseAt 必须晚于 at');
          else if (!b.times && b.eraseAt < b.at + ([...b.text].length - 1) * b.iv) errors.push(tag + '：eraseAt 太早，字还没打完');
        }
        break;
      }
      case 'send': {
        if (!['qq', 'gpt'].includes(b.target)) errors.push(tag + '：target 只能是 qq / gpt');
        break;
      }
      case 'ime': {
        if (b.target === 'xpqq' || b.scheme === 'legacy' || b.scheme === 'classic') {
          const issue = checkXpPinyin(b);
          if (issue) errors.push(tag + '：' + issue);
        }
        if (!['sogou', 'legacy', 'classic'].includes(b.scheme)) errors.push(tag + '：scheme 只能是 sogou / legacy / classic');
        if (b.scheme === 'classic' && b.target !== 'xpqq') errors.push(tag + '：classic 仅支持 xpqq');
        if (!['gpt', 'qq', 'xpqq'].includes(b.target)) errors.push(tag + '：target 只能是 gpt / qq / xpqq');
        if (!(isNum(b.iv) && b.iv > 0)) errors.push(tag + '：iv 必须是正数');
        if (!isStr(b.pinyin)) errors.push(tag + '：pinyin 不能为空');
        if (!Array.isArray(b.groups) || !b.groups.length) errors.push(tag + '：groups 必须是非空数组');
        else if ((b.groups || []).join('') !== b.pinyin) errors.push(tag + '：groups 拼起来必须等于 pinyin');
        if (!(isNum(b.showAt) && isNum(b.selectAt) && b.showAt >= b.at && b.selectAt > b.showAt))
          errors.push(tag + '：需要 at ≤ showAt < selectAt');
        if (b.selectAt != null && b.at != null && b.iv != null && b.pinyin) {
          if (b.selectAt < b.at + (b.pinyin.length - 1) * b.iv) warnings.push(tag + '：selectAt 似乎早于最后一个字母敲完');
        }
        if (!Array.isArray(b.candidates) || !b.candidates.length || b.candidates.some((c) => !isStr(c))) errors.push(tag + '：candidates 必须是非空字符串数组');
        if (!isStr(b.commit)) errors.push(tag + '：commit 不能为空');
        if (b.tail != null) {
          if (typeof b.tail.text !== 'string' || b.tail.text.length === 0 || !isNum(b.tail.at) || !(b.tail.at >= b.selectAt)) errors.push(tag + '：tail 需要 at≥selectAt 与非空 text（可以是空格等标点）');
        }
        if (b.end != null && !(isNum(b.end) && b.end > (b.tail ? b.tail.at : b.selectAt))) errors.push(tag + '：end 必须晚于选词/标点');
        break;
      }
      case 'gpt_reply': {
        if (!Array.isArray(b.segs) || !b.segs.length) errors.push(tag + '：segs 必须是非空数组');
        else b.segs.forEach((s, k) => {
          if (!s || !isStr(s.text)) errors.push(tag + `：segs[${k}].text 不能为空`);
          if (!isNum(s.t0) || !isNum(s.t1) || s.t1 <= s.t0) errors.push(tag + `：segs[${k}] 需要 t0 < t1`);
          if (s.t0 < b.at) errors.push(tag + `：segs[${k}].t0 早于回复开始 at`);
        });
        break;
      }
      case 'gpt_think': {
        if (!isNum(b.until) || b.until <= b.at) errors.push(tag + '：until 必须大于 at');
        break;
      }
      case 'toast': {
        if (!isStr(b.title)) errors.push(tag + '：title 不能为空');
        if (!isStr(b.body)) errors.push(tag + '：body 不能为空');
        break;
      }
      case 'online':
        if (!isStr(b.who)) errors.push(tag + '：who 不能为空');
        if (b.online != null && typeof b.online !== 'boolean') errors.push(tag + '：online 必须是 true/false（默认 true）');
        break;
      case 'msg': {
        if (!['qq', 'qq2009'].includes(b.chat)) errors.push(tag + '：chat 只能是 qq / qq2009');
        if (b.chat === 'qq') {
          const kind = b.kind || 'text';
          if (!['text', 'image', 'voice', 'system'].includes(kind)) errors.push(tag + '：msg.kind 只能是 text / image / voice / system');
          if (kind === 'system') {
            if (!isStr(b.text)) errors.push(tag + '：system 消息需要 text');
            if (b.from != null && typeof b.from !== 'string') errors.push(tag + '：from 必须是字符串（可省略）');
          } else {
            if (!isStr(b.from)) errors.push(tag + '：from 不能为空');
            if (kind === 'text' && !isStr(b.text)) errors.push(tag + '：text 不能为空');
            if (kind === 'voice') {
              if (!(isNum(b.dur) && b.dur > 0)) errors.push(tag + '：voice 消息需要 dur（语音时长，正数秒）');
              if (b.text != null && typeof b.text !== 'string') errors.push(tag + '：text 必须是字符串');
            }
            if (kind === 'image') {
              if (!isStr(b.src)) errors.push(tag + '：image 消息需要 src（相对 film/site 的图片路径）');
              if (b.text != null && typeof b.text !== 'string') errors.push(tag + '：text 必须是字符串（图片说明可选）');
            }
          }
          if (b.session != null && !isStr(b.session)) errors.push(tag + '：session 必须是非空字符串（会话名）');
          if (b.avatar != null && !isStr(b.avatar)) errors.push(tag + '：avatar 必须是非空字符串（如 chen 或 assets/... 图片路径）');
          if ([...(b.text || '')].length > 40) warnings.push(tag + '：消息偏长，聊天气泡可能放不下');
        } else {
          if (!isStr(b.from)) errors.push(tag + '：from 不能为空');
          if (!isStr(b.text)) errors.push(tag + '：text 不能为空');
          if (b.chat === 'qq2009' && !isStr(b.time)) errors.push(tag + '：QQ2009 消息需要 time（如 19:47:08）');
          if ([...(b.text || '')].length > 40) warnings.push(tag + '：消息偏长，QQ2009 聊天窗可能放不下');
        }
        break;
      }
      case 'typing_indicator': {
        if (!isNum(b.until) || b.until <= b.at) errors.push(tag + '：until 必须大于 at');
        if (b.chat != null && !isStr(b.chat)) errors.push(tag + '：chat 必须是非空字符串（会话名）');
        break;
      }
      case 'qq_chat': {
        if (!isStr(b.chat)) errors.push(tag + '：qq_chat 需要 chat（会话名，如 "陈屿" / "高三(7)班"）');
        break;
      }
      case 'click': {
        if (!CLICK_TARGETS.includes(b.target)) errors.push(tag + `：未知 click target「${b.target}」；可用：` + CLICK_TARGETS.join(' / '));
        break;
      }
      case 'open': {
        if (!OPEN_APPS.includes(b.app)) errors.push(tag + `：未知 app「${b.app}」；可用：` + OPEN_APPS.join(' / '));
        break;
      }
      case 'close': {
        if (!APP_WINDOWS.includes(b.app)) errors.push(tag + `：close.app 只能是窗口模板：` + APP_WINDOWS.join(' / '));
        break;
      }
      case 'world_switch': {
        if (!['xp', 'w11'].includes(b.to)) errors.push(tag + '：world_switch.to 只能是 xp（切到 XP）或 w11（切回现代）');
        const fx = b.fx || {};
        if (!['glitchAt', 'whiteAt', 'blackAt', 'fullAt'].every((k) => isNum(fx[k]))) errors.push(tag + '：fx 需要 glitchAt / whiteAt / blackAt / fullAt');
        else if (!(fx.glitchAt < fx.whiteAt && fx.whiteAt < fx.blackAt && fx.blackAt <= b.at && b.at < fx.fullAt)) errors.push(tag + '：fx 时间顺序应为 glitchAt < whiteAt < blackAt ≤ at < fullAt');
        if (b.bootDur != null && !(isNum(b.bootDur) && b.bootDur > 0)) errors.push(tag + '：bootDur（开机和弦时长）必须是正数（秒）');
        if (b.crossfade != null && !(isNum(b.crossfade) && b.crossfade >= 0)) errors.push(tag + '：crossfade（世界叠化秒数）必须是非负数字');
        break;
      }
      case 'fade': {
        if (!isNum(b.until) || b.until <= b.at) errors.push(tag + '：until 必须大于 at');
        break;
      }
      case 'heartbeat': {
        if (b.gain != null && !(isNum(b.gain) && b.gain >= 0)) errors.push(tag + '：gain 必须是非负数字');
        if (b.dur != null && !(isNum(b.dur) && b.dur > 0)) errors.push(tag + '：dur（心跳总时长）必须是正数（秒）');
        if (b.beats != null && !(Number.isInteger(b.beats) && b.beats > 0)) errors.push(tag + '：beats（心跳次数）必须是正整数');
        if (b.interval != null && !(isNum(b.interval) && b.interval > 0)) errors.push(tag + '：interval（心跳间隔）必须是正数（秒）');
        if (b.fadeFrom != null && !(isNum(b.fadeFrom) && b.fadeFrom >= 0 && b.fadeFrom <= 1)) errors.push(tag + '：fadeFrom（起始音量比例）必须在 0–1 之间');
        break;
      }
      case 'window_drag': {
        if (!WINDOW_KEYS.includes(b.target)) errors.push(tag + '：window_drag.target 只能是 ' + WINDOW_KEYS.join(' / '));
        if (!isNum(b.until) || b.until <= b.at) errors.push(tag + '：until 必须大于 at');
        if ((b.dx != null && !isNum(b.dx)) || (b.dy != null && !isNum(b.dy))) errors.push(tag + '：dx / dy 必须是数字');
        break;
      }
    }
  });

  if (story.cursor != null && story.cursor.length) story.cursor.forEach((k, i) => {
    if (!Array.isArray(k) || k.length !== 3 || !k.every(isNum)) errors.push(`cursor[${i}] 必须是 [时间, x, y] 三个数字`);
    else if (i > 0 && k[0] < story.cursor[i - 1][0]) errors.push('cursor 的时间必须递增');
  });
  if ((!Array.isArray(story.cursor) || !story.cursor.length) && story.cursorStart != null) {
    if (!Array.isArray(story.cursorStart) || story.cursorStart.length !== 2 || !story.cursorStart.every(isNum)) errors.push('cursorStart 必须是 [x, y] 两个数字');
  }

  /* props：模板文字（data-prop 绑定） */
  if (story.props != null) {
    if (typeof story.props !== 'object' || Array.isArray(story.props)) errors.push('props 必须是对象（key → 字符串）');
    else for (const [k, v] of Object.entries(story.props)) {
      if (typeof v !== 'string') errors.push(`props["${k}"] 必须是字符串`);
      else if ([...v].length > 60) warnings.push(`props["${k}"] 超过 60 字，模板里可能放不下`);
      if (!(k in PROP_DEFAULTS)) warnings.push(`props["${k}"] 未在模板注册表（templates.mjs）里登记`);
    }
  }

  /* 镜头关键帧：可选（没有则全片 1 倍广角） */
  if (story.camera != null) {
    if (!Array.isArray(story.camera) || !story.camera.length) warnings.push('camera 是空数组：等于没有镜头运动');
    else story.camera.forEach((k, i) => {
      const tag = `camera[${i}]`;
      if (!k || typeof k !== 'object') { errors.push(tag + ' 必须是 {at, zoom, focus} 对象'); return; }
      if (!isNum(k.at) || k.at < 0 || k.at > duration) errors.push(tag + ` 的 at 必须在 0–${duration}`);
      if (!isNum(k.zoom) || k.zoom < 0.8 || k.zoom > 3) errors.push(tag + ' 的 zoom 必须在 0.8–3 之间（建议 1–2）');
      if (!isValidCameraFocus(k.focus)) errors.push(tag + ` 的 focus「${typeof k.focus === 'object' ? JSON.stringify(k.focus) : k.focus}」不认识；可用：` + CAMERA_FOCUS.join(' / ') + ' / px:x,y / {x,y}（0–1920, 0–1080）/ CSS 选择器（#id、.class、[attr]…）');
      if (k.blur != null && !(isNum(k.blur) && k.blur >= 0 && k.blur <= 24)) errors.push(tag + ' 的 blur 必须是 0–24（模糊像素）');
      if (i > 0 && isNum(k.at) && isNum(story.camera[i - 1].at) && k.at < story.camera[i - 1].at) errors.push('camera 的 at 必须递增');
    });
    if (story.camera.length && story.camera[0].at > 0) warnings.push('camera 第一帧不在 0 秒：开头会直接切到第一个镜头');
  }

  /* lists（数据驱动列表）与 images（图片资源） */
  const LIST_KEYS = ['qq.sessions', 'xp.friends'];
  const IMAGE_KEYS = ['toast.avatar', 'win11.wall', 'xp.wall'];
  if (story.lists != null) {
    if (typeof story.lists !== 'object' || Array.isArray(story.lists)) errors.push('lists 必须是对象（list key → 数组）');
    else for (const [k, arr] of Object.entries(story.lists)) {
      if (!LIST_KEYS.includes(k)) { warnings.push(`lists["${k}"] 未在注册表登记（可用：${LIST_KEYS.join(' / ')}）`); continue; }
      if (!Array.isArray(arr)) { errors.push(`lists["${k}"] 必须是数组`); continue; }
      if (!arr.length) { warnings.push(`lists["${k}"] 是空数组（渲染出来是空列表）`); continue; }
      arr.forEach((it, i) => {
        if (!it || typeof it !== 'object') { errors.push(`lists["${k}"][${i}] 必须是对象`); return; }
        if (k === 'qq.sessions' && !isStr(it.name)) errors.push(`lists["${k}"][${i}].name 不能为空`);
        if (k === 'xp.friends' && !isStr(it.name)) errors.push(`lists["${k}"][${i}].name 不能为空`);
      });
    }
  }
  if (story.images != null) {
    if (typeof story.images !== 'object' || Array.isArray(story.images)) errors.push('images 必须是对象（image key → 路径字符串）');
    else for (const [k, v] of Object.entries(story.images)) {
      if (!IMAGE_KEYS.includes(k)) warnings.push(`images["${k}"] 未在注册表登记（可用：${IMAGE_KEYS.join(' / ')}）`);
      if (!isStr(v)) errors.push(`images["${k}"] 必须是非空路径字符串`);
    }
  }

  /* windows：窗口基础偏移（dx, dy，像素） */
  if (story.windows != null) {
    if (typeof story.windows !== 'object' || Array.isArray(story.windows)) errors.push('windows 必须是对象（window key → {dx,dy}）');
    else for (const [k, v] of Object.entries(story.windows)) {
      if (!WINDOW_KEYS.includes(k)) { warnings.push(`windows["${k}"] 未登记（可用：${WINDOW_KEYS.join(' / ')}）`); continue; }
      if (!v || typeof v !== 'object' || (v.dx != null && !isNum(v.dx)) || (v.dy != null && !isNum(v.dy))) errors.push(`windows["${k}"] 需要 {dx, dy} 数字`);
    }
  }
  if (story.meta && story.meta.theme != null && !['dark', 'light'].includes(story.meta.theme)) errors.push('meta.theme 只能是 dark / light');

  /* 模板契约：所有已注册模板的必需 props，剧本都必须提供（有 props 对象时检查） */
  if (story.props != null) {
    for (const [tid, t] of Object.entries(TEMPLATES)) {
      for (const k of (t.props || [])) if (!Object.prototype.hasOwnProperty.call(story.props, k)) errors.push(`模板 ${tid} 缺少必需 props["${k}"]`);
    }
  }

  /* 语义 lint：字幕重叠 → 错误；阅读速度 > 9 字/秒 → 警告 */
  {
    const subs = story.beats.filter(b => b && b.act === 'subtitle' && isNum(b.at)).map(b => {
      const auto = Math.max(1.4, Math.min(4.2, [...(b.text || '').replace(/\s/g, '')].length * 0.17));
      return { at: b.at, until: isNum(b.until) ? b.until : b.at + auto, text: b.text || '' };
    }).sort((a, b) => a.at - b.at);
    for (let i = 1; i < subs.length; i++) if (subs[i].at < subs[i - 1].until - 1e-6) errors.push(`字幕时间重叠：「${subs[i - 1].text}」与「${subs[i].text}」`);
    for (const sb of subs) {
      const dur = sb.until - sb.at; const n = [...sb.text.replace(/\s/g, '')].length;
      if (dur > 0 && n / dur > 9) warnings.push(`字幕「${sb.text}」阅读速度 ${(n / dur).toFixed(1)} 字/秒，可能太快`);
    }
  }

  /* 语义 lint：事件的结束时间不得超过 story duration */
  story.beats.forEach((b, i) => {
    if (!b || typeof b !== 'object') return;
    let end = null;
    if (b.act === 'subtitle' || b.act === 'gpt_think' || b.act === 'typing_indicator' || b.act === 'fade' || b.act === 'window_drag') end = b.until;
    else if (b.act === 'gpt_reply' && Array.isArray(b.segs)) end = Math.max(...b.segs.map(s => (s && isNum(s.t1)) ? s.t1 : 0));
    else if (b.act === 'ime') end = isNum(b.end) ? b.end : (b.tail && isNum(b.tail.at) ? b.tail.at : b.selectAt);
    if (isNum(end) && isNum(duration) && end > duration + 1e-6) errors.push(`beats[${i}] ${b.act} 的结束时间 ${end}s 超出 duration ${duration}s`);
  });

  return { ok: errors.length === 0, errors, warnings };
}

// 编译产物体检（v1.18 起按需）：只检查结构 / 时间是否自洽，不再要求 ep01 的固定动作清单。
// 缺 toast / online / click / world_switch / 退格 / 发送 等都是合法故事；旧 T.*、msg1、qqSend2 只作兼容输出，不参与体检。
export function validateCompiled(tl) {
  const errors = [], warnings = [];
  if (!tl || typeof tl !== 'object') return { ok: false, errors: ['编译产物不是对象'], warnings };
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const g = (k) => (Array.isArray(tl[k]) ? tl[k] : []);
  for (const k of ['subs', 'typing', 'ime', 'gptReplies', 'gptThinks', 'gptSends', 'userTexts', 'onlineEvents', 'toasts', 'worldSwitches', 'appEvents', 'qqMsgs', 'xpMsgs', 'typingIndicators', 'clicks', 'camera', 'mouse', 'clickTargets']) {
    if (!Array.isArray(tl[k])) errors.push(`编译产物缺少数组 ${k}`);
  }
  if (!(isNum(tl.fps) && tl.fps > 0)) errors.push('编译产物缺少数值 fps');
  if (!(isNum(tl.duration) && tl.duration > 0)) errors.push('编译产物缺少数值 duration');
  if (!tl.T || typeof tl.T !== 'object') errors.push('编译产物缺少 T 对象');

  g('subs').forEach((s, i) => {
    if (!Array.isArray(s) || s.length < 3 || !isNum(s[0]) || !isNum(s[1]) || typeof s[2] !== 'string') errors.push(`subs[${i}] 需要 [at, until, text]`);
    else if (s[1] <= s[0]) errors.push(`subs[${i}] 的 until 必须大于 at`);
  });
  g('worldSwitches').forEach((sw, i) => {
    if (!sw || typeof sw !== 'object' || !isNum(sw.at) || !['xp', 'w11'].includes(sw.to)) { errors.push(`worldSwitches[${i}] 需要 {at, to: xp|w11, fx}`); return; }
    const fx = sw.fx || {};
    if (!['glitchAt', 'whiteAt', 'blackAt', 'fullAt'].every(k => isNum(fx[k]))) errors.push(`worldSwitches[${i}].fx 需要 glitchAt / whiteAt / blackAt / fullAt`);
    else if (!(fx.glitchAt < fx.whiteAt && fx.whiteAt < fx.blackAt && fx.blackAt <= sw.at && sw.at < fx.fullAt)) errors.push(`worldSwitches[${i}].fx 时间顺序无效`);
  });
  g('qqMsgs').forEach((m, i) => {
    if (!m || typeof m !== 'object' || !isNum(m.at) || typeof m.self !== 'boolean' || typeof m.from !== 'string' || typeof m.text !== 'string') errors.push(`qqMsgs[${i}] 需要 {at, self, from, text}`);
  });
  g('appEvents').forEach((e, i) => { if (!e || !isNum(e.at) || typeof e.app !== 'string' || typeof e.open !== 'boolean') errors.push(`appEvents[${i}] 需要 {at, app, open}`); });
  g('gptReplies').forEach((r, i) => {
    if (!r || !isNum(r.at) || !Array.isArray(r.segs) || !r.segs.length) { errors.push(`gptReplies[${i}] 需要 {at, segs:[…]}`); return; }
    r.segs.forEach((s, j) => { if (!s || !isNum(s.t0) || !isNum(s.t1) || s.t1 <= s.t0 || typeof s.text !== 'string') errors.push(`gptReplies[${i}].segs[${j}] 需要 {t0<t1, text}`); });
  });
  g('toasts').forEach((t, i) => { if (!t || !isNum(t.at)) errors.push(`toasts[${i}] 缺少数值 at`); });
  g('onlineEvents').forEach((e, i) => { if (!e || !isNum(e.at) || typeof e.online !== 'boolean') errors.push(`onlineEvents[${i}] 需要 {at, online}`); });
  g('typingIndicators').forEach((a, i) => { if (!Array.isArray(a) || !isNum(a[0]) || !isNum(a[1]) || a[1] <= a[0]) errors.push(`typingIndicators[${i}] 需要 [at, until] 且 until > at`); });
  g('xpMsgs').forEach((m, i) => { if (!Array.isArray(m) || !isNum(m[0]) || typeof m[1] !== 'string' || typeof m[2] !== 'string' || typeof m[3] !== 'string') errors.push(`xpMsgs[${i}] 需要 [at, from, time, text]`); });
  g('camera').forEach((k, i) => { if (!k || !isNum(k.at) || !isNum(k.zoom) || k.zoom <= 0) errors.push(`camera[${i}] 需要 {at, zoom>0}`); });
  if (tl.T && typeof tl.T === 'object') for (const k of ['fadeOut', 'toastIn', 'xpOn', 'gptOpen', 'qqOpen', 'chenOnline']) {
    if (tl.T[k] != null && !isNum(tl.T[k])) errors.push(`T.${k} 不是数字（应为 null 或时刻）`);
  }

  const subs = g('subs').filter(s => Array.isArray(s) && s.length >= 3 && isNum(s[0]) && isNum(s[1])).slice().sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < subs.length; i++) if (subs[i][0] < subs[i - 1][1] - 1e-6) warnings.push(`字幕时间重叠：「${subs[i - 1][2]}」与「${subs[i][2]}」`);
  return { ok: errors.length === 0, errors, warnings };
}
