/* 《离线十年》样片 · 确定性时间轴渲染器
 * 入口：window.__setTime(t)（秒）→ 把 1920×1080 舞台渲染成 t 时刻的确定状态。
 */
(function () {
  'use strict';
  const TL = window.TL, T = TL.T, FPS = TL.fps;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const c01 = (x) => clamp(x, 0, 1);
  const ramp = (t, a, b) => c01((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOut = (p) => 1 - Math.pow(1 - c01(p), 3);
  const easeInOut = (p) => { p = c01(p); return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; };
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const stage = $('stage'), w11 = $('world-w11'), xp = $('world-xp'), camera = $('camera');
  const toast = $('w11-toast'), qqm = $('qq-modern'), gptw = $('gpt-window');
  const state = $('qqm-state'), stateTxt = $('qqm-state-txt');
  const qqmList = $('qqm-list'), qqmMsgs = $('qqm-msgs');
  const qqInputTxt = $('qqm-input-text'), qqCaret = $('qqm-caret'), qqSendBtn = $('qqm-sendbtn');
  const gptThread = $('gpt-thread'), gptInput = document.querySelector('.gpt-input');
  const gptInputTxt = $('gpt-input-text'), gptCaret = $('gpt-caret');
  const qqPanel = $('qq-panel'), qqChat = $('qq-chat'), qqcLog = $('qqc-log');
  const qqcInput = $('qqc-input');
  const imeModern = $('ime-modern'), sogouCands = $('sogou-cands'), sogouPinyin = $('sogou-pinyin');
  const imeLegacyCand = $('ime-legacy-cand'), imeLegacyState = $('ime-legacy-state');
  const cursor = $('cursor'), subtitle = $('subtitle');
  const flash = $('fx-flash'), scan = $('fx-scan'), noise = $('fx-noise'), blackout = $('blackout');
  const nctx = noise.getContext('2d');

  /* ---- 模板 props：HTML 里带 data-prop="key" 的文本节点，加载时用剧本 props 覆盖（props 化） ---- */
  const PROPS = TL.props || {};
  document.documentElement.setAttribute('data-theme', TL.theme || 'dark');
  function applyProps() {
    document.querySelectorAll('[data-prop]').forEach((el) => {
      const k = el.getAttribute('data-prop');
      if (Object.prototype.hasOwnProperty.call(PROPS, k)) el.textContent = PROPS[k];
    });
  }

  /* ---- 列表 / 图片数据绑定：TL.lists（data-list 由 JS 渲染）与 TL.images（[data-image]） ---- */
  function applyData() {
    const L = TL.lists || {};
    if (Array.isArray(L['qq.sessions'])) {
      const el = $('qqm-sessions-extra');
      if (el) el.innerHTML = L['qq.sessions'].map((s) =>
        '<div class="sess"><div class="sess-av ' + (s.avClass || 'sess-av-c') + '">' + esc(s.avText || '') + '</div>' +
        '<div class="sess-main"><div class="sess-top"><span class="sess-name">' + esc(s.name || '') + '</span><span class="sess-time">' + esc(s.time || '') + '</span></div>' +
        '<div class="sess-prev">' + esc(s.preview || '') + '</div></div></div>').join('');
    }
    if (Array.isArray(L['xp.friends'])) {
      const el = $('qqp-friends');
      if (el) el.innerHTML = L['xp.friends'].map((f) =>
        '<div class="qqp-friend' + (f.active ? ' active' : '') + '"><div class="qqp-fav' + (f.avClass ? ' ' + f.avClass : '') + '">' + esc(f.initial || '') + '</div>' +
        '<div class="qqp-fname">' + esc(f.name || '') + '</div></div>').join('');
    }
    const IM = TL.images || {};
    document.querySelectorAll('[data-image]').forEach((el) => {
      const p = IM[el.getAttribute('data-image')];
      if (!p) return;
      if (el.tagName === 'IMG') el.src = p; else el.style.backgroundImage = "url('" + p + "')";
    });
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* 输入法合成显示：把已键入的字母数映射成带分组空格的拼音串 */
  function imePinyinShown(im, t) {
    const n = Math.min(im.pinyin.length, Math.floor((t - im.start) / im.iv) + 1);
    let left = n, out = '';
    for (let i = 0; i < im.groups.length && left > 0; i++) {
      const g = im.groups[i];
      out += (i > 0 ? "'" : '') + g.slice(0, Math.min(g.length, left));
      left -= g.length;
    }
    return out;
  }
  function imeCommitted(im, t) {
    let s = im.commit;
    if (im.tail && t >= im.tail.at) s += im.tail.text;
    return s;
  }
  // Optional preview override. Keep the authored choice for final rendering.
  const xpOverride = new URLSearchParams(location.search).get('xpIme');
  function imeScheme(im) {
    if (im?.target === 'xpqq' && ['classic','legacy'].includes(xpOverride)) return xpOverride;
    return im?.scheme;
  }
  function activeIme(t) {
    if (!TL.ime) return null;
    for (const im of TL.ime) if (t >= im.showAt && t < im.selectAt) return im;
    return null;
  }

  /* 输入框文本：直接打字（typing） + 输入法合成/上屏（ime），都按时间推导 */
  function typingText(target, t) {
    let out = '';
    for (const seg of TL.typing) {
      const [tg, start, iv, text] = seg;
      const times = seg[4];
      if (tg !== target) continue;
      if (t < start) continue;
      if (tg === 'qq' && t >= TL.eraseQQ1) continue;   // qq 直接打的「？」到 eraseQQ1 被退格清空
      if (tg === 'gpt' && t >= TL.send1) continue;       // gpt 直接打的长句到 send1 发送后清空
      let n;
      if (times) { n = 0; while (n < times.length && times[n] <= t) n++; }
      else n = Math.min(text.length, Math.floor((t - start) / iv) + 1);
      if (n > 0) out += text.slice(0, n);
    }
    for (const im of (TL.ime || [])) {
      if (im.target !== target) continue;
      if (t < im.start) continue;
      if (im.end != null && t >= im.end) continue;   // 已发送清空
      if (t < im.selectAt) {
        if (imeScheme(im) !== 'classic') out += imePinyinShown(im, t);
      }
      else out += imeCommitted(im, t);
    }
    return out;
  }

  /* ---- 自动鼠标寻址：click 的 target → 锚点名 → 启动时实测的 DOM 坐标（ANCHOR_POINTS） ---- */
  const ANCHOR_POINTS = {};
  const CLICK_ANCHORS = (window.REG && window.REG.clickAnchors) || { toast: 'toast', 'qq.input': 'qq.input', 'gpt.input': 'gpt.input', 'taskbar.qq': 'taskbar.qq', 'taskbar.gpt': 'taskbar.gpt' };
  const CLICK_ANCHOR_SELECTORS = (window.REG && window.REG.clickAnchorSelectors) || { 'taskbar.gpt': '[data-anchor="taskbar.gpt"]', 'taskbar.qq': '[data-anchor="taskbar.qq"]' };
  function autoMouseAt(t) {
    const ev = TL.clickTargets || [];
    let prev = TL.cursorStart || [1240, 600];
    let prevT = null;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      const p = ANCHOR_POINTS[CLICK_ANCHORS[e.target]] || prev;
      const t0 = prevT == null ? e.at - 0.9 : Math.max(prevT + 0.05, e.at - 0.5);
      if (t < t0) break;
      if (t <= e.at) { const q = easeInOut((t - t0) / ((e.at - t0) || 1)); return [lerp(prev[0], p[0], q), lerp(prev[1], p[1], q)]; }
      prev = p; prevT = e.at;
    }
    return prev;
  }

  function mouseAt(t) {
    if (TL.autoCursor) return autoMouseAt(t);
    const k = TL.mouse;
    if (t <= k[0][0]) return [k[0][1], k[0][2]];
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i][0]) {
        const a = k[i - 1], b = k[i];
        const p = easeInOut((t - a[0]) / (b[0] - a[0]));
        return [lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
      }
    }
    const l = k[k.length - 1];
    return [l[1], l[2]];
  }

  /* ---- 镜头：camera 关键帧 [{at, zoom, focus}]；focus 是锚点名——锚点表统一来自 engine/templates.mjs 生成的 js/registry.js ---- */
  const REG = window.REG || {};
  const CAM_ANCHORS = Object.assign({ center: null }, REG.anchors || {});

  /* S5：camera.focus —— 内置锚点名 / px:x,y / {x,y} 像素 / 任意 CSS 选择器（实时量，camera transform 已先置 none） */
  function anchorPoint(name) {
    if (!name || name === 'center') return [960, 540];
    if (typeof name === 'object') return [clamp(Number(name.x) || 0, 0, 1920), clamp(Number(name.y) || 0, 0, 1080)];
    if (typeof name === 'string') {
      if (name.startsWith('px:')) {
        const m = name.slice(3).split(',').map(s => Number(s.trim()));
        if (m.length === 2 && Number.isFinite(m[0]) && Number.isFinite(m[1])) return [clamp(m[0], 0, 1920), clamp(m[1], 0, 1080)];
      }
      if (ANCHOR_POINTS[name]) return ANCHOR_POINTS[name];
      if (CAM_ANCHORS && Object.prototype.hasOwnProperty.call(CAM_ANCHORS, name)) return ANCHOR_POINTS[name] || [960, 540];
      try {
        const el = document.querySelector(name);
        if (el) {
          const sr = stage.getBoundingClientRect(), k = sr.width / 1920 || 1;
          const r = el.getBoundingClientRect();
          if (r.width >= 1 && r.height >= 1) return [((r.left + r.width / 2) - sr.left) / k, ((r.top + r.height / 2) - sr.top) / k];
        }
      } catch (e) { /* 非法选择器 → center */ }
    }
    return [960, 540];
  }

  /* 启动时量一次全部锚点（还没调 setTime，窗口处于默认显示状态；之后完全用缓存，不再每帧量 DOM） */
  const ANCHOR_AUDIT = { missing: [], zero: [] };
  const ALL_ANCHOR_SELECTORS = Object.assign({}, CAM_ANCHORS, CLICK_ANCHOR_SELECTORS);
  function measureAnchor(name, sel) {
    const sr = stage.getBoundingClientRect();
    const k = sr.width / 1920 || 1;
    const el = document.querySelector(sel);
    if (!el) return { ok: false, missing: true, selector: sel };
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return { ok: false, zero: true, selector: sel, width: Math.round(r.width), height: Math.round(r.height) };
    ANCHOR_POINTS[name] = [((r.left + r.width / 2) - sr.left) / k, ((r.top + r.height / 2) - sr.top) / k];
    return { ok: true };
  }
  function measureAnchors() {
    ANCHOR_AUDIT.missing.length = 0; ANCHOR_AUDIT.zero.length = 0;
    for (const [name, sel] of Object.entries(ALL_ANCHOR_SELECTORS)) {
      if (!sel) continue;
      const m = measureAnchor(name, sel);
      if (m.missing) ANCHOR_AUDIT.missing.push({ name, selector: sel });
      else if (m.zero) ANCHOR_AUDIT.zero.push({ name, selector: sel, width: m.width, height: m.height });
    }
  }
  /* 隐藏锚点懒测量：IME 候选条等启动时 display:none 的节点，在 __setTime 里可见之后现场量并补进 ANCHOR_POINTS */
  function refreshHiddenAnchors() {
    if (!ANCHOR_AUDIT.zero.length) return;
    for (const z of ANCHOR_AUDIT.zero.slice()) {
      const m = measureAnchor(z.name, z.selector);
      if (m.ok) ANCHOR_AUDIT.zero = ANCHOR_AUDIT.zero.filter(x => x.name !== z.name);
    }
  }

  function cameraAt(t) {
    const ks = (TL.camera && TL.camera.length) ? TL.camera : [{ at: 0, zoom: 1, focus: 'center' }];
    const blurOf = (k) => (k && typeof k.blur === 'number' ? k.blur : 0);
    if (t <= ks[0].at) return { zoom: ks[0].zoom ?? 1, blur: blurOf(ks[0]), fa: anchorPoint(ks[0].focus), fb: anchorPoint(ks[0].focus), p: 0 };
    for (let i = 1; i < ks.length; i++) {
      if (t <= ks[i].at) {
        const a = ks[i - 1], b = ks[i];
        const p = easeInOut((t - a.at) / ((b.at - a.at) || 1));
        return { zoom: lerp(a.zoom ?? 1, b.zoom ?? 1, p), blur: lerp(blurOf(a), blurOf(b), p), fa: anchorPoint(a.focus), fb: anchorPoint(b.focus), p };
      }
    }
    const l = ks[ks.length - 1];
    return { zoom: l.zoom ?? 1, blur: blurOf(l), fa: anchorPoint(l.focus), fb: anchorPoint(l.focus), p: 0 };
  }

  /* ---- 窗口位置：TL.windows 基础偏移 + window_drag 动画（CSS translate 属性，与 transform 缩放互不干扰） ---- */
  const WINDOW_ELS = { 'gpt.window': gptw, 'qq.window': qqm, 'xp.chat': qqChat, 'xp.panel': qqPanel };
  /* S6：通用窗口模板（data-app）——每个模板根一个元素，open/close 走 TL.appEvents，也可作为 window_drag 的 app.<name> 目标 */
  const APP_ELS = {};
  document.querySelectorAll('[data-app]').forEach((el) => { APP_ELS[el.getAttribute('data-app')] = el; });
  for (const appName of Object.keys(APP_ELS)) WINDOW_ELS['app.' + appName] = APP_ELS[appName];
  function applyWindows(t) {
    for (const key of Object.keys(WINDOW_ELS)) {
      const base = (TL.windows && TL.windows[key]) || {};
      let dx = Number(base.dx ?? base.x ?? 0), dy = Number(base.dy ?? base.y ?? 0);
      for (const m of (TL.windowMoves || [])) {
        if (m.target !== key || t < m.at) continue;
        const p = easeInOut(ramp(t, m.at, m.until || m.at));
        dx += m.dx * p; dy += m.dy * p;
      }
      WINDOW_ELS[key].style.translate = (dx || dy) ? dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px' : '';
    }
  }

  /* ---- 世界切换列表：TL.worldSwitches 数组（可多次切换，to = 'xp' | 'w11'）；旧 T.glitch/xpOn/... 仅作单次兼容 ---- */
  const WORLD_SWITCHES = (Array.isArray(TL.worldSwitches) && TL.worldSwitches.length)
    ? TL.worldSwitches
    : (T.xpOn != null ? [{ at: T.xpOn, to: 'xp', fx: { glitchAt: T.glitch, whiteAt: T.flashWhite, blackAt: T.black, fullAt: T.xpFull } }] : []);

  function drawNoise(frame) {
    const w = noise.width, h = noise.height;
    const img = nctx.createImageData(w, h);
    const rnd = mulberry32(frame * 7919 + 13);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = rnd() < .5 ? 0 : 255 * (0.4 + 0.6 * rnd());
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
  }

  function streamText(text, t0, t1, t) {
    if (t < t0) return '';
    if (t >= t1) return text;
    const n = Math.floor((t - t0) / (t1 - t0) * text.length);
    return text.slice(0, Math.max(0, n));
  }

  function replyHTML(segs, startThink, meta, t) {
    if (t < startThink) return '';
    let h = '<div class="g-a">';
    const started = t >= segs[0].t0;
    h += '<div class="g-meta">' + (started ? meta : '') + '</div>';
    for (const s of segs) {
      if (t < s.t0) break;
      const shown = streamText(s.text, s.t0, s.t1, t);
      if (!shown.length) continue;
      const streaming = t < s.t1;
      h += '<p>' + esc(shown) + (streaming ? '<span class="g-caret"></span>' : '') + '</p>';
    }
    const mid = (TL.gptThinks || (TL.think2b ? [TL.think2b] : [])).some((g) => t >= g[0] && t < g[1]);
    const init = t < segs[0].t0;
    if (init || mid) h += '<div class="g-think">' + (PROPS['gpt.thinking'] || '正在思考…') + '</div>';
    h += '</div>';
    return h;
  }

  function gptThreadHTML(t) {
    /* 通用：任意条数的发送（气泡）与回复交错渲染；旧字段 reply1/reply2 仅作兼容 */
    let h = '';
    const sends = TL.gptSends || [];
    const texts = TL.userTexts || [];
    const replies = TL.gptReplies || [];
    const thought = PROPS['gpt.thought'] || '已思考 2 秒 ›';
    const n = Math.max(sends.length, replies.length);
    for (let i = 0; i < n; i++) {
      if (i < sends.length && t >= sends[i]) h += '<div class="g-u"><div class="g-ub">' + esc(texts[i] || '') + '</div></div>';
      if (i < replies.length && t >= replies[i].at) h += replyHTML(replies[i].segs, replies[i].at, thought, t);
    }
    return h;
  }

  function xpLogHTML(t) {
    let h = '';
    for (const m of TL.xpMsgs) {
      if (t < m[0]) continue;
      h += '<div class="qqc-msg"><div class="qqc-meta ' + (m[1] === (TL.selfXpName || '北') ? 'self' : 'other') + '"><span class="who">' + m[1] + '</span><span class="time">' + m[2] + '</span></div><div class="qqc-txt">' + esc(m[3]) + '</div></div>';
    }
    return h;
  }

  /* ---- 现代 QQ 通用消息流（S3 增强）：TL.qqMsgs（多会话 / 群聊 / 图片 / 语音 / system / 自定义头像）+ TL.qqChatSwitches ---- */
  function qqMsgChat(m) { return m.chat || TL.qqDefaultChat || PROPS['qq.contact'] || '陈屿'; }
  function qqActiveChat(t) {
    let cur = TL.qqDefaultChat || PROPS['qq.contact'] || '陈屿';
    for (const sw of (TL.qqChatSwitches || [])) if (t >= sw.at) cur = sw.chat || cur;
    return cur;
  }
  function qqAvatarHTML(m) {
    if (m.avatar === 'chen' || (m.avatar == null && m.from === '陈屿')) return '<div class="av-chen av-48"></div>';
    if (m.avatar && /[./]/.test(m.avatar)) return '<img class="qqm-avatar-img" src="' + escAttr(m.avatar) + '" alt="">';
    return '<div class="qqm-avatar">' + esc((m.avatar || m.from || '?').slice(0, 1)) + '</div>';
  }
  function qqBubbleHTML(m) {
    const selfCls = m.self ? ' qqm-bubble-self' : '';
    const k = m.kind || 'text';
    if (k === 'image') {
      return '<div class="qqm-bubble qqm-bubble-media' + selfCls + '"><img class="qqm-img" src="' + escAttr(m.src || '') + '" alt="' + escAttr(m.text || '') + '">'
        + (m.text ? '<div class="qqm-caption">' + esc(m.text) + '</div>' : '') + '</div>';
    }
    if (k === 'voice') {
      return '<div class="qqm-bubble qqm-bubble-voice' + selfCls + '"><span class="qqm-voice-ic">🎤</span><span>' + esc(String(m.dur || 0)) + '″</span>'
        + (m.text ? '<span class="qqm-voice-tx">' + esc(m.text) + '</span>' : '') + '</div>';
    }
    return '<div class="qqm-bubble' + selfCls + '">' + esc(m.text || '') + '</div>';
  }
  function qqRowHTML(m) {
    if ((m.kind || 'text') === 'system') return '<div class="qqm-system">' + esc(m.text || '') + '</div>';
    if (m.self) {
      return '<div class="qqm-row self"><div class="qqm-col">' + qqBubbleHTML(m) + '</div>'
        + '<div class="qqm-self-av">' + esc(TL.selfXpName || '北') + '</div></div>';
    }
    return '<div class="qqm-row other">' + qqAvatarHTML(m) + '<div class="qqm-col">'
      + '<div class="qqm-sender">' + esc(m.from || '') + '</div>' + qqBubbleHTML(m) + '</div></div>';
  }
  function qqThreadHTML(t, activeChat) {
    const shown = [];
    for (const m of (TL.qqMsgs || [])) if (t >= m.at && qqMsgChat(m) === activeChat) shown.push(m);
    const typOn = (TL.typingIndicators || []).some((a) => t >= a[0] && t < a[1] && (!a[2] || a[2] === activeChat));
    let typPos = -1;
    if (typOn) {
      /* 「对方正在输入…」跟在最近一条对方消息之后（还没有对方消息就排最前）；样片保持 msg1 → typing → msg2 的旧顺序 */
      typPos = 0;
      for (let i = 0; i < shown.length; i++) if (!shown[i].self && (shown[i].kind || 'text') !== 'system') typPos = i + 1;
      while (typPos < shown.length && (shown[typPos].kind || 'text') === 'system') typPos++;
    }
    const typHtml = '<div class="qqm-typing" id="qqm-typing"><span class="dots"><i></i><i></i><i></i></span><span data-prop="qq.typing">' + esc(PROPS['qq.typing'] || '对方正在输入…') + '</span></div>';
    let h = '';
    for (let i = 0; i <= shown.length; i++) {
      if (i === typPos) h += typHtml;
      if (i < shown.length) h += qqRowHTML(shown[i]);
    }
    return h;
  }

  function subAt(t) {
    for (const s of TL.subs) {
      if (t >= s[0] && t <= s[1]) {
        const a = Math.min(ramp(t, s[0], s[0] + 0.14), 1 - ramp(t, s[1] - 0.14, s[1]));
        return [s[2], c01(a)];
      }
    }
    return ['', 0];
  }

  let lastThread = null, lastLog = null, lastImeKey = null, lastQqThread = null;
  let jitterEl = null;   // 上一次被故障抖动写过内联样式的世界元素（切换/结束后要清掉）
  let mixWasActive = false;   // 是否处于 crossfade 世界叠化期间

  function setTime(t) {
    t = clamp(t, 0, TL.duration - 1 / FPS);
    const f = Math.round(t * FPS);

    /* ---- 世界切换 + 故障抖动：取最后一条 at ≤ t 的切换决定当前世界 ---- */
    let world = 'w11', fromWorld = null, worldMix = 0;
    for (const sw of WORLD_SWITCHES) {
      if (t < sw.at) continue;
      const cf = Number(sw.crossfade) || 0;
      if (cf > 0 && t < sw.at + cf) { fromWorld = world; world = sw.to || 'xp'; worldMix = ramp(t, sw.at, sw.at + cf); }
      else { world = sw.to || 'xp'; fromWorld = null; worldMix = 0; }
    }
    const xpOn = world === 'xp';
    w11.style.display = (world === 'w11' || fromWorld === 'w11') ? 'block' : 'none';
    xp.style.display = (world === 'xp' || fromWorld === 'xp') ? 'block' : 'none';
    if (fromWorld) {
      /* 叠化：旧世界保持不透明垫底，新世界（若为 XP 即 DOM 在上的那层）做透明度淡入/淡出 */
      w11.style.opacity = '1';
      xp.style.opacity = (world === 'xp' ? worldMix : (fromWorld === 'xp' ? 1 - worldMix : 1)).toFixed(3);
    } else if (mixWasActive) { w11.style.opacity = ''; xp.style.opacity = ''; }
    mixWasActive = !!fromWorld;
    const activeWorldEl = xpOn ? xp : w11;
    let jitterNow = null;
    for (const sw of WORLD_SWITCHES) {
      const fx = sw.fx || {};
      if (t < fx.glitchAt || t >= fx.whiteAt) continue;
      const j = ramp(t, fx.glitchAt, fx.whiteAt);
      if (j > 0) {
        const rnd = mulberry32(f * 131 + 7);
        const dx = (rnd() * 2 - 1) * j * 18, dy = (rnd() * 2 - 1) * j * 7;
        activeWorldEl.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
        activeWorldEl.style.filter = 'contrast(' + (1 + j * .15).toFixed(2) + ') saturate(' + (1 + j * .5).toFixed(2) + ')';
        jitterNow = activeWorldEl;
        break;
      }
    }
    if (jitterEl && jitterEl !== jitterNow) { jitterEl.style.transform = 'none'; jitterEl.style.filter = 'none'; }
    jitterEl = jitterNow;

    /* ---- 闪白 / 黑 / 雪花 / 扫描线 ---- */
    let fc = '#fff', fo = 0;
    for (const sw of WORLD_SWITCHES) {
      const fx = sw.fx || {};
      if (t >= fx.whiteAt && t < fx.blackAt) { fc = '#fff'; fo = 1; }
      else if (t >= fx.blackAt && t < sw.at) { fc = '#000'; fo = 1; }
      else if (t >= sw.at && t < fx.fullAt) { fc = '#fff'; fo = 1 - easeOut((t - sw.at) / ((fx.fullAt - sw.at) || 1)); }
    }
    flash.style.background = fc; flash.style.opacity = fo.toFixed(3);

    let nOp = 0;
    for (const sw of WORLD_SWITCHES) {
      const fx = sw.fx || {};
      if (t >= fx.glitchAt && t < fx.whiteAt) nOp = Math.max(nOp, 0.42 * ramp(t, fx.glitchAt, fx.whiteAt));
    }
    noise.style.opacity = nOp.toFixed(3);
    scan.style.opacity = (nOp * 0.9).toFixed(3);
    if (nOp > 0) drawNoise(f);
    blackout.style.opacity = (T.fadeOut != null ? ramp(t, T.fadeOut, T.fadeUntil != null ? T.fadeUntil : 59.85) : 0).toFixed(3);

    /* ---- 光标 ---- */
    const mm = mouseAt(t);
    cursor.style.transform = 'translate(' + mm[0].toFixed(1) + 'px,' + mm[1].toFixed(1) + 'px)';
    cursor.style.opacity = xpOn ? (fromWorld ? (1 - worldMix).toFixed(3) : '0') : '1';

    /* ---- 字幕 ---- */
    const sub = subAt(t);
    subtitle.textContent = sub[0];
    subtitle.style.opacity = sub[1].toFixed(3);

    /* ============ 现代线 ============ */
    /* toasts 数组：可多条通知（每条最多 4s；target=toast 的 click 可提前关掉当前这条） */
    {
      const tss = TL.toasts || (TL.T.toastIn != null ? [{ at: TL.T.toastIn }] : []);
      const toastClicks = (TL.clickTargets || []).filter(c => c.target === 'toast').map(c => c.at);
      let actToast = null;
      for (let i = 0; i < tss.length; i++) {
        const st = tss[i].at; const en = Math.min(tss[i + 1] ? tss[i + 1].at : Infinity, st + 4);
        if (t >= st && t < en) { actToast = tss[i]; break; }
      }
      if (actToast) {
        let y = 0, op = 1;
        if (t < actToast.at + 0.24) { const p = easeOut(ramp(t, actToast.at, actToast.at + 0.24)); y = (1 - p) * 22; op = p; }
        const click = toastClicks.find(c => c >= actToast.at && c < actToast.at + 4);
        if (click != null && t >= click) { const p = ramp(t, click, click + 0.12); op = 1 - p; y = p * 8; }
        if (actToast.title || actToast.body) {
          const tt = document.querySelector('.toast-title'), tb = document.querySelector('.toast-body');
          if (tt && actToast.title) tt.textContent = actToast.title;
          if (tb && actToast.body) tb.textContent = actToast.body;
        }
        toast.style.display = 'flex';
        toast.style.opacity = op.toFixed(3);
        toast.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
      } else { toast.style.display = 'none'; }
    }

    if (T.gptOpen != null && t >= T.gptOpen) {
      const p = easeOut(ramp(t, T.gptOpen, T.gptOpen + 0.25));
      gptw.style.display = 'flex';
      gptw.style.opacity = p.toFixed(3);
      gptw.style.transform = 'scale(' + (0.965 + 0.035 * p).toFixed(4) + ')';
    } else { gptw.style.display = 'none'; }

    if (T.qqOpen != null && t >= T.qqOpen) {
      const p = easeOut(ramp(t, T.qqOpen, T.qqOpen + 0.22));
      qqm.style.display = 'flex';
      qqm.style.opacity = p.toFixed(3);
      qqm.style.transform = 'scale(' + (0.965 + 0.035 * p).toFixed(4) + ')';
      qqm.style.zIndex = (T.qqBackClick != null && t >= T.qqBackClick) ? 240 : 210;
    } else { qqm.style.display = 'none'; }

    /* ---- 通用窗口模板（S6）：TL.appEvents = [{at, app, open}]（open / close 动作）；每个 [data-app] 独立显隐，淡入 0.25s ---- */
    for (const appName of Object.keys(APP_ELS)) {
      let ev = null;
      for (const e of (TL.appEvents || [])) if (e.app === appName && t >= e.at) ev = e;
      const el = APP_ELS[appName];
      if (ev && ev.open) {
        const p = easeOut(ramp(t, ev.at, ev.at + 0.25));
        el.style.display = 'flex';
        el.style.opacity = p.toFixed(3);
        el.style.transform = 'scale(' + (0.965 + 0.035 * p).toFixed(4) + ')';
      } else { el.style.display = 'none'; }
    }

    /* online 事件数组（可多次上下线）：找最近一次事件决定当前状态与灰度过渡 */
    let lastOn = null;
    for (const e of (TL.onlineEvents || [{ at: T.chenOnline, online: true }])) if (t >= e.at) lastOn = e;
    const online = lastOn ? !!lastOn.online : false;
    const onP = online ? ramp(t, lastOn.at - 0.1, lastOn.at + 0.3) : (lastOn ? 1 - ramp(t, lastOn.at, lastOn.at + 0.3) : 0);
    stage.style.setProperty('--chen-filter',
      'grayscale(' + (1 - onP).toFixed(3) + ') brightness(' + (0.82 + 0.18 * onP).toFixed(3) + ') opacity(' + (0.6 + 0.4 * onP).toFixed(3) + ')');
    state.classList.toggle('online', online);
    stateTxt.textContent = online ? (PROPS['qq.online'] || '在线') : (PROPS['qq.offline'] || '离线');

    const qqActive = qqActiveChat(t);
    const qqh = qqThreadHTML(t, qqActive);
    if (qqh !== lastQqThread) { qqmList.innerHTML = qqh; lastQqThread = qqh; }
    qqmMsgs.scrollTop = qqmMsgs.scrollHeight;
    let lastQm = null;
    for (const m of (TL.qqMsgs || [])) if (t >= m.at && qqMsgChat(m) === qqActive) lastQm = m;
    const headName = document.querySelector('.qqm-head-name');
    if (headName && headName.textContent !== qqActive) headName.textContent = qqActive;
    for (const s of document.querySelectorAll('.qqm-sessions .sess')) {
      const nm = s.querySelector('.sess-name');
      const on = !!nm && nm.textContent === qqActive;
      s.classList.toggle('active', on);
      if (on) { const pv = s.querySelector('.sess-prev'); if (pv) pv.textContent = lastQm ? (lastQm.text || '') : '…'; }
    }

    const qText = typingText('qq', t);
    qqInputTxt.textContent = qText;
    qqSendBtn.classList.toggle('ready', qText.length > 0);
    const blink = (Math.floor(t * 2.4) % 2) === 0;
    qqCaret.style.opacity = blink ? '1' : '0';

    const gText = typingText('gpt', t);
    const gFocus = (T.gptClick != null && t >= T.gptClick && (T.qqBackClick == null || t < T.qqBackClick));
    if (gText.length > 0) { gptInput.classList.remove('placeholder'); gptInputTxt.textContent = gText; }
    else if (!gFocus) { gptInput.classList.add('placeholder'); gptInputTxt.textContent = (PROPS['gpt.placeholder'] || '询问任何问题'); }
    else { gptInput.classList.remove('placeholder'); gptInputTxt.textContent = ''; }
    gptCaret.style.opacity = (gFocus && blink) ? '1' : '0';

    const th = gptThreadHTML(t);
    if (th !== lastThread) { gptThread.innerHTML = th; lastThread = th; }
    gptThread.scrollTop = gptThread.scrollHeight;

    /* ---- 输入法：候选条 / 状态条 ---- */
    const im = activeIme(t);
    if (imeScheme(im) === 'sogou') {
      imeModern.className = 'ime-modern pos-' + im.target;
      imeModern.style.display = 'block';
      sogouPinyin.textContent = imePinyinShown(im, t);
      if (im !== lastImeKey) {
        sogouCands.innerHTML = window.imeCandidates(im.pinyin, im.candidates).map((c, i) =>
          '<span class="sg-item' + (i === 0 ? ' sel' : '') + '"><i>' + (i + 1) + '</i>' + c + '</span>').join('');
      }
    } else {
      imeModern.style.display = 'none';
    }
    if (imeScheme(im) === 'legacy') {
      imeLegacyCand.style.display = 'flex';
      if (im !== lastImeKey) {
        imeLegacyCand.innerHTML = window.imeCandidates(im.pinyin, im.candidates).map((c, i) =>
          '<span class="lg-item' + (i === 0 ? ' sel' : '') + '"><i>' + (i + 1) + '</i>' + c + '</span>').join('');
      }
    } else {
      imeLegacyCand.style.display = 'none';
    }
    if (im) lastImeKey = im;
    const xpMode = (TL.ime || []).reduce((last, event) =>
      event.target === 'xpqq' && event.start <= t && (!last || event.start >= last.start) ? event : last, null);
    imeLegacyState.style.display = (xpMode ? imeScheme(xpMode) === 'legacy' : t >= TL.imeLegacyStateOn) ? 'flex' : 'none';

    /* ============ 旧线 ============ */
    if (T.panelIn != null && t >= T.panelIn) {
      const p = easeOut(ramp(t, T.panelIn, T.panelIn + 0.32));
      qqPanel.style.display = 'flex';
      qqPanel.style.opacity = p.toFixed(3);
      qqPanel.style.transform = 'translateX(' + ((1 - p) * 26).toFixed(1) + 'px)';
    } else { qqPanel.style.display = 'none'; }
    if (T.chatIn != null && t >= T.chatIn) {
      const p = easeOut(ramp(t, T.chatIn, T.chatIn + 0.32));
      qqChat.style.display = 'flex';
      qqChat.style.opacity = p.toFixed(3);
      qqChat.style.transform = 'scale(' + (0.965 + 0.035 * p).toFixed(4) + ')';
    } else { qqChat.style.display = 'none'; }
    const lh = xpLogHTML(t);
    if (lh !== lastLog) { qqcLog.innerHTML = lh; lastLog = lh; }
    qqcLog.scrollTop = qqcLog.scrollHeight;
    qqcInput.textContent = typingText('xpqq', t);

    /* ---- 窗口位置（先于镜头测量） ---- */
    applyWindows(t);

    /* ---- 镜头：缩放/平移（放在最后：窗口显隐已更新，锚点才量得准） ---- */
    camera.style.transform = 'none';
    if (imeScheme(im) === 'classic') {
      const caret = document.createElement('span');
      caret.style.cssText = 'display:inline-block;height:17px;vertical-align:middle;border-right:1px solid black';
      qqcInput.append(caret);
      window.classicComposition(xp, caret, {pinyin:imePinyinShown(im,t), candidates:window.imeCandidates(im.pinyin, im.candidates)});
    } else {
      xp.querySelector('.classic-composition')?.remove();
    }
    refreshHiddenAnchors();
    {
      const c = cameraAt(t);
      const fxp = lerp(c.fa[0], c.fb[0], c.p), fyp = lerp(c.fa[1], c.fb[1], c.p);
      const z = c.zoom;
      let tx = 960 - z * fxp, ty = 540 - z * fyp;
      /* 视角限制在 1920×1080 画面内，避免边缘露黑 */
      tx = Math.min(0, Math.max(1920 - 1920 * z, tx));
      ty = Math.min(0, Math.max(1080 - 1080 * z, ty));
      camera.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + z.toFixed(4) + ')';
      /* S5：景深模糊（只作用于 #camera 层：世界+光标；字幕/闪白/黑场不受影响）。blur=0 时不写内联 filter，保持样片逐像素一致 */
      camera.style.filter = c.blur > 0.01 ? 'blur(' + c.blur.toFixed(2) + 'px)' : '';
    }
  }

  window.__setTime = setTime;
  window.__DURATION = TL.duration;
  window.__applyProps = applyProps;
  window.__applyData = applyData;
  window.__auditAnchors = () => ({
    measured: Object.keys(ANCHOR_POINTS),
    missing: ANCHOR_AUDIT.missing.slice(),
    zero: ANCHOR_AUDIT.zero.slice(),
  });
  applyProps();
  applyData();
  measureAnchors();

  /* ---- 预览 / 播放 ---- */
  const q = new URLSearchParams(location.search);
  if (q.has('t')) {
    setTime(parseFloat(q.get('t')) || 0);
  } else {
    function fit() {
      const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      stage.style.transform = 'scale(' + s + ')';
      stage.style.left = ((window.innerWidth - 1920 * s) / 2) + 'px';
      stage.style.top = ((window.innerHeight - 1080 * s) / 2) + 'px';
    }
    fit();
    window.addEventListener('resize', fit);
    const t0 = performance.now();
    function loop(now) {
      const t = ((now - t0) / 1000) % TL.duration;
      setTime(t);
      requestAnimationFrame(loop);
    }
    setTime(0);
    if (!q.has('still')) requestAnimationFrame(loop);
  }
})();
