import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { win11Theme, win11Tokens } from "@dss/theme-runtime";
import type { WindowInstance } from "@dss/window-manager";
import { WindowShell } from "./WindowShell";

const noop = () => {};

function instance(over: Partial<WindowInstance> = {}): WindowInstance {
  return {
    id: "w1",
    appType: "browser",
    instanceId: "w1",
    title: "浏览器",
    x: 0,
    y: 0,
    width: 400,
    height: 300,
    status: "normal",
    restoreBounds: null,
    restoreStatus: null,
    ...over,
  };
}

const shellProps = {
  zIndex: 1,
  maxBounds: { x: 0, y: 0, width: 1280, height: 680 },
  onActivate: noop,
  onMinimize: noop,
  onToggleMaximize: noop,
  onClose: noop,
  onMove: noop,
  onResize: noop,
};

describe("WindowShell Win11 tokens 外观", () => {
  it("接入 tokens.window：浅底标题栏 + 细线 SVG 控件，无旧字符按钮", () => {
    const html = renderToString(
      <WindowShell instance={instance()} active theme={win11Theme} tokens={win11Tokens} {...shellProps} />,
    );
    expect(html).toContain(`background:${win11Tokens.window.titleBackground}`);
    expect(html).toContain("win-ctrl");
    expect(html).toContain("win-close");
    expect(html).toContain("<svg");
    // 旧示意字符按钮不再出现
    expect(html).not.toContain("—");
    expect(html).not.toContain("❐");
  });

  it("不传 tokens 时回退 ThemeSpec 旧渐变路径，不抛错", () => {
    const html = renderToString(
      <WindowShell instance={instance()} active theme={win11Theme} {...shellProps} />,
    );
    expect(html).toContain("win-title");
    expect(html).toContain(win11Theme.window.titleFrom);
  });

  it("非活动窗口标题文字降透明以区分焦点", () => {
    const html = renderToString(
      <WindowShell instance={instance()} active={false} theme={win11Theme} tokens={win11Tokens} {...shellProps} />,
    );
    expect(html).toContain("rgba(27, 27, 27, 0.55)");
  });
});
