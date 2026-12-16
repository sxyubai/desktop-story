import type { Win11ThemeTokens } from "@dss/theme-runtime";

type WallpaperTokens = Win11ThemeTokens["wallpaper"];

/**
 * 由壁纸 Token 计算多层 CSS 背景（顶层→底层）：
 * 边缘压暗 → 斜向丝带高光 → 右上青光团 → 右中主光团 → 中央柔光 → 深蓝底渐变。
 * 配色 / 层次归 tokens.wallpaper 权威；纯 CSS 第一步，位图增强留后续可选方案。
 * 光团锚点偏右中，左侧与边缘压暗，对标 ref-m2-11 的深蓝丝带氛围。
 */
export function wallpaperBackground(w: WallpaperTokens): string {
  const base = `linear-gradient(180deg, ${w.stops
    .map((s) => `${s.color} ${s.at * 100}%`)
    .join(", ")})`;
  const mainOrb = `radial-gradient(ellipse 55% 62% at 64% 44%, ${w.ribbonColor} 0%, transparent 68%)`;
  const upperOrb = `radial-gradient(ellipse 38% 44% at 78% 26%, ${w.glowColor} 0%, transparent 70%)`;
  const ribbon = `linear-gradient(125deg, transparent 34%, ${w.ribbonColor} 50%, transparent 68%)`;
  const glow = `radial-gradient(ellipse 60% 66% at 50% 50%, ${w.glowColor} 0%, transparent 72%)`;
  const edge = `radial-gradient(ellipse 120% 120% at 50% 50%, transparent 52%, ${w.edgeColor} 100%)`;
  return `${edge}, ${ribbon}, ${upperOrb}, ${mainOrb}, ${glow}, ${base}`;
}

/** Host 壁纸背景层；渐变档位与柔光层次取自 tokens.wallpaper。 */
export function HostWallpaper({ tokens }: { tokens: Win11ThemeTokens }) {
  return (
    <div className="host-wallpaper" style={{ background: wallpaperBackground(tokens.wallpaper) }} />
  );
}
