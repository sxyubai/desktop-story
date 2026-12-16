import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { win11Tokens } from "@dss/theme-runtime";
import { HostWallpaper, wallpaperBackground } from "./HostWallpaper";

describe("HostWallpaper 壁纸层", () => {
  it("渲染 host-wallpaper 容器，背景含位图引用与 CSS 兜底层", () => {
    const html = renderToString(<HostWallpaper tokens={win11Tokens} />);
    expect(html).toContain("host-wallpaper");
    expect(html).toContain("url(");
    // 兜底渐变层保留位图加载失败时的回退配色
    expect(html).toContain(win11Tokens.wallpaper.edgeColor);
    expect(html).toContain(win11Tokens.wallpaper.ribbonColor);
  });

  it("兜底渐变函数在无位图时仍输出完整多层背景", () => {
    const bg = wallpaperBackground(win11Tokens.wallpaper);
    expect(bg).toContain(win11Tokens.wallpaper.stops[0].color);
    expect(bg).toContain(win11Tokens.wallpaper.glowColor);
  });
});
