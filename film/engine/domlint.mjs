// 模板 / 剧本的静态 DOM 体检（引擎 v1.16 · B2）：未使用 props / 孤立锚点告警。
// 纯函数：输入已装配的模板 HTML 字符串 + 剧本对象，输出 { errors, warnings }（中文）。
// make.mjs 在 buildStage() 之后调用；test.mjs 直接用真实 index.html 和构造的坏 HTML 验证。
import {
  PROP_DEFAULTS, ANCHOR_SELECTORS, CLICK_ANCHORS, CLICK_ANCHOR_SELECTORS, TEMPLATES, JS_PROP_KEYS,
} from './templates.mjs';

/* 在当前 HTML 里查找一个简单 selector：只支持本引擎注册表实际用到的三种形态
 *   #id  /  .class（class 属性里的完整 token） /  [data-anchor="name"]  /  其它子串兜底 */
export function countSelector(html, sel) {
  if (!sel) return 0;
  const s = String(sel).trim();
  let m;
  if ((m = s.match(/^#([\w-]+)$/))) {
    return [...String(html).matchAll(new RegExp('id\\s*=\\s*["\']' + m[1] + '["\']', 'g'))].length;
  }
  if ((m = s.match(/^\.([\w-]+)$/))) {
    let n = 0;
    for (const cm of String(html).matchAll(/class\s*=\s*["']([^"']*)["']/g)) {
      if (cm[1].split(/\s+/).includes(m[1])) n++;
    }
    return n;
  }
  if ((m = s.match(/^\[data-anchor="([^"]+)"\]$/))) {
    return [...String(html).matchAll(new RegExp('data-anchor\\s*=\\s*["\']' + m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']', 'g'))].length;
  }
  return String(html).split(s).length - 1;
}
export function htmlHasSelector(html, sel) {
  if (!sel) return true;
  return countSelector(html, sel) > 0;
}

export function lintTemplateDom(story, html, fragments = null) {
  const errors = [], warnings = [];
  story = story || {};
  const htmlProps = [...String(html).matchAll(/data-prop="([^"]+)"/g)].map(m => m[1]);
  const htmlAnchors = [...String(html).matchAll(/data-anchor="([^"]+)"/g)].map(m => m[1]);

  /* 0) 重复 id：getElementById 只会取到第一个，模板出现重复 id 基本是 bug */
  const idCounts = {};
  for (const im of String(html).matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) idCounts[im[1]] = (idCounts[im[1]] || 0) + 1;
  for (const [id, n] of Object.entries(idCounts)) if (n > 1) warnings.push(`模板 HTML 里 id="${id}" 重复出现 ${n} 次（getElementById 只取第一个，应唯一）`);

  /* 0.1) 模板片段的 data-prop 归属：TEMPLATES[id].props 声明 ↔ <id>.html 实际节点（JS_PROP_KEYS 不要求静态节点） */
  if (fragments) {
    for (const [id, t] of Object.entries(TEMPLATES)) {
      const frag = fragments[id];
      if (frag == null) continue;
      const declared = t.props || [];
      const fragProps = [...String(frag).matchAll(/data-prop="([^"]+)"/g)].map(mm => mm[1]);
      for (const k of declared) {
        if (JS_PROP_KEYS.includes(k)) continue;
        if (!fragProps.includes(k)) warnings.push(`模板 ${id} 的 TEMPLATES.props 声明了 ${k}，但片段 ${id}.html 里没有 data-prop="${k}" 节点（模板归属不符）`);
      }
      for (const k of [...new Set(fragProps)]) if (!declared.includes(k)) warnings.push(`模板片段 ${id}.html 用了 data-prop="${k}"，但 TEMPLATES["${id}"].props 没有登记（模板归属不符）`);
    }
  }

  /* 1) HTML 里的 data-prop 必须在 PROP_DEFAULTS 登记（否则 applyProps 无处可查） */
  const missingProps = [...new Set(htmlProps.filter(k => !(k in PROP_DEFAULTS)))];
  if (missingProps.length) errors.push(...missingProps.map(k => `模板里 data-prop="${k}" 未在 PROP_DEFAULTS / TEMPLATES 登记`));

  /* 2) 未使用 props（模板侧）：PROP_DEFAULTS 登记了，但 HTML 无 data-prop 节点，JS 也不消费 */
  const domUnused = Object.keys(PROP_DEFAULTS).filter(k => !htmlProps.includes(k) && !JS_PROP_KEYS.includes(k));
  if (domUnused.length) warnings.push('PROP_DEFAULTS 里这些键在 HTML 中没有对应节点且不在 JS_PROP_KEYS（模板未使用 props）: ' + domUnused.join(', '));

  /* 3) 未使用 props（注册表归属）：登记的键既不属于任一模板的 props，也不在 JS_PROP_KEYS → 没有任何渲染路径消费它 */
  const owned = new Set([...Object.values(TEMPLATES).flatMap(t => t.props || []), ...JS_PROP_KEYS]);
  const orphanProps = Object.keys(PROP_DEFAULTS).filter(k => !owned.has(k));
  if (orphanProps.length) warnings.push('PROP_DEFAULTS 里这些键不属于任何模板也不在 JS_PROP_KEYS（未使用 props）: ' + orphanProps.join(', '));

  /* 4) 未使用 props（剧本侧）：story.props 设置了已登记的键，但模板 HTML 里没有对应 data-prop 节点、JS 也不消费 */
  const storyUnused = Object.keys(story.props || {}).filter(k => (k in PROP_DEFAULTS) && !htmlProps.includes(k) && !JS_PROP_KEYS.includes(k));
  if (storyUnused.length) warnings.push('剧本 props 里这些键在模板 HTML 里没有对应节点、JS 也不消费（未使用 props）: ' + storyUnused.join(', '));

  /* 5) 模板组件 selector 必须在装配后的 HTML 里找得到 */
  for (const [id, t] of Object.entries(TEMPLATES)) {
    if (t.selector && !htmlHasSelector(html, t.selector)) warnings.push(`模板 ${id} 的 selector ${t.selector} 在 HTML 里找不到`);
    else if (t.selector && countSelector(html, t.selector) > 1) warnings.push(`模板 ${id} 的 selector ${t.selector} 命中 ${countSelector(html, t.selector)} 个元素（应唯一）`);
  }

  /* 6) 孤立锚点（注册表侧）：镜头锚点 / 点击锚点的 selector 在装配后的 HTML 里没有节点 */
  for (const [name, sel] of Object.entries(ANCHOR_SELECTORS)) {
    if (!sel) continue;   // center 是虚拟锚点
    if (!htmlHasSelector(html, sel)) warnings.push(`锚点 ${name} 的 selector ${sel} 在模板 HTML 里找不到节点（孤立锚点）`);
    else if (countSelector(html, sel) > 1) warnings.push(`锚点 ${name} 的 selector ${sel} 命中 ${countSelector(html, sel)} 个元素（应唯一）`);
  }
  for (const [name, sel] of Object.entries(CLICK_ANCHOR_SELECTORS)) {
    if (sel && !htmlHasSelector(html, sel)) warnings.push(`点击锚点 ${name} 的 selector ${sel} 在模板 HTML 里找不到节点（孤立锚点）`);
    else if (sel && countSelector(html, sel) > 1) warnings.push(`点击锚点 ${name} 的 selector ${sel} 命中 ${countSelector(html, sel)} 个元素（应唯一）`);
  }
  for (const [target, anchor] of Object.entries(CLICK_ANCHORS)) {
    if (!ANCHOR_SELECTORS[anchor] && !CLICK_ANCHOR_SELECTORS[anchor]) warnings.push(`点击目标 ${target} 映射的锚点 ${anchor} 没有登记 selector（孤立锚点）`);
  }

  /* 7) 孤立锚点（DOM 侧）：HTML 里出现 data-anchor，但不在 CLICK_ANCHOR_SELECTORS 注册表 */
  for (const name of [...new Set(htmlAnchors.filter(n => !(n in CLICK_ANCHOR_SELECTORS)))]) {
    warnings.push(`模板里的 data-anchor="${name}" 未在 CLICK_ANCHOR_SELECTORS 登记（孤立锚点）`);
  }

  /* 8) 孤立锚点（剧本侧）：camera.focus / click.target 指向注册了名字、但模板 HTML 里没有节点的锚点 */
  (story.camera || []).forEach((k, i) => {
    if (!k || typeof k.focus !== 'string' || k.focus === 'center') return;
    const sel = ANCHOR_SELECTORS[k.focus];
    if (sel && !htmlHasSelector(html, sel)) warnings.push(`camera[${i}].focus "${k.focus}" 在模板 HTML 里找不到对应节点（孤立锚点）`);
  });
  const clickTargets = [...new Set((story.beats || []).filter(b => b && b.act === 'click' && typeof b.target === 'string').map(b => b.target))];
  for (const target of clickTargets) {
    const anchor = CLICK_ANCHORS[target];
    if (!anchor) continue;   // 未知 target 由 validateStory 报错
    const sel = ANCHOR_SELECTORS[anchor] || CLICK_ANCHOR_SELECTORS[anchor];
    if (sel && !htmlHasSelector(html, sel)) warnings.push(`click.target "${target}" 对应的锚点在模板 HTML 里找不到节点（孤立锚点）`);
  }

  return { errors, warnings };
}
