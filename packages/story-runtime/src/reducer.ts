import type { StoryFile, StoryEvent } from "@dss/core";
import { assertFrame } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import { initDesktopState } from "@dss/desktop-runtime";
import type { DesktopState } from "@dss/desktop-runtime";
import {
  open as wmOpen,
  close as wmClose,
  focus as wmFocus,
  minimize as wmMinimize,
  maximize as wmMaximize,
  restore as wmRestore,
} from "@dss/window-manager";
import type { WindowInstance } from "@dss/window-manager";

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
  /** 桌面运行期状态：窗口管理器实例 / 层级栈 / 焦点 / 图标。 */
  desktop: DesktopState;
  /** 实例状态表：instanceId → 实例状态。窗口关闭不删除此表。 */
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
export const GLOBAL_TARGETS = new Set(["candidate", "cursor"]);

/** window.open 新建分支载荷（重开分支为 `{}`）。 */
interface OpenDetailPayload {
  appType: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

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

/** 从初始静态布局 + 注册表构建空状态：桌面窗口状态由 Desktop Runtime 迁移，AppState 按实例初始化。 */
export function initialState(story: StoryFile, registry: AppRegistry): EngineState {
  const desktop = initDesktopState({
    windows: story.scene.windows,
    icons: story.desktop.icons,
  });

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
    desktop,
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

/** 把窗口管理器状态替换回桌面状态（不可变更新）。 */
function withWindows(
  state: EngineState,
  next: DesktopState["windows"],
): EngineState {
  return { ...state, desktop: { ...state.desktop, windows: next } };
}

/**
 * window.open 协调：窗口层走 WM；应用层在实例缺失时经 Registry 创建，已存在则保留，
 * 绝不重新调用 createInitialState 覆盖旧状态。
 */
function applyOpen(state: EngineState, ev: StoryEvent, registry: AppRegistry): EngineState {
  const target = ev.target;
  const existing = state.desktop.windows.windows[target];
  const payload = (ev.payload ?? {}) as Partial<OpenDetailPayload>;

  // 确定应用类型：已存在实例沿用其 appType；新建取 payload.appType。
  const appType = existing?.appType ?? payload.appType;
  if (!appType) return state;

  const def = registry.get(appType);
  if (!def) return state;

  // 几何：已存在实例沿用现有几何；新建从 payload 取详情。
  let title: string;
  let x: number;
  let y: number;
  let width: number;
  let height: number;
  if (existing) {
    title = existing.title;
    x = existing.x;
    y = existing.y;
    width = existing.width;
    height = existing.height;
  } else {
    const px = payload.x;
    const py = payload.y;
    const pw = payload.width;
    const ph = payload.height;
    if (
      !payload.title ||
      px === undefined ||
      py === undefined ||
      pw === undefined ||
      ph === undefined ||
      !Number.isFinite(px) ||
      !Number.isFinite(py) ||
      !Number.isFinite(pw) ||
      !Number.isFinite(ph) ||
      pw <= 0 ||
      ph <= 0
    ) {
      return state;
    }
    title = payload.title;
    x = px;
    y = py;
    width = pw;
    height = ph;
  }

  // 应用状态协调：缺失才创建；已存在一律保留。
  let apps = state.apps;
  if (!state.apps[target]) {
    apps = {
      ...state.apps,
      [target]: { appType, instanceId: target, state: def.createInitialState(target) },
    };
  }

  const nextWm = wmOpen(state.desktop.windows, {
    id: target,
    appType,
    instanceId: target,
    title,
    x,
    y,
    width,
    height,
  });
  return { ...state, apps, desktop: { ...state.desktop, windows: nextWm } };
}

/** 把单条事件应用到状态。 */
function applyEvent(state: EngineState, ev: StoryEvent, registry: AppRegistry): EngineState {
  // ---- 窗口事件：分发到 Window Manager；窗口操作不回写 AppState ----
  switch (ev.type) {
    case "window.open":
      return applyOpen(state, ev, registry);
    case "window.close":
      return withWindows(state, wmClose(state.desktop.windows, ev.target));
    case "window.focus":
      return withWindows(state, wmFocus(state.desktop.windows, ev.target));
    case "window.minimize":
      return withWindows(state, wmMinimize(state.desktop.windows, ev.target));
    case "window.maximize":
      return withWindows(state, wmMaximize(state.desktop.windows, ev.target));
    case "window.restore":
      return withWindows(state, wmRestore(state.desktop.windows, ev.target));
    default:
      break;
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

  const inst: WindowInstance | undefined = state.desktop.windows.windows[ev.target];
  const instance = state.apps[ev.target];
  if (!inst || !instance) return state;

  const def = registry.get(inst.appType);
  if (!def) return state;

  // 事件 → Command 由应用定义内部适配；Runtime 不感知应用内部 State 结构。
  const command = def.toCommand({ type: ev.type, target: ev.target, payload: ev.payload });
  if (command === null) return state;

  const nextState = def.reduce(instance.state, command);
  return {
    ...state,
    apps: {
      ...state.apps,
      [ev.target]: { ...instance, state: nextState },
    },
  };
}

/**
 * 供聚合 Host 适配层委托的旧单桌面事件归约入口（M3.1 新增导出，内部即 applyEvent）。
 * 不改变旧 `initialState / getStateAtFrame / validateStory / sortEvents` 公开行为与返回契约；
 * 旧 Reducer 仍是 Host 既有 WM/App/鼠标/候选条状态迁移的唯一权威。
 */
export function applyLegacyEvent(
  state: EngineState,
  ev: StoryEvent,
  registry: AppRegistry,
): EngineState {
  return applyEvent(state, ev, registry);
}
