// 模板 / 剧本的静态 DOM 体检（引擎 v1.16 · B2）：未使用 props / 孤立锚点告警。
// 纯函数：输入已装配的模板 HTML 字符串 + 剧本对象，输出 { errors, warnings }（中文）。
// make.mjs 在 buildStage() 之后调用；test.mjs 直接用真实 index.html 和构造的坏 HTML 验证。
import {
  PROP_DEFAULTS, ANCHOR_SELECTORS, CLICK_ANCHORS, CLICK_ANCHOR_SELECTORS, TEMPLATES, JS_PROP_KEYS,
} from './templates.mjs';

/* 在当前 HTML 里查找一个简单 selector：只支持本引擎注册表实际用到的三种形态
 *   #id  /  .class（class 属性里的完整 token） /  [data-anchor="name"]  /  其它子串兜底 */
export function htmlHasSelector(html, sel) {
  if (!sel) return true;
  const s = String(sel).trim();
  let m;
  if ((m = s.match(/^#([\w-]+)$/))) {
    return new RegExp('id\\s*=\\s*["\']' + m[1] + '["\']').test(html);
  }
  if ((m = s.match(/^\.([\w-]+)$/))) {
    for (const cm of html.matchAll(/class\s*=\s*["']([^"']*)["']/g)) {
      if (cm[1].split(/\s+/).includes(m[1])) return true;
    }
    return false;
  }
  if ((m = s.match(/^\[data-anchor="([^"]+)"\]$/))) {
    return new RegExp('data-anchor\\s*=\\s*["\']' + m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']').test(html);
  }
  return html.includes(s);
}

export function lintTemplateDom(story, html) {
  const errors = [], warnings = [];
  story = story || {};
  const htmlProps = [...String(html).matchAll(/data-prop="([^"]+)"/g)].map(m => m[1]);
  const htmlAnchors = [...String(html).matchAll(/data-anchor="([^"]+)"/g)].map(m => m[1]);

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
  }

  /* 6) 孤立锚点（注册表侧）：镜头锚点 / 点击锚点的 selector 在装配后的 HTML 里没有节点 */
  for (const [name, sel] of Object.entries(ANCHOR_SELECTORS)) {
    if (!sel) continue;   // center 是虚拟锚点
    if (!htmlHasSelector(html, sel)) warnings.push(`锚点 ${name} 的 selector ${sel} 在模板 HTML 里找不到节点（孤立锚点）`);
  }
  for (const [name, sel] of Object.entries(CLICK_ANCHOR_SELECTORS)) {
    if (sel && !htmlHasSelector(html, sel)) warnings.push(`点击锚点 ${name} 的 selector ${sel} 在模板 HTML 里找不到节点（孤立锚点）`);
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
