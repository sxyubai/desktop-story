import type { Win11ThemeTokens } from "@dss/theme-runtime";

/** 由壁纸渐变 stops 计算 CSS 背景（渐变档位归 tokens.wallpaper 权威，§6.2）。 */
export function wallpaperBackground(stops: { at: number; color: string }[]): string {
  return `linear-gradient(180deg, ${stops.map((s) => `${s.color} ${s.at * 100}%`).join(", ")})`;
}

/** Host 壁纸背景层；渐变档位与柔光层次取自 tokens.wallpaper。 */
export function HostWallpaper({ tokens }: { tokens: Win11ThemeTokens }) {
  return (
    <div className="host-wallpaper" style={{ background: wallpaperBackground(tokens.wallpaper.stops) }} />
  );
}
