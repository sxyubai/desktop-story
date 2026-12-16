import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { win11Tokens } from "@dss/theme-runtime";
import { HostWallpaper, wallpaperBackground } from "./HostWallpaper";

describe("HostWallpaper 壁纸层", () => {
  it("默认渲染位图层与恒在的兜底渐变层", () => {
    const html = renderToString(<HostWallpaper tokens={win11Tokens} />);
    expect(html).toContain("host-wallpaper");
    expect(html).toContain("host-wallpaper-image");
    expect(html).toContain("host-wallpaper-fallback");
    expect(html).toContain("url(");
    expect(html).toContain(win11Tokens.wallpaper.edgeColor);
    expect(html).toContain(win11Tokens.wallpaper.ribbonColor);
  });

  it("位图资源缺失时仅隐藏位图层，兜底渐变仍可见、布局结构不塌", () => {
    const html = renderToString(<HostWallpaper tokens={win11Tokens} wallpaperSrc="" />);
    // 位图层不渲染
    expect(html).not.toContain("host-wallpaper-image");
    expect(html).not.toContain("url(");
    // 容器与兜底层仍在，渐变配色可见
    expect(html).toContain("host-wallpaper");
    expect(html).toContain("host-wallpaper-fallback");
    expect(html).toContain(win11Tokens.wallpaper.edgeColor);
    expect(html).toContain(win11Tokens.wallpaper.ribbonColor);
    expect(html).toContain(win11Tokens.wallpaper.stops[0].color);
  });

  it("兜底渐变函数在无位图时仍输出完整多层背景", () => {
    const bg = wallpaperBackground(win11Tokens.wallpaper);
    expect(bg).toContain(win11Tokens.wallpaper.stops[0].color);
    expect(bg).toContain(win11Tokens.wallpaper.glowColor);
  });
});
