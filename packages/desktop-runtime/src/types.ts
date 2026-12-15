import type { DesktopIcon, WindowLayout } from "@dss/core";
import type { WindowManagerState } from "@dss/window-manager";

/**
 * 桌面状态聚合。
 * - windows：窗口管理器状态（实例 / 层级栈 / 焦点）。
 * - desktop：桌面级图标数据（复用 core.DesktopIcon，不另建图标模型）。
 * 活动窗口统一走 windows.activeId，不重复保存。
 */
export interface DesktopState {
  windows: WindowManagerState;
  desktop: { icons: DesktopIcon[] };
}

/** 初始化输入：静态场景窗口声明 + 桌面图标。 */
export interface InitDesktopInput {
  windows: WindowLayout[];
  icons: DesktopIcon[];
}
