/**
 * 全局类型契约：主题、应用插件、窗口、Story 事件。
 * 这是引擎与外部插件/AI 之间的稳定接口边界。
 */
import type { ReactNode } from "react";

/* ---------------- 主题层 ---------------- */

/** 单套系统主题的视觉参数（XP/7/10/11 各一份） */
export interface ThemeSpec {
  id: string;
  name: string;
  /** 舞台尺寸 */
  stage: { width: number; height: number };
  /** 壁纸：渐变或位图引用 */
  wallpaper:
    { kind: "gradient"; stops: { at: number; color: string }[] } | { kind: "image"; src: string };
  window: {
    titleBarHeight: number;
    radius: number;
    shadow: boolean;
    titleFrom: string;
    titleTo: string;
    body: string;
    border: string;
  };
  taskbar: {
    height: number;
    background: string;
    startButton: boolean;
    centered: boolean;
  };
  palette: {
    me: string;
    ai: string;
    other: string;
    text: string;
    muted: string;
    accent: string;
  };
  fontFamily: string;
  /** 主题内可用的图标资源映射 */
  icons: Record<string, string>;
}

/* ---------------- 应用插件层 ---------------- */

/** 窗口实例在桌面布局中的位置与层级 */
export interface WindowLayout {
  id: string;
  app: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
  z: number;
}

/** 应用插件必须实现的契约。应用不感知自己运行在哪个系统主题上。 */
export interface AppPlugin<State = unknown, Payload = unknown> {
  /** 应用类型标识，对应 Story 事件 target/app */
  type: string;
  /** 初始状态工厂 */
  initState: (windowId: string, initial?: Partial<State>) => State;
  /** 把一条事件应用到状态上，返回新状态（纯函数，便于重放） */
  reduce: (state: State, event: StoryEvent<Payload>) => State;
  /** 渲染本体（接收状态与主题，返回 React 节点由窗口壳挂载） */
  render: (props: AppRenderProps<State>) => ReactNode;
}

export interface AppRenderProps<State> {
  state: State;
  theme: ThemeSpec;
  windowId: string;
}

/* ---------------- Story 剧情协议 ---------------- */

/** 事件类型枚举（可扩展） */
export type StoryEventType =
  | "window.open"
  | "window.close"
  | "chat.receive"
  | "chat.send"
  | "text.type"
  | "candidate.show"
  | "candidate.update"
  | "notepad.set"
  | "logtable.set"
  | "mouse.move"
  | "mouse.click"
  | "anomaly.flag";

/** 单条时间轴事件（整数帧模型） */
export interface StoryEvent<Payload = unknown> {
  /** 事件 id，场景内唯一 */
  id: string;
  /** 发生帧号（非负整数） */
  frame: number;
  /** 同帧执行优先级，升序；相同则按 id 稳定排序 */
  priority: number;
  type: StoryEventType;
  /** 目标窗口/应用 id */
  target: string;
  payload: Payload;
}

/** 一条消息 */
export interface ChatMessage {
  who: "me" | "ai" | "other";
  text: string;
  thinking?: number;
  tool?: string;
}

/** 场景定义 */
export interface StoryScene {
  id: string;
  /** 场景时长（帧数，非负整数） */
  durationFrames: number;
  windows: WindowLayout[];
  events: StoryEvent[];
}

/** 剧情文件（DSDL，带 schemaVersion 供校验与迁移） */
export interface StoryFile {
  schemaVersion: "1.0";
  theme: string;
  /** 项目级时间与画布配置；fps 为每秒帧数，事件内部一律用帧 */
  meta: {
    title: string;
    note?: string;
    fps: number;
    width: number;
    height: number;
    clock?: string;
    caption?: string;
  };
  desktop: { icons: DesktopIcon[] };
  scene: StoryScene;
}

export interface DesktopIcon {
  id: string;
  label: string;
  x: number;
  y: number;
}
