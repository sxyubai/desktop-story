import type { StoryFile, StoryEvent, WindowLayout } from "@dss/core";
import { assertFrame } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";

/** 各应用实例状态（由注册表内 AppDefinition 持有自己的 State 类型）。 */
export interface AppInstanceState<State = unknown> {
  appType: string;
  instanceId: string;
  state: State;
}

/** 输入法候选条（全局元素，不进入普通应用注册表）。 */
export interface CandidateState {
  visible: boolean;
  pinyin: string;
  options: string[];
  emptyDelay: number;
}

/** 引擎在某一帧的完整可序列化状态（用于重放/确定性渲染）。 */
export interface EngineState {
  windows: WindowLayout[];
  /** 实例状态表：instanceId → 实例状态。 */
  apps: Record<string, AppInstanceState>;
  candidate: CandidateState;
  mouse: { x: number; y: number };
}

/** 语义校验错误（结构校验由 story-schema 负责，这里做上下文相关规则）。 */
export interface RuntimeIssue {
  path: string[];
  message: string;
}

/** 非窗口目标：候选条、鼠标等全局元素，由全局状态处理器处理，不交给 AppRegistry。 */
const GLOBAL_TARGETS = new Set(["candidate", "cursor"]);

/**
 * 语义校验：事件 id 唯一、帧号在场景范围内、目标窗口/全局元素合法、应用已注册。
 * 结构类型与字段范围由 Zod Schema 先行校验。
 */
export function validateStory(story: StoryFile, registry: AppRegistry): RuntimeIssue[] {
  const errs: RuntimeIssue[] = [];
  const knownWindows = new Set(story.scene.windows.map((w) => w.id));
  const seenIds = new Set<string>();

  story.scene.events.forEach((e, i) => {
    const base = ["scene", "events", String(i)];
    if (seenIds.has(e.id)) errs.push({ path: [...base, "id"], message: `事件 id 重复: ${e.id}` });
    seenIds.add(e.id);

    if (!Number.isInteger(e.frame) || e.frame < 0) {
      errs.push({ path: [...base, "frame"], message: `帧号非法: ${String(e.frame)}` });
    } else if (e.frame >= story.scene.durationFrames) {
      errs.push({
        path: [...base, "frame"],
        message: `帧 ${e.frame} 超出场景时长 ${story.scene.durationFrames}（有效帧 0～${story.scene.durationFrames - 1}）`,
      });
    }

    if (!knownWindows.has(e.target) && !GLOBAL_TARGETS.has(e.target)) {
      errs.push({ path: [...base, "target"], message: `事件目标未在 windows 声明: ${e.target}` });
    }
    const win = story.scene.windows.find((w) => w.id === e.target);
    if (win && !registry.has(win.app)) {
      errs.push({ path: [...base, "target"], message: `未注册应用: ${win.app}` });
    }
  });
  return errs;
}

/** 稳定排序：先按 frame 升序，再 priority 升序，再 id 字典序；相同键保持确定顺序。 */
export function sortEvents(events: StoryEvent[]): StoryEvent[] {
  return [...events].sort((a, b) => {
    if (a.frame !== b.frame) return a.frame - b.frame;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** 从初始布局 + 注册表构建空状态。 */
export function initialState(story: StoryFile, registry: AppRegistry): EngineState {
  const apps: Record<string, AppInstanceState> = {};
  for (const w of story.scene.windows) {
    const def = registry.get(w.app);
    if (def) {
      apps[w.id] = {
        appType: w.app,
        instanceId: w.id,
        state: def.createInitialState(w.id),
      };
    }
  }
  return {
    windows: story.scene.windows.map((w) => ({ ...w })),
    apps,
    candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
    mouse: { x: 0, y: 0 },
  };
}

/** 鼠标关键点缓动插值（帧驱动，不使用真实时间）。 */
function ease(p: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
}

/**
 * 纯函数：计算指定帧号应有的桌面状态。
 * 输入相同则输出相同；不修改传入 Story；不依赖 rAF/setTimeout/随机数/系统时间；可从任意帧 seek。
 * 应用逻辑通过显式传入的 registry 获得，不读取模块级全局注册表。
 */
export function getStateAtFrame(
  story: StoryFile,
  frame: number,
  registry: AppRegistry,
): EngineState {
  assertFrame(frame);
  let state = initialState(story, registry);

  const ordered = sortEvents(story.scene.events);
  for (const ev of ordered) {
    if (ev.frame > frame) continue;
    state = applyEvent(state, ev, registry);
  }

  // 鼠标轨迹：关键点之间按帧缓动插值
  const moves = ordered
    .filter((e) => e.type === "mouse.move")
    .map((e) => ({ frame: e.frame, ...(e.payload as { x: number; y: number }) }));
  if (moves.length) {
    let a = moves[0];
    let b = moves[moves.length - 1];
    for (let i = 0; i < moves.length - 1; i++) {
      if (frame >= moves[i].frame && frame <= moves[i + 1].frame) {
        a = moves[i];
        b = moves[i + 1];
        break;
      }
    }
    if (frame <= moves[0].frame) a = b = moves[0];
    if (frame >= moves[moves.length - 1].frame) a = b = moves[moves.length - 1];
    const span = Math.max(1, b.frame - a.frame);
    const p = (frame - a.frame) / span;
    state.mouse = {
      x: a.x + (b.x - a.x) * ease(p),
      y: a.y + (b.y - a.y) * ease(p),
    };
  }
  return state;
}

/** 把单条事件应用到状态。 */
function applyEvent(state: EngineState, ev: StoryEvent, registry: AppRegistry): EngineState {
  // 窗口开闭：改布局可见性，不经过应用注册表。
  if (ev.type === "window.open" || ev.type === "window.close") {
    const windows = state.windows.map((w) =>
      w.id === ev.target ? { ...w, visible: ev.type === "window.open" } : w,
    );
    return { ...state, windows };
  }

  // 候选条：全局元素，独立处理。
  if (ev.type === "candidate.show" || ev.type === "candidate.update") {
    return {
      ...state,
      candidate: {
        ...state.candidate,
        ...(ev.payload as Partial<CandidateState>),
        visible: true,
      },
    };
  }

  // 预留：异常事件由 Anomaly Engine 后续扩展。
  if (ev.type === "anomaly.flag") return state;

  // 全局鼠标目标：不进入应用实例。
  if (GLOBAL_TARGETS.has(ev.target)) return state;

  const win = state.windows.find((w) => w.id === ev.target);
  const instance = win ? state.apps[win.id] : undefined;
  if (!win || !instance) return state;

  const def = registry.get(win.app);
  if (!def) return state;

  // 事件 → Command 由应用定义内部适配；Runtime 不感知应用内部 State 结构。
  const command = def.toCommand({ type: ev.type, target: ev.target, payload: ev.payload });
  if (command === null) return state;

  const nextState = def.reduce(instance.state, command);
  return {
    ...state,
    apps: {
      ...state.apps,
      [win.id]: { ...instance, state: nextState },
    },
  };
}
