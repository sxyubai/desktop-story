import type { StoryFile, StoryEvent, WindowLayout, ChatMessage } from "@dss/core";
import { getApp, hasApp } from "@dss/app-runtime";

/** 各应用内部状态形状 */
export interface ChatState {
  messages: (ChatMessage & { started: boolean })[];
}
export interface NotepadState {
  lines: string[];
}
export interface LogTableState {
  headers: string[];
  rows: string[][];
}
export interface CandidateState {
  visible: boolean;
  pinyin: string;
  options: string[];
  emptyDelay: number;
}

/** 引擎在某一帧的完整可序列化状态（用于重放/确定性渲染） */
export interface EngineState {
  windows: WindowLayout[];
  apps: Record<string, unknown>;
  candidate: CandidateState;
  mouse: { x: number; y: number };
}

/** 校验 Story 文件结构，返回错误列表（空数组表示通过） */
export function validateStory(story: StoryFile): string[] {
  const errs: string[] = [];
  if (story.version !== "1.0") errs.push("version 必须为 1.0");
  if (!story.theme) errs.push("缺少 theme");
  if (!story.scene || !Array.isArray(story.scene.events)) errs.push("scene.events 缺失");
  if (story.scene.duration <= 0) errs.push("scene.duration 必须 > 0");
  const knownWindows = new Set(story.scene.windows.map((w) => w.id));
  // 非窗口目标：候选条、鼠标等全局元素
  const globalTargets = new Set(["candidate", "cursor"]);
  for (const e of story.scene.events) {
    if (typeof e.time !== "number" || e.time < 0) errs.push(`事件时间非法: ${e.type}`);
    if (!knownWindows.has(e.target) && !globalTargets.has(e.target))
      errs.push(`事件目标未在 windows 声明: ${e.target}`);
  }
  return errs;
}

/** 从初始布局构建空状态 */
export function initialState(story: StoryFile): EngineState {
  const apps: Record<string, unknown> = {};
  for (const w of story.scene.windows) {
    if (hasApp(w.app)) apps[w.id] = getApp(w.app).initState(w.id);
  }
  return {
    windows: story.scene.windows.map((w) => ({ ...w })),
    apps,
    candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
    mouse: { x: 0, y: 0 },
  };
}

/** 鼠标关键点缓动插值 */
function ease(p: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
}

/**
 * 纯函数：根据事件列表计算时间 t 应有的状态。
 * 不修改 DOM、不依赖实时播放进度，可重复调用得到一致结果。
 */
export function computeState(story: StoryFile, t: number): EngineState {
  let state = initialState(story);

  for (const ev of story.scene.events) {
    if (ev.time > t) continue;
    state = applyEvent(state, ev);
  }

  // 鼠标轨迹（由事件 mouse.move 关键点驱动，这里做插值落在最后两点之间）
  const moves = story.scene.events
    .filter((e) => e.type === "mouse.move")
    .map((e) => ({ t: e.time, ...(e.payload as { x: number; y: number }) }));
  if (moves.length) {
    let a = moves[0];
    let b = moves[moves.length - 1];
    for (let i = 0; i < moves.length - 1; i++) {
      if (t >= moves[i].t && t <= moves[i + 1].t) {
        a = moves[i];
        b = moves[i + 1];
        break;
      }
    }
    if (t <= moves[0].t) {
      a = b = moves[0];
    }
    if (t >= moves[moves.length - 1].t) {
      a = b = moves[moves.length - 1];
    }
    const p = (t - a.t) / Math.max(0.001, b.t - a.t);
    state.mouse = {
      x: a.x + (b.x - a.x) * ease(p),
      y: a.y + (b.y - a.y) * ease(p),
    };
  }
  return state;
}

/** 把单条事件应用到状态（按目标应用类型分发） */
function applyEvent(state: EngineState, ev: StoryEvent): EngineState {
  const apps = { ...state.apps };
  switch (ev.type) {
    case "window.open":
    case "window.close": {
      const windows = state.windows.map((w) =>
        w.id === ev.target ? { ...w, visible: ev.type === "window.open" } : w,
      );
      return { ...state, windows };
    }
    case "chat.receive":
    case "chat.send": {
      const prev: ChatState = (apps[ev.target] as ChatState) ?? { messages: [] };
      const msg = ev.payload as ChatMessage;
      apps[ev.target] = { messages: [...prev.messages, { ...msg, started: true }] };
      break;
    }
    case "notepad.set": {
      apps[ev.target] = { lines: (ev.payload as { lines: string[] }).lines } satisfies NotepadState;
      break;
    }
    case "logtable.set": {
      apps[ev.target] = ev.payload as LogTableState;
      break;
    }
    case "candidate.show":
    case "candidate.update": {
      state = {
        ...state,
        candidate: {
          ...state.candidate,
          ...(ev.payload as Partial<CandidateState>),
          visible: true,
        },
      };
      break;
    }
    case "anomaly.flag":
      // 预留：异常事件由 Anomaly Engine 后续扩展
      break;
    default:
      break;
  }
  return { ...state, apps };
}
