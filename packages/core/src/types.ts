/**
 * 全局类型契约：主题、窗口、Story 事件。
 * 这是引擎与外部插件/AI 之间的稳定接口边界。
 */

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

/* ---------------- 窗口布局 ---------------- */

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

/* ---------------- Story 剧情协议 ---------------- */

/** 事件类型枚举（可扩展） */
export type StoryEventType =
  | "window.open"
  | "window.close"
  | "window.focus"
  | "window.minimize"
  | "window.maximize"
  | "window.restore"
  | "chat.receive"
  | "chat.send"
  | "text.type"
  | "candidate.show"
  | "candidate.update"
  | "notepad.set"
  | "logtable.set"
  | "mouse.move"
  | "mouse.click"
  | "anomaly.flag"
  | "aiclient.create-conversation"
  | "aiclient.switch-conversation"
  | "aiclient.message"
  | "aiclient.message-block"
  | "aiclient.generation"
  | "aiclient.complete"
  | "browser.open-tab"
  | "browser.close-tab"
  | "browser.switch-tab"
  | "browser.navigate"
  | "browser.set-page"
  | "file.navigate"
  | "file.select"
  | "file.create"
  | "file.delete"
  | "remote.connect"
  | "remote.succeeded"
  | "remote.failed"
  | "remote.disconnect"
  | "remote.update-device"
  | "remote.set-viewport";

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
