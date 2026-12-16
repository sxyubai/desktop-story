import type { Win11ThemeTokens } from "@dss/theme-runtime";

type WallpaperTokens = Win11ThemeTokens["wallpaper"];

/**
 * 由壁纸 Token 计算多层 CSS 背景（顶层→底层）：
 * 边缘压暗 → 斜向发光带 → 中央柔光 → 深蓝底渐变。
 * 配色 / 层次归 tokens.wallpaper 权威；纯 CSS 第一步，位图增强留后续可选方案。
 */
export function wallpaperBackground(w: WallpaperTokens): string {
  const base = `linear-gradient(180deg, ${w.stops
    .map((s) => `${s.color} ${s.at * 100}%`)
    .join(", ")})`;
  const glow = `radial-gradient(ellipse 62% 70% at 62% 46%, ${w.glowColor} 0%, transparent 70%)`;
  const ribbon = `linear-gradient(135deg, transparent 30%, ${w.ribbonColor} 52%, transparent 74%)`;
  const edge = `radial-gradient(ellipse 120% 120% at 50% 50%, transparent 55%, ${w.edgeColor} 100%)`;
  return `${edge}, ${ribbon}, ${glow}, ${base}`;
}

/** Host 壁纸背景层；渐变档位与柔光层次取自 tokens.wallpaper。 */
export function HostWallpaper({ tokens }: { tokens: Win11ThemeTokens }) {
  return (
    <div className="host-wallpaper" style={{ background: wallpaperBackground(tokens.wallpaper) }} />
  );
}
