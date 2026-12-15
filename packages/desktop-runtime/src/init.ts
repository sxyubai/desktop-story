import type { WindowLayout } from "@dss/core";
import { validateWindowManagerState } from "@dss/window-manager";
import type { WindowInstance, WindowManagerState } from "@dss/window-manager";
import type { DesktopState, InitDesktopInput } from "./types";

/**
 * 静态 WindowLayout → 运行期窗口实例。
 * - visible: true → normal；false → closed（旧模型无最小化语义，不归为 minimized）。
 * - 几何字段 w/h → width/height。
 */
function toInstance(layout: WindowLayout): WindowInstance {
  return {
    id: layout.id,
    appType: layout.app,
    instanceId: layout.id,
    title: layout.title,
    x: layout.x,
    y: layout.y,
    width: layout.w,
    height: layout.h,
    status: layout.visible ? "normal" : "closed",
    restoreBounds: null,
    restoreStatus: null,
  };
}

/**
 * 从静态场景声明初始化桌面状态。
 *
 * 层级迁移：可见窗口按旧 `z` 升序排入 order（栈顶索引最大 = z 最大，与旧 CSS z-index 表现一致）；
 * z 相同时按 scene.windows 原始顺序稳定排序。初始 activeId 为 order 栈顶；无可见窗口为 null。
 *
 * 纯函数：不修改传入 layouts / icons；不创建应用状态（AppState 归 App Runtime + Story Runtime）。
 */
export function initDesktopState(input: InitDesktopInput): DesktopState {
  const windows: Record<string, WindowInstance> = {};
  const visible: { id: string; z: number; index: number }[] = [];

  input.windows.forEach((layout, index) => {
    const inst = toInstance(layout);
    windows[layout.id] = inst;
    if (layout.visible) {
      visible.push({ id: layout.id, z: layout.z, index });
    }
  });

  // z 升序；同分按原始数组顺序，保证旧样例叠层不变化。
  visible.sort((a, b) => a.z - b.z || a.index - b.index);
  const order = visible.map((v) => v.id);
  const activeId = order.length > 0 ? order[order.length - 1] : null;

  const windowState: WindowManagerState = { windows, order, activeId };

  // 初始化即应满足全部不变量；违规属于初始化数据问题，在此暴露。
  const issues = validateWindowManagerState(windowState);
  if (issues.length > 0) {
    throw new Error(`initDesktopState: 窗口状态不变量违规: ${issues.map((i) => i.message).join("; ")}`);
  }

  return {
    windows: windowState,
    desktop: { icons: [...input.icons] },
  };
}
