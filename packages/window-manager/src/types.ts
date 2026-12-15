/**
 * 窗口管理器纯逻辑契约（不依赖 React / Electron / DOM / 真实时间 / 随机数）。
 *
 * 职责边界：本包只管理窗口实例状态、层级栈（order）、焦点（activeId）与几何信息。
 * 不创建、初始化、删除、复用或归约应用状态（AppState）；应用状态由 App Runtime + Story Runtime 协调。
 */

/** 窗口状态机 */
export type WindowStatus = "normal" | "minimized" | "maximized" | "closed";

/** 最小化前所处的非最小化状态 */
export type RestoreStatus = "normal" | "maximized";

/** 窗口几何信息 */
export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * 窗口实例。只描述窗口本身，不含 AppState。
 * - 层级唯一数据源是 WindowManagerState.order，实例上不存 zIndex。
 * - restoreBounds：最大化前的几何，供恢复。
 * - restoreStatus：最小化前状态，供最小化后恢复。
 */
export interface WindowInstance {
  id: string;
  appType: string;
  instanceId: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  status: WindowStatus;
  restoreBounds: WindowBounds | null;
  restoreStatus: RestoreStatus | null;
}

/** 窗口管理器状态 */
export interface WindowManagerState {
  /** 窗口表：id → 实例（含 minimized / closed 实例） */
  windows: Record<string, WindowInstance>;
  /**
   * 层级栈：仅包含 normal / maximized 窗口。
   * 下标越大越靠前（栈顶最上层）；层级数值由 order 索引派生。
   * minimized / closed 窗口不在此数组中。
   */
  order: string[];
  /** 当前焦点窗口 id；必须是 order 中有效窗口，否则为 null。 */
  activeId: string | null;
}

/** 校验违规条目 */
export interface WindowIssue {
  windowId: string | null;
  message: string;
}

/** 新建窗口所需的窗口层信息（AppState 由 Story Runtime 另行创建，不在此输入内） */
export interface OpenWindowInput {
  id: string;
  appType: string;
  instanceId: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
