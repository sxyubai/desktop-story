import type { WindowManagerState } from "@dss/window-manager";

/** 任务栏可见状态：normal / maximized / minimized；closed 不出现在任务栏。 */
export type TaskbarStatus = "normal" | "maximized" | "minimized";

export interface TaskbarItem {
  id: string;
  appType: string;
  title: string;
  status: TaskbarStatus;
  active: boolean;
}

export interface DesktopBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * 由 WM 状态生成任务栏项。closed 窗口不显示；minimized 仍显示但置灰；
 * 顺序按 id 字典序，保证渲染确定。
 */
export function listTaskbar(wm: WindowManagerState): TaskbarItem[] {
  return Object.values(wm.windows)
    .filter((w) => w.status !== "closed")
    .map((w) => ({
      id: w.id,
      appType: w.appType,
      title: w.title,
      status: w.status as TaskbarStatus,
      active: w.id === wm.activeId,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** 最大化铺满几何：占满舞台宽度与高度减去任务栏高度。 */
export function maximizedBounds(
  stage: { width: number; height: number },
  taskbarHeight: number,
): DesktopBounds {
  return {
    x: 0,
    y: 0,
    width: stage.width,
    height: Math.max(0, stage.height - taskbarHeight),
  };
}

/** 任务栏点击行为：最小化→恢复；活动→最小化；其余→激活置顶。 */
export type TaskbarClickAction = "focus" | "minimize" | "restore";

export function taskbarClickAction(item: TaskbarItem): TaskbarClickAction {
  if (item.status === "minimized") return "restore";
  if (item.active) return "minimize";
  return "focus";
}
