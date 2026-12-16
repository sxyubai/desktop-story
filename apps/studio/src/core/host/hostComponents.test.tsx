import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { win11Tokens } from "@dss/theme-runtime";
import type { DesktopIcon } from "@dss/core";
import { HostStartMenu } from "./HostStartMenu";
import { HostOverlayLayer } from "./HostOverlayLayer";
import { HostDesktopIconLayer } from "./HostDesktopIconLayer";
import { SystemTray } from "./SystemTray";

const noop = () => {};

const icons: DesktopIcon[] = [
  { id: "chat", label: "对话", x: 60, y: 60 },
  { id: "thispc", label: "此电脑", x: 60, y: 200 },
];

describe("Host 浮层结构", () => {
  it("关闭时不渲染开始菜单", () => {
    const html = renderToString(
      <HostOverlayLayer open={false} tokens={win11Tokens} onClose={noop} />,
    );
    expect(html).toBe("");
  });

  it("打开时渲染开始菜单与固定条目", () => {
    const html = renderToString(<HostOverlayLayer open tokens={win11Tokens} onClose={noop} />);
    expect(html).toContain("AI 助手");
    expect(html).toContain("浏览器");
    expect(html).toContain("文件资源管理器");
    expect(html).toContain("远程控制");
  });
});

describe("Host 开始菜单", () => {
  it("含顶部搜索占位框、所有应用入口与推荐条目", () => {
    const html = renderToString(<HostStartMenu tokens={win11Tokens} onMouseDown={noop} />);
    expect(html).toContain("搜索应用、设置和文档");
    expect(html).toContain("所有应用");
    expect(html).toContain("推荐");
    expect(html).toContain("草案.md");
    expect(html).toContain("示例文章");
  });
});

describe("Host 托盘", () => {
  it("时钟按空白拆成时间与日期双行（兼容多空格）", () => {
    const html = renderToString(
      <SystemTray tokens={win11Tokens} clock="2026/12/16  21:30" />,
    );
    expect(html).toContain("21:30");
    expect(html).toContain("2026/12/16");
  });
});

describe("Host 图标层", () => {
  it("按图标声明渲染标签", () => {
    const html = renderToString(
      <HostDesktopIconLayer
        icons={icons}
        tokens={win11Tokens}
        selectedId={null}
        onSelect={noop}
        onLaunch={noop}
      />,
    );
    expect(html).toContain("对话");
    expect(html).toContain("此电脑");
  });
});
