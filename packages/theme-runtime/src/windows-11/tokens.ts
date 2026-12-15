/**
 * Win11 专属视觉 Token。
 * 不属于 M1 公共 ThemeSpec：HostStage 显式组合基础主题（theme.ts）与本 Tokens，
 * Win11 组件显式消费；XP 主题继续沿用原有定义，不读取这些 Token。
 * 字段为示意基线，最终以源码实际需要与甲方视觉定稿为准。
 */
export interface Win11ThemeTokens {
  /** 开始菜单浮层 */
  startMenu: {
    background: string;
    border: string;
    radius: string;
    shadow: string;
    width: number;
  };
  /** 任务栏 */
  taskbar: {
    background: string;
    height: number;
    iconSize: number;
    gap: number;
  };
  /** 桌面图标 */
  desktopIcon: {
    size: number;
    selectedBackground: string;
    labelColor: string;
  };
  /** 表面色阶 */
  surface: {
    primary: string;
    secondary: string;
    elevated: string;
  };
  /** 窗口与控件 */
  window: {
    radius: number;
    borderColor: string;
    controlSize: number;
    minWidth: number;
    minHeight: number;
    controlHover: string;
    controlCloseHover: string;
  };
  /** 动画时长（ms） */
  animation: {
    fast: number;
    normal: number;
    slow: number;
  };
}

export const win11Tokens: Win11ThemeTokens = {
  startMenu: {
    background: "rgba(32, 32, 32, 0.92)",
    border: "rgba(255, 255, 255, 0.08)",
    radius: "10px",
    shadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
    width: 520,
  },
  taskbar: {
    background: "rgba(24, 24, 24, 0.72)",
    height: 48,
    iconSize: 28,
    gap: 8,
  },
  desktopIcon: {
    size: 48,
    selectedBackground: "rgba(0, 120, 212, 0.35)",
    labelColor: "#ffffff",
  },
  surface: {
    primary: "#f3f3f3",
    secondary: "#e9e9e9",
    elevated: "#ffffff",
  },
  window: {
    radius: 10,
    borderColor: "#e5e7eb",
    controlSize: 20,
    minWidth: 280,
    minHeight: 180,
    controlHover: "rgba(255, 255, 255, 0.12)",
    controlCloseHover: "#c42b1c",
  },
  animation: {
    fast: 120,
    normal: 200,
    slow: 300,
  },
};
