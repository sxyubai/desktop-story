import type { ThemeSpec } from "@dss/core";
import { win11Theme } from "./windows-11/theme";

/** Windows XP 主题包（首个实现，后续按同契约补 Win7/10/11） */
export const windowsXP: ThemeSpec = {
  id: "windows-xp",
  name: "Windows XP",
  stage: { width: 1280, height: 720 },
  wallpaper: {
    kind: "gradient",
    stops: [
      { at: 0, color: "#3973ee" },
      { at: 0.46, color: "#7db4e8" },
      { at: 0.46, color: "#b9d9a8" },
      { at: 1, color: "#2e431c" },
    ],
  },
  window: {
    titleBarHeight: 28,
    radius: 4,
    shadow: true,
    titleFrom: "#3c76c4",
    titleTo: "#1e4e96",
    body: "#f3f3ee",
    border: "#787878",
  },
  taskbar: { height: 40, background: "#3874be", startButton: true, centered: false },
  palette: {
    me: "#cfe7fd",
    ai: "#eef2fc",
    other: "#ffffff",
    text: "#1e1e1e",
    muted: "#8c96a5",
    accent: "#be3c3c",
  },
  fontFamily: "Tahoma, Microsoft YaHei, sans-serif",
  icons: {
    qq: "🐧",
    word: "📄",
    media: "▶️",
    txt: "📝",
  },
};

/** 主题注册表：新增系统主题在此登记，不改核心代码 */
export const themes: Record<string, ThemeSpec> = {
  "windows-xp": windowsXP,
  "windows-11": win11Theme,
};

export function getTheme(id: string): ThemeSpec {
  const t = themes[id];
  if (!t) throw new Error(`未注册主题: ${id}`);
  return t;
}
