import type { ThemeSpec } from "@dss/core";

/**
 * Windows 11 基础主题（Host）。
 * 只承载 ThemeSpec 既有通用契约字段；Win11 专属视觉细节见 ./tokens.ts 的 Win11ThemeTokens。
 * 视觉基调对齐参考帧 ref-m2-11 / 14（深色任务栏与开始菜单、浅色窗口主体、圆角窗口）。
 * 壁纸为渐变占位；真实壁纸素材路径属甲方呈现取舍，未定稿前不随工程分发位图。
 */
export const win11Theme: ThemeSpec = {
  id: "windows-11",
  name: "Windows 11",
  stage: { width: 1920, height: 1080 },
  wallpaper: {
    kind: "gradient",
    stops: [
      { at: 0, color: "#06122e" },
      { at: 0.32, color: "#0d2f6b" },
      { at: 0.55, color: "#2b6ce4" },
      { at: 0.78, color: "#123a8f" },
      { at: 1, color: "#06122e" },
    ],
  },
  window: {
    titleBarHeight: 32,
    radius: 10,
    shadow: true,
    titleFrom: "#2b2b2b",
    titleTo: "#1f1f1f",
    body: "#f3f3f3",
    border: "#e5e7eb",
  },
  taskbar: {
    height: 48,
    background: "rgba(24, 24, 24, 0.72)",
    startButton: true,
    centered: true,
  },
  palette: {
    me: "#cfe7fd",
    ai: "#eef2fc",
    other: "#ffffff",
    text: "#1e1e1e",
    muted: "#8c96a5",
    accent: "#0078d4",
  },
  fontFamily: "Segoe UI, Microsoft YaHei, sans-serif",
  icons: {},
};
