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
  });

  it("未登记 id 回退通用窗口图标", () => {
    expect(hostIconKind("unknown-app")).toBe("default");
  });

  it("HostIcon 渲染为 SVG，未知 id 不抛错", () => {
    const html = renderToString(<HostIcon id="unknown-app" size={24} />);
    expect(html).toContain("<svg");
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
