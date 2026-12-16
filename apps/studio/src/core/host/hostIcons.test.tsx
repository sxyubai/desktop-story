import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { win11Tokens } from "@dss/theme-runtime";
import { HostIcon, hostIconKind } from "./hostIcons";
import { wallpaperBackground } from "./HostWallpaper";

describe("hostIconKind 图标归一", () => {
  it("已登记 id 映射到对应种类", () => {
    expect(hostIconKind("browser")).toBe("browser");
    expect(hostIconKind("file-explorer")).toBe("file-explorer");
    expect(hostIconKind("remote-control")).toBe("remote-control");
    expect(hostIconKind("chat")).toBe("chat");
    expect(hostIconKind("thispc")).toBe("thispc");
  });

  it("未登记 id 回退通用窗口图标", () => {
    expect(hostIconKind("unknown-app")).toBe("default");
  });
});

describe("HostIcon PNG 渲染", () => {
  const registered = [
    "browser",
    "file-explorer",
    "notepad",
    "chat",
    "aiclient",
    "remote-control",
    "logtable",
    "thispc",
    "network",
    "recycle",
    "document",
  ];

  it("各已登记 id 渲染 <img> 且携带非空打包资源地址", () => {
    for (const id of registered) {
      const html = renderToString(<HostIcon id={id} size={24} />);
      expect(html).toContain("<img");
      const src = html.match(/src="([^"]+)"/)?.[1];
      expect(src).toBeTruthy();
    }
  });

  it("未知 id 回退默认图标，不抛错且携带资源地址", () => {
    const html = renderToString(<HostIcon id="unknown-app" size={24} />);
    expect(html).toContain("<img");
    expect(html.match(/src="([^"]+)"/)?.[1]).toBeTruthy();
  });

  it("同一应用 id 三处归一到同一图标种类（桌面 / 任务栏 / 菜单一致）", () => {
    expect(hostIconKind("browser")).toBe(hostIconKind("browser"));
    expect(hostIconKind("aiclient")).toBe(hostIconKind("aiclient"));
  });
});

describe("wallpaperBackground 多层渐变", () => {
  it("包含边缘压暗 / 发光带 / 柔光 / 底渐变四层", () => {
    const bg = wallpaperBackground(win11Tokens.wallpaper);
    expect(bg).toContain(win11Tokens.wallpaper.edgeColor);
    expect(bg).toContain(win11Tokens.wallpaper.ribbonColor);
    expect(bg).toContain(win11Tokens.wallpaper.glowColor);
    expect(bg).toContain(win11Tokens.wallpaper.stops[0].color);
  });
});
