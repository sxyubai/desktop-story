/**
 * Win11 专属视觉 Token。
 * 不属于 M1 公共 ThemeSpec：HostStage 显式组合基础主题（theme.ts）与本 Tokens，
 * Win11 组件显式消费；XP 主题与 Guest 不读取这些 Token。
 *
 * 权威映射（冻结方案 §6.2）：
 * - 窗口圆角 / 标题栏高度 / 任务栏背景 / 任务栏高度 → 本 Tokens 为 Host 渲染权威；
 *   ThemeSpec 对应字段保留既有形状与兼容占位，Host 壳不再直接读其取值。
 * - 壁纸观感 → 本 Tokens.wallpaper 为权威；ThemeSpec.wallpaper 保留渐变 / 位图结构与 src 引用。
 * - 字体族 → 唯一权威归 ThemeSpec.fontFamily；本 tokens.typography 只给字号 / 行高 / 字重，
 *   不提供可独立生效的字体族值（typography 内不设 fontFamily 字段）。
 *
 * 取值为贴近参考帧 ref-m2-11 / 14 的占位基线；配色 / 强度 / 清单待甲方呈现取舍定稿（§12），
 * 未定稿前不写成最终产品决定。
 */
export interface Win11ThemeTokens {
  /** 壁纸观感：Bloom 配色 / 柔光层次 / 渐变档位。 */
  wallpaper: {
    stops: { at: number; color: string }[];
    /** 中央柔光颜色。 */
    glowColor: string;
    /** 斜向发光带颜色。 */
    ribbonColor: string;
    /** 边缘渐隐压暗色。 */
    edgeColor: string;
  };
  /** 任务栏（权威：高度 / 背景 / 图标尺寸 / 间距 / 活动指示）。 */
  taskbar: {
    height: number;
    background: string;
    iconSize: number;
    /** 任务栏图标按钮盒尺寸（正方形）。 */
    buttonSize: number;
    /** 任务栏图标按钮圆角。 */
    buttonRadius: string;
    gap: number;
    activeIndicator: string;
  };
  /** 开始菜单浮层。 */
  startMenu: {
    background: string;
    border: string;
    radius: string;
    shadow: string;
    width: number;
    gap: number;
  };
  /** 窗口壳（权威：圆角 / 标题栏高度 / 标题栏外观 / 边框 / 阴影 / 控件）。 */
  window: {
    titleBarHeight: number;
    radius: number;
    titleBackground: string;
    titleColor: string;
    body: string;
    border: string;
    shadow: string;
    controlSize: number;
    controlHover: string;
    controlCloseHover: string;
  };
  /** 应用内控件（P1 白名单共用：按钮 / 输入框 / 标签 / 选中态）。 */
  controls: {
    radius: string;
    border: string;
    accent: string;
    hover: string;
    selected: string;
  };
  /** 图标体系：桌面 / Pinned 彩色面性；系统控件细线；托盘双色小图标。 */
  icons: {
    desktopSize: number;
    desktopSelectedBackground: string;
    labelColor: string;
    appSize: number;
    traySize: number;
  };
  /** 排版参数（字号 / 行高 / 字重；不含字体族，族名归 ThemeSpec.fontFamily）。 */
  typography: {
    baseFontSize: number;
    titleFontSize: number;
    labelFontSize: number;
    lineHeight: number;
    fontWeight: number;
  };
  /** 效果原语（扩散阴影 / 模糊等）。 */
  effects: {
    windowShadow: string;
    menuBlur: number;
    taskbarBlur: number;
  };
  /** 表面色阶。 */
  surface: {
    primary: string;
    secondary: string;
    elevated: string;
  };
  /** 动画时长（P2 暂缓，保留既有示意值；不引入真实系统 API 与异步动效）。 */
  animation: {
    fast: number;
    normal: number;
    slow: number;
  };
}

export const win11Tokens: Win11ThemeTokens = {
  wallpaper: {
    stops: [
      { at: 0, color: "#04060d" },
      { at: 0.3, color: "#08142e" },
      { at: 0.55, color: "#10306b" },
      { at: 0.8, color: "#0a1c44" },
      { at: 1, color: "#04060d" },
    ],
    glowColor: "rgba(80, 140, 255, 0.28)",
    ribbonColor: "rgba(58, 110, 240, 0.50)",
    edgeColor: "rgba(2, 4, 10, 0.80)",
  },
  taskbar: {
    height: 48,
    background: "rgba(24, 24, 24, 0.72)",
    iconSize: 28,
    buttonSize: 38,
    buttonRadius: "4px",
    gap: 8,
    activeIndicator: "rgba(0, 120, 212, 0.55)",
  },
  startMenu: {
    background: "rgba(32, 32, 32, 0.92)",
    border: "rgba(255, 255, 255, 0.08)",
    radius: "8px",
    shadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
    width: 640,
    gap: 10,
  },
  window: {
    titleBarHeight: 32,
    radius: 8,
    titleBackground: "#fafafa",
    titleColor: "#1b1b1b",
    body: "#ffffff",
    border: "#e8eaed",
    shadow: "0 1px 2px rgba(0, 0, 0, 0.06), 0 10px 28px rgba(0, 0, 0, 0.16)",
    controlSize: 20,
    controlHover: "rgba(0, 0, 0, 0.06)",
    controlCloseHover: "#c42b1c",
  },
  controls: {
    radius: "8px",
    border: "#e5e7eb",
    accent: "#0078d4",
    hover: "rgba(0, 120, 212, 0.08)",
    selected: "rgba(0, 120, 212, 0.16)",
  },
  icons: {
    desktopSize: 48,
    desktopSelectedBackground: "rgba(0, 120, 212, 0.35)",
    labelColor: "#ffffff",
    appSize: 20,
    traySize: 13,
  },
  typography: {
    baseFontSize: 13,
    titleFontSize: 14,
    labelFontSize: 12,
    lineHeight: 1.4,
    fontWeight: 400,
  },
  effects: {
    windowShadow: "0 1px 2px rgba(0, 0, 0, 0.06), 0 10px 28px rgba(0, 0, 0, 0.16)",
    menuBlur: 20,
    taskbarBlur: 20,
  },
  surface: {
    primary: "#f3f3f3",
    secondary: "#e9e9e9",
    elevated: "#ffffff",
  },
  animation: {
    fast: 120,
    normal: 200,
    slow: 300,
  },
};
