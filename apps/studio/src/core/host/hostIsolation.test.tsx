import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToString } from "react-dom/server";
import { win11Tokens } from "@dss/theme-runtime";
import { GuestPlaceholderDesktop } from "../../renderers/GuestPlaceholderDesktop";

/**
 * C6 · Host / Guest 隔离双路径回归 + Token 接入结构断言。
 *
 * 两条隔离路径（冻结方案 §6.5 / 任务书 §5.2）：
 * ① 选择器命中路径：Host 应用类（br-/ai-/fe-/rc-）规则必须落在 [data-theme="windows-11"]
 *    作用域内；Guest 占位类（xp-ph-）规则不得出现在 windows-11 作用域。
 * ② 属性继承路径：Guest 根节点显式 data-theme="windows-xp"，并在自身规则中显式提供
 *    字体 / 颜色 / 行高，重置 Host 向下继承的 Win11 自定义属性（--win11-*: initial）。
 *
 * 本文件只做纯静态 / 结构断言：不渲染交互态、不改 State、不引入运行时行为。
 */

const cssSrc = readFileSync(
  fileURLToPath(new URL("../../styles.css", import.meta.url)),
  "utf8",
);
const hostStageSrc = readFileSync(
  fileURLToPath(new URL("./HostStage.tsx", import.meta.url)),
  "utf8",
);

/** 去除 CSS 注释后按规则块切分，抽取每条选择器。 */
const cssNoComments = cssSrc.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = cssNoComments
  .split("}")
  .flatMap((block) => {
    const brace = block.indexOf("{");
    if (brace < 0) return [];
    const selector = block.slice(0, brace).trim();
    const body = block.slice(brace + 1);
    return selector ? [{ selector, body }] : [];
  })
  .map((rule) => ({
    selectors: rule.selector.split(",").map((s) => s.trim()),
    body: rule.body,
  }));

const HOST_APP_CLASS = /\.(br-|ai-|fe-|rc-)/;
const GUEST_CLASS = /\.xp-ph-/;

describe("选择器命中路径：Host 应用类不逃逸出 windows-11 作用域", () => {
  it("每条 br-/ai-/fe-/rc- 规则选择器都带 [data-theme=\"windows-11\"] 前缀", () => {
    for (const rule of rules) {
      const hostSelectors = rule.selectors.filter((s) => HOST_APP_CLASS.test(s));
      for (const selector of hostSelectors) {
        expect(selector, `Host 选择器未限定 windows-11 作用域: ${selector}`).toContain(
          '[data-theme="windows-11"]',
        );
      }
    }
  });

  it("Guest 占位类 xp-ph- 规则不被 windows-11 祖先选择器染色", () => {
    for (const rule of rules) {
      const guestSelectors = rule.selectors.filter((s) => GUEST_CLASS.test(s));
      for (const selector of guestSelectors) {
        expect(selector, `Guest 选择器误入 windows-11 作用域: ${selector}`).not.toContain(
          "windows-11",
        );
      }
    }
  });
});

describe("属性继承路径：Guest 显式覆盖 Host 继承的字体 / 颜色 / 自定义属性", () => {
  it("Guest 占位根节点渲染 data-theme=\"windows-xp\"", () => {
    const html = renderToString(<GuestPlaceholderDesktop sceneId="scene-xp" />);
    expect(html).toContain('data-theme="windows-xp"');
  });

  it(".xp-ph-desktop 规则显式提供字体 / 颜色 / 行高，并重置三条 Win11 继承变量", () => {
    const root = rules.find((r) => r.selectors.some((s) => s === ".xp-ph-desktop"));
    expect(root, "未找到 .xp-ph-desktop 根规则").toBeDefined();
    const body = root!.body;
    expect(body).toMatch(/font-family\s*:/);
    expect(body).toMatch(/color\s*:/);
    expect(body).toMatch(/line-height\s*:/);
    expect(body).toContain("--win11-foreground: initial");
    expect(body).toContain("--win11-muted: initial");
    expect(body).toContain("--win11-hover: initial");
  });
});

describe("HostStage 控件 Token 接入结构", () => {
  const CONTROL_BINDINGS: Array<[string, keyof typeof win11Tokens.controls]> = [
    ["--ctrl-radius", "radius"],
    ["--ctrl-border", "border"],
    ["--ctrl-accent", "accent"],
    ["--ctrl-hover", "hover"],
    ["--ctrl-selected", "selected"],
  ];

  it("根节点声明 data-theme=\"windows-11\"，字体族取自 ThemeSpec 而非 tokens", () => {
    expect(hostStageSrc).toContain('data-theme="windows-11"');
    expect(hostStageSrc).toMatch(/fontFamily:\s*theme\.fontFamily/);
    expect(hostStageSrc).not.toContain("tokens.typography.fontFamily");
  });

  it("五个 --ctrl-* 变量与 tokens.controls 字段一一绑定", () => {
    for (const [cssVar, field] of CONTROL_BINDINGS) {
      const binding = `["${cssVar}" as string]: tokens.controls.${field}`;
      expect(hostStageSrc, `缺少控件变量绑定 ${binding}`).toContain(binding);
      // 变量取值与 Tokens 权威值一致（无第三份散落数值）。
      expect(win11Tokens.controls[field]).toBeTruthy();
    }
  });
});
