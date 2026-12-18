// 《离线十年》剧本编译器（引擎 MVP）
// story JSON（动作清单） → timeline.js（画面时间轴） + sfx_events.json（音效事件表）
// 只依赖 Node 内置能力，无第三方包。
import { APP_WINDOWS, CLICK_ANCHORS } from './templates.mjs';

const r2 = (x) => Math.round(x * 100) / 100;

/* 自动排时间（flow 模式）：story.autoSchedule=true 时，省略 at 的 beat 按顺序自动排。
 * 规则：上一 beat 的结束 + gap（可用 beat.gap 覆盖）；显式 at 的 beat 会把光标推到该时刻。
 * 支持省略的派生字段：ime.showAt/selectAt/tail.at/end、gpt_reply.segs（字符串或 {text,dur}）、
 * gpt_think.until / typing_indicator.until（默认 1.5s，或 dur）、world_switch.fx（默认推 1.5s 起的转场）、fade.until（默认 .95s）、subtitle.until（按字数）。
 * meta.duration 可为 "auto"（= 估算总长向上取整）或省略。 */
export function autoSchedule(story) {
  if (!story.autoSchedule) return story;
  const s = JSON.parse(JSON.stringify(story));
  s.meta = s.meta || {};
  const ts = (n) => { const t = s.meta.fps || 25; return Math.round(n * t) / t; };
  let cursor = Number(s.startAt || 0);
  const gapFor = { subtitle: 0.15, type: 0.15, send: 0.18, ime: 0.2, gpt_reply: 0.25, gpt_think: 0.2, typing_indicator: 0.15, toast: 0.2, online: 0.2, msg: 0.45, click: 0.12, open: 0.3, close: 0.15, world_switch: 0.6, fade: 0.2, heartbeat: 0, qq_chat: 0.15 };
  const camCues = [];
  for (const b of s.beats) {
    if (b.at != null) cursor = Math.max(cursor, b.at); else b.at = r2(Math.max(0, cursor - (b.overlap || 0)));
    const at = b.at;
    /* autoSchedule 下 type.times 是相对 at 的偏移列表（例 [0, 0.12, 0.3]） */
    if (b.act === 'type' && Array.isArray(b.times)) b.times = b.times.map(x => r2(at + x));
    if (b.act === 'subtitle') {
      if (b.until == null) { const auto = Math.max(1.4, Math.min(4.2, [...b.text.replace(/\s/g, '')].length * 0.17)); b.until = r2(at + (b.dur != null ? b.dur : auto)); }
    } else if (b.act === 'ime') {
      const last = at + (b.pinyin.length - 1) * b.iv;
      if (b.showAt == null) b.showAt = r2(at + 0.1);
      if (b.selectAt == null) b.selectAt = r2(last + 0.16);
      if (b.tail && b.tail.at == null) b.tail.at = r2(b.selectAt + 0.09);
      if (b.end == null) b.end = r2((b.tail ? b.tail.at : b.selectAt) + 0.12);
    } else if (b.act === 'gpt_reply') {
      let t = at + 0.05;
      b.segs = (b.segs || []).map((sg) => {
        if (typeof sg === 'string') sg = { text: sg };
        const dur = sg.dur != null ? sg.dur : Math.max(0.6, Math.min(3.0, sg.text.replace(/\s/g, '').length * 0.045));
        const t0 = sg.t0 != null ? sg.t0 : t;
        const t1 = sg.t1 != null ? sg.t1 : t0 + dur;
        t = t1 + 0.18;
        return { t0: r2(t0), t1: r2(t1), text: sg.text };
      });
    } else if (b.act === 'gpt_think' || b.act === 'typing_indicator') {
      if (b.until == null) b.until = r2(at + (b.dur != null ? b.dur : 1.5));
    } else if (b.act === 'world_switch') {
      if (!b.fx) b.fx = { glitchAt: r2(at - 1.5), whiteAt: r2(at - 0.65), blackAt: r2(at - 0.28), fullAt: r2(at + 0.5) };
    } else if (b.act === 'fade') {
      if (b.until == null) b.until = r2(at + (b.dur != null ? b.dur : 0.95));
    }
    let dur = 0;
    if (b.act === 'subtitle' || b.act === 'gpt_think' || b.act === 'typing_indicator' || b.act === 'fade') dur = (b.until || at) - at;
    else if (b.act === 'type') dur = Array.isArray(b.times) ? Math.max(0, b.times[b.times.length - 1] - at) : (b.text.length - 1) * b.iv;
    else if (b.act === 'ime') dur = (b.end != null ? b.end : (b.tail ? b.tail.at : b.selectAt)) - at;
    else if (b.act === 'gpt_reply') dur = b.segs.length ? b.segs[b.segs.length - 1].t1 - at : 0;
    else if (b.act === 'world_switch') dur = b.fx.fullAt - at;
    if (b.focus) camCues.push({ at, dur, focus: b.focus, zoom: b.zoom || 1.4 });
    cursor = at + dur + (b.gap != null ? b.gap : (gapFor[b.act] ?? 0.2));
  }
  /* camera 自动关键帧：beat 上写 focus（+ zoom，可选）→ 推近 / 停住 / 拉回 三个关键帧 */
  if (!s.camera && camCues.length) {
    const kf = [{ at: 0, zoom: 1, focus: 'center' }];
    for (const c of camCues) {
      const hold = Math.max(0.3, c.dur);
      kf.push({ at: r2(c.at + 0.05), zoom: c.zoom, focus: c.focus });
      kf.push({ at: r2(c.at + hold - 0.05), zoom: c.zoom, focus: c.focus });
      kf.push({ at: r2(c.at + hold + 0.55), zoom: 1, focus: 'center' });
    }
    kf.sort((a, b) => a.at - b.at);
    s.camera = kf;
  }
  if (s.meta.duration == null || s.meta.duration === 'auto') s.meta.duration = Math.ceil(cursor);
  return s;
}

/* 现代 QQ 输入框草稿模拟：把 type / ime(qq) 的上屏与 eraseAt / ime.end 清空按时间排序，
 * 每次 send(qq) 时拍下输入框文本 —— 通用消息流据此生成一条「自己发的」气泡。
 * 草稿按会话隔离（qq_chat 切换当前会话；type/ime/send 归属其发生时刻的当前会话）。
 * 同刻顺序：上屏(append, 0) → send 读取(1) → 清空(clear, 2)，所以 end == send 时刻也能正确取到文本。 */
function qqDraftAtSends(beats, defaultChat) {
  const chatByBeat = new Map();
  let live = defaultChat;
  for (const b of beats) {
    if (b.act === 'qq_chat' && b.chat) live = b.chat;
    chatByBeat.set(b, live);
  }
  const ev = [];
  beats.forEach((b, i) => {
    if (b.act === 'type' && b.target === 'qq') {
      const chat = chatByBeat.get(b);
      ev.push({ t: b.at, order: 0, seq: i, op: 'append', text: b.text, chat });
      if (b.eraseAt != null) ev.push({ t: b.eraseAt, order: 2, seq: i, op: 'clear', chat });
    } else if (b.act === 'ime' && b.target === 'qq') {
      const chat = chatByBeat.get(b);
      ev.push({ t: b.selectAt, order: 0, seq: i, op: 'append', text: b.commit, chat });
      if (b.tail) ev.push({ t: b.tail.at, order: 0, seq: i, op: 'append', text: b.tail.text, chat });
      if (b.end != null) ev.push({ t: b.end, order: 2, seq: i, op: 'clear', chat });
    } else if (b.act === 'send' && b.target === 'qq') {
      ev.push({ t: b.at, order: 1, seq: i, op: 'send', chat: chatByBeat.get(b) });
    }
  });
  ev.sort((a, b) => a.t - b.t || a.order - b.order || a.seq - b.seq);
  const drafts = {};
  const sends = [];
  for (const e of ev) {
    const c = e.chat;
    if (e.op === 'append') drafts[c] = (drafts[c] || '') + e.text;
    else if (e.op === 'clear') drafts[c] = '';
    else { sends.push({ at: e.t, text: drafts[c] || '', chat: c }); drafts[c] = ''; }
  }
  return sends;
}

export function compileStory(story) {
  const meta = story.meta || {};
  const fps = meta.fps ?? 25;
  const duration = meta.duration ?? 60;
  const round = (x, d = 4) => { const p = 10 ** d; return Math.round(x * p) / p; };
  const beats = [...(story.beats || [])].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));

  const selfXpName = (story.cast && story.cast.bei && (story.cast.bei.qqName || story.cast.bei.name)) || '北';
  /* 现代 QQ：默认当前会话 = story.qq.activeChat > props["qq.contact"] > cast.chen.qqName > "陈屿" */
  const defaultQqChat = (story.qq && story.qq.activeChat) || (story.props && story.props['qq.contact']) || (story.cast && story.cast.chen && (story.cast.chen.qqName || story.cast.chen.name)) || '陈屿';
  const TL = {
    fps, duration,
    subs: [],
    typing: [],
    eraseQQ1: null,
    send1: null, send2: null, qqSend2: null,
    ime: [], imeLegacyStateOn: null,
    reply1Start: null, reply1: [],
    reply2Start: null, reply2: [],
    gptReplies: [], gptThinks: [], gptSends: [], userTexts: [],
    onlineEvents: [],
    toasts: [],
    qqMsgs: [],
    qqChatSwitches: [],
    qqDefaultChat: defaultQqChat,
    worldSwitches: [],
    appEvents: [],
    theme: (story.meta && story.meta.theme) || 'dark',
    selfXpName,
    windows: story.windows || {},
    windowMoves: [],
    think2b: null,
    chenOnline: null,
    msg1: null,
    typingInd1: null, typingInd2: null,
    typingIndicators: [],
    xpMsgs: [],
    T: {
      toastIn: null, toastClick: null, qqOpen: null, chenOnline: null, qqClick: null,
      gptOpen: null, gptClick: null, qqBackClick: null, qqClick2: null,
      glitch: null, flashWhite: null, black: null, xpOn: null, xpFull: null,
      panelIn: null, chatIn: null, fadeOut: null, fadeUntil: null, end: duration
    },
    mouse: (story.cursor || []).map(([t, x, y]) => [t, x, y]),
    autoCursor: false,
    cursorStart: story.cursorStart || [1240, 600],
    clickTargets: [],
    camera: (story.camera || []).map(k => {
      const c = { at: k.at, zoom: k.zoom ?? 1, focus: k.focus ?? 'center' };
      if (k.blur != null) c.blur = k.blur;
      return c;
    }),
    props: story.props || {},
    lists: story.lists || {},
    images: story.images || {},
    clicks: []
  };

  // 音效事件按 RNG 抽样顺序分组累加（key / mouse 会消耗随机数，顺序必须稳）
  const directKeys = [], eraseKeys = [], enterKeys = [], sogouKeys = [];
  const legacyLetterKeys = [], legacySpaceKeys = [], mouseEvents = [], otherEvents = [];
  let gptSends = 0, gptReplies = 0;
  const qqSent = qqDraftAtSends(beats, defaultQqChat);
  let qqSentIdx = 0;
  let currentQqChat = defaultQqChat;

  for (const b of beats) {
    const at = b.at;
    switch (b.act) {
      case 'subtitle':
        {
          /* 自动时长：until 不写时按字数估（每字 0.17s，1.4–4.2s） */
          const auto = Math.max(1.4, Math.min(4.2, [...b.text.replace(/\s/g, '')].length * 0.17));
          TL.subs.push([at, b.until ?? at + (b.dur ?? auto), b.text]);
        }
        break;
      case 'type': {
        const entry = [b.target, at, b.iv, b.text];
        if (b.times) entry.push(b.times.slice());
        TL.typing.push(entry);
        for (let i = 0; i < b.text.length; i++) {
          const tk = b.times ? b.times[i] : at + i * b.iv;
          directKeys.push({ kind: 'key', at: round(tk), gain: 0.80, pool: 'letter', tag: 'type:' + b.target });
        }
        if (b.eraseAt != null) {
          TL.eraseQQ1 = b.eraseAt;
          eraseKeys.push({ kind: 'key', at: b.eraseAt, gain: 0.84, pool: 'long', tag: 'erase' });
        }
        break;
      }
      case 'send': {
        if (b.target === 'gpt') {
          gptSends += 1;
          TL.gptSends.push(at);
          if (gptSends === 1) TL.send1 = at;
          else if (gptSends === 2) TL.send2 = at;
        } else if (b.target === 'qq') {
          TL.qqSend2 = at;
          /* 现代 QQ 通用消息流：send 把输入框里已上屏的内容发成一条 self 气泡（输入为空则不发气泡） */
          const sent = qqSent[qqSentIdx++];
          if (sent && sent.text) TL.qqMsgs.push({ at, self: true, from: selfXpName, text: sent.text, chat: sent.chat });
        }
        enterKeys.push({ kind: 'key', at, gain: 0.86, pool: 'long', tag: 'enter:' + b.target });
        break;
      }
      case 'ime': {
        const im = {
          scheme: b.scheme, target: b.target, start: at, iv: b.iv, pinyin: b.pinyin,
          groups: b.groups.slice(), showAt: b.showAt, selectAt: b.selectAt,
          candidates: b.candidates.slice(), commit: b.commit
        };
        if (b.tail) im.tail = { at: b.tail.at, text: b.tail.text };
        if (b.end != null) im.end = b.end;
        TL.ime.push(im);
        if (b.scheme === 'sogou') {
          for (let i = 0; i < b.pinyin.length; i++)
            sogouKeys.push({ kind: 'key', at: round(at + i * b.iv), gain: 0.80, pool: 'letter', tag: 'ime:' + b.target });
          sogouKeys.push({ kind: 'key', at: b.selectAt, gain: 0.82, pool: 'letter', tag: 'ime_select:' + b.target });
          if (b.tail) sogouKeys.push({ kind: 'key', at: b.tail.at, gain: 0.82, pool: 'letter', tag: 'ime_punct:' + b.target });
        } else {
          for (let i = 0; i < b.pinyin.length; i++)
            legacyLetterKeys.push({ kind: 'key', at: round(at + i * b.iv), gain: 0.80, pool: 'letter', tag: 'ime_legacy:' + b.target });
          legacySpaceKeys.push({ kind: 'key', at: b.selectAt, gain: 0.84, pool: 'long', tag: 'ime_legacy_select:' + b.target });
        }
        break;
      }
      case 'gpt_reply': {
        gptReplies += 1;
        const segs = b.segs.map(s => ({ t0: s.t0, t1: s.t1, text: s.text }));
        TL.gptReplies.push({ at, segs });
        if (gptReplies === 1) { TL.reply1Start = at; TL.reply1 = segs; }
        else if (gptReplies === 2) { TL.reply2Start = at; TL.reply2 = segs; }
        /* 2026-12-18 主人反馈：AI 流式不要有声音 → 不再生成 ai_tick 事件 */
        break;
      }
      case 'gpt_think':
        TL.think2b = [at, b.until];
        TL.gptThinks.push([at, b.until]);
        break;
      case 'toast':
        TL.toasts.push({ at, title: b.title || '', body: b.body || '' });
        if (TL.toasts.length === 1) TL.T.toastIn = at;
        otherEvents.push({ kind: 'qq_msg', at, gain: 0.30, tag: 'toast' });
        break;
      case 'online':
        TL.onlineEvents.push({ at, who: b.who, online: b.online !== false });
        if (TL.chenOnline == null && b.online !== false) { TL.T.chenOnline = at; TL.chenOnline = at; }
        otherEvents.push({ kind: 'qq_online', at, gain: 0.24 });
        break;
      case 'msg': {
        if (b.chat === 'qq') {
          const kind = b.kind || 'text';
          const self = kind !== 'system' && b.from === selfXpName;
          TL.msg1 = at;
          const entry = { at, self, from: b.from || '', text: b.text || '', chat: b.session || currentQqChat };
          if (kind !== 'text') entry.kind = kind;
          if (b.src != null) entry.src = b.src;
          if (b.dur != null) entry.dur = b.dur;
          if (b.avatar != null) entry.avatar = b.avatar;
          TL.qqMsgs.push(entry);
          if (!self && kind !== 'system') otherEvents.push({ kind: 'qq_msg', at, gain: 0.30, tag: 'qq_msg' });
        } else {
          TL.xpMsgs.push([at, b.from, b.time, b.text]);
          if (b.from !== selfXpName) otherEvents.push({ kind: 'qq_msg', at, gain: 0.30, tag: 'xp_msg' });
        }
        break;
      }
      case 'typing_indicator': {
        TL.typingIndicators.push(b.chat ? [at, b.until, b.chat] : [at, b.until]);
        if (TL.typingInd1 == null) TL.typingInd1 = [at, b.until];
        else if (TL.typingInd2 == null) TL.typingInd2 = [at, b.until];
        break;
      }
      case 'qq_chat': {
        /* 现代 QQ 切换当前会话（只影响当前窗口显示哪个会话的消息；旧消息仍留在各自会话里） */
        currentQqChat = b.chat;
        TL.qqChatSwitches.push({ at, chat: b.chat });
        break;
      }
      case 'click': {
        TL.clicks.push(at);
        switch (b.target) {
          case 'toast': TL.T.toastClick = at; break;
          case 'qq.input': if (TL.T.qqClick == null) TL.T.qqClick = at; else TL.T.qqClick2 = at; break;
          case 'gpt.input': TL.T.gptClick = at; break;
          case 'taskbar.qq': TL.T.qqBackClick = at; break;
          case 'taskbar.gpt': break;
          default: if (!(b.target in CLICK_ANCHORS)) throw new Error('未知 click target: ' + b.target);   // S6：模板注册的通用点击锚点只出鼠标声 + 进 TL.clicks
        }
        mouseEvents.push({ kind: 'mouse', at, gain: 0.72, tag: 'click:' + b.target });
        break;
      }
      case 'open': {
        switch (b.app) {
          case 'qq': TL.T.qqOpen = at; break;
          case 'gpt': TL.T.gptOpen = at; break;
          case 'qq2009': TL.T.panelIn = at; break;
          case 'qq2009.chat': TL.T.chatIn = at; break;
          default:
            /* S6：通用窗口模板（image_viewer / qq_history / browser / qq_group / notepad / video_player / gallery）→ TL.appEvents */
            if (!APP_WINDOWS.includes(b.app)) throw new Error('未知 app: ' + b.app);
            TL.appEvents.push({ at, app: b.app, open: true });
        }
        break;
      }
      case 'close': {
        if (!APP_WINDOWS.includes(b.app)) throw new Error('未知窗口 app: ' + b.app);
        TL.appEvents.push({ at, app: b.app, open: false });
        break;
      }
      case 'world_switch': {
        const fx = b.fx || {};
        /* world_switch 数组化：每条切换独立 {at, to, fx}；to = 'xp'（切到 XP）或 'w11'（切回现代） */
        const sw = {
          at, to: b.to,
          fx: { glitchAt: fx.glitchAt, whiteAt: fx.whiteAt, blackAt: fx.blackAt, fullAt: fx.fullAt },
        };
        if (b.crossfade != null) sw.crossfade = b.crossfade;
        TL.worldSwitches.push(sw);
        /* 旧 T.* 字段只保留第一次切换的值（兼容 v1.x 的单次写法；渲染器以 TL.worldSwitches 为准） */
        if (TL.worldSwitches.length === 1) {
          TL.T.xpOn = at;
          TL.T.glitch = fx.glitchAt; TL.T.flashWhite = fx.whiteAt; TL.T.black = fx.blackAt; TL.T.xpFull = fx.fullAt;
        }
        /* C3：音效参数写进事件表 —— glitch 的形状跟随本段 fx；boot 默认 3.6s，可用 beat.bootDur 覆盖 */
        otherEvents.push({
          kind: 'glitch', at: fx.glitchAt, gain: 0.85,
          dur: round(fx.fullAt - fx.glitchAt), whiteAt: fx.whiteAt, blackAt: fx.blackAt, switchAt: at,
        });
        otherEvents.push({ kind: 'boot', at, gain: 0.42, dur: b.bootDur ?? 3.6 });
        break;
      }
      case 'fade':
        TL.T.fadeOut = at; TL.T.fadeUntil = b.until ?? null;
        break;
      case 'heartbeat':
        /* C3：每次心跳可自定义总时长 / 心跳次数 / 间隔 / 渐入起点（fadeFrom → 1.0） */
        otherEvents.push({
          kind: 'heartbeat', at, gain: b.gain ?? 0.30,
          dur: b.dur ?? 6.0, beats: b.beats ?? 6, interval: b.interval ?? 0.95, fadeFrom: b.fadeFrom ?? 0.25,
        });
        break;
      case 'window_drag':
        TL.windowMoves.push({ target: b.target, at, until: b.until ?? at, dx: b.dx || 0, dy: b.dy || 0 });
        break;
      default:
        throw new Error('未知 act: ' + b.act);
    }
  }

  const legacyStarts = TL.ime.filter(i => i.scheme === 'legacy').map(i => i.start);
  TL.imeLegacyStateOn = legacyStarts.length ? Math.min(...legacyStarts) : 1e9;

  /* 自动鼠标寻址：没有 cursor 关键帧时，由 click 的 target 自动生成轨迹 */
  TL.clickTargets = [...beats].filter(b => b.act === 'click').map(b => ({ at: b.at, target: b.target }));
  if (!TL.mouse.length) { TL.autoCursor = true; }

  /* 用户气泡文本：直接打字（旧式）或 输入法逐词 commit+tail 拼出来 */
  const gptIme = TL.ime.filter(im => im.target === 'gpt');
  const tailText = (im) => im.commit + (im.tail ? im.tail.text : '');
  const typedGpt = TL.typing.filter(t => t[0] === 'gpt' && (TL.send1 == null || t[1] < TL.send1)).map(t => t[3]).join('');
  TL.userTexts = TL.gptSends.map((st, i) => {
    const prev = i > 0 ? TL.gptSends[i - 1] : -Infinity;
    const typed = TL.typing.filter(t => t[0] === 'gpt' && t[1] > prev && t[1] < st).map(t => t[3]).join('');
    const imeTxt = gptIme.filter(im => im.selectAt > prev && im.selectAt < st).map(tailText).join('');
    return typed || imeTxt;
  });
  TL.userText1 = TL.userTexts[0] || '';
  TL.userText2 = TL.userTexts[1] || '';

  const sfxEvents = [
    ...directKeys, ...eraseKeys, ...enterKeys, ...sogouKeys,
    ...legacyLetterKeys, ...legacySpaceKeys, ...mouseEvents, ...otherEvents
  ];

  return {
    timeline: TL,
    sfx: { meta: {
      fps, duration, title: meta.title || '',
      /* S2：音轨合成器按这里的时长/全片淡出来切 WAV 与收尾（无 fade 时为 null） */
      fadeOut: TL.T.fadeOut ?? null, fadeUntil: TL.T.fadeUntil ?? null,
    }, events: sfxEvents }
  };
}
