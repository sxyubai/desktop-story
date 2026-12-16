import type { Win11ThemeTokens } from "@dss/theme-runtime";
import wallpaperUrl from "../../assets/wallpapers/win11-dark.jpg";

type WallpaperTokens = Win11ThemeTokens["wallpaper"];

/**
 * 兜底多层 CSS 渐变（位图加载失败 / 回退时使用）：
 * 边缘压暗 → 斜向丝带高光 → 右上青光团 → 右中主光团 → 中央柔光 → 深蓝底渐变。
 * 配色 / 层次归 tokens.wallpaper 权威；保留供回退路径与视觉测试引用。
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

interface HostWallpaperProps {
  tokens: Win11ThemeTokens;
  /** 位图地址；缺省取打包资源。传入空串模拟资源缺失，验证兜底层回退。 */
  wallpaperSrc?: string;
}

/**
 * Host 壁纸背景层：下层为恒在的 CSS 兜底渐变，上层为深色丝带位图；
 * 位图缺失 / 加载失败时上层透明，露出下层渐变，两层同尺寸 absolute，布局不偏移。
 */
export function HostWallpaper({ tokens, wallpaperSrc = wallpaperUrl }: HostWallpaperProps) {
  return (
    <div className="host-wallpaper">
      <div
        className="host-wallpaper-fallback"
        style={{ background: wallpaperBackground(tokens.wallpaper) }}
      />
      {wallpaperSrc ? (
        <div
          className="host-wallpaper-image"
          style={{ backgroundImage: `url(${wallpaperSrc})` }}
        />
      ) : null}
    </div>
  );
}
