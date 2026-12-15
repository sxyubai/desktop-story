import type { ThemeSpec } from "@dss/core";

/** 由主题壁纸声明计算 CSS 背景（渐变或位图）。 */
export function wallpaperBackground(wp: ThemeSpec["wallpaper"]): string {
  return wp.kind === "gradient"
    ? `linear-gradient(180deg, ${wp.stops.map((s) => `${s.color} ${s.at * 100}%`).join(", ")})`
    : `url(${wp.src})`;
}

/** Host 壁纸背景层。 */
export function HostWallpaper({ theme }: { theme: ThemeSpec }) {
  return (
    <div className="host-wallpaper" style={{ background: wallpaperBackground(theme.wallpaper) }} />
  );
}
