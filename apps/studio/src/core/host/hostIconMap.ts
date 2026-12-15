import type { DesktopBounds } from "../desktopPreview";

/**
 * Host 桌面图标 → 应用类型映射（M2.1 本地预览层）。
 * 真实映射现有已注册应用；未实现入口为占位，本阶段不启动。
 * 不新增正式 AppDefinition，不向 Story 协议写入新应用类型。
 */
export interface HostIconEntry {
  /** 对应已注册 appType；null 表示占位入口，不启动。 */
  appType: string | null;
  /** 窗口标题。 */
  title: string;
  /** 是否为占位入口（仅视觉，不响应启动）。 */
  placeholder: boolean;
  /** 双击启动时的默认开窗几何（逻辑坐标）。 */
  bounds: DesktopBounds;
}

const LAUNCH_BOUNDS: DesktopBounds[] = [
  { x: 180, y: 120, width: 520, height: 360 },
  { x: 560, y: 200, width: 380, height: 260 },
  { x: 900, y: 150, width: 440, height: 240 },
];

export const HOST_ICON_MAP: Record<string, HostIconEntry> = {
  chat: {
    appType: "chat",
    title: "对话",
    placeholder: false,
    bounds: LAUNCH_BOUNDS[0],
  },
  notepad: {
    appType: "notepad",
    title: "记事本",
    placeholder: false,
    bounds: LAUNCH_BOUNDS[1],
  },
  logtable: {
    appType: "logtable",
    title: "输入法日志",
    placeholder: false,
    bounds: LAUNCH_BOUNDS[2],
  },
  thispc: {
    appType: null,
    title: "此电脑",
    placeholder: true,
    bounds: { x: 0, y: 0, width: 0, height: 0 },
  },
};

/** 取图标映射；未登记返回 undefined。 */
export function hostIconEntry(id: string): HostIconEntry | undefined {
  return HOST_ICON_MAP[id];
}
