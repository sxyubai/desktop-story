import type { StoryFile } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import type { DesktopState } from "@dss/desktop-runtime";
import { createEmptyState as wmCreateEmptyState } from "@dss/window-manager";
import type { AppInstanceState, CandidateState, EngineState as LegacyEngineState } from "./reducer";
import { initialState as legacyInitialState } from "./reducer";

/**
 * M3.0 多上下文聚合运行时地基（冻结基线 M3-GateB-Proposal.md §4）。
 *
 * 职责边界：
 * - 本模块只定义可序列化聚合类型、确定性初始化与 Fixture 原子构建；不实现事件归约上下文分发、
 *   输入路由、Pointer Capture 行为、生命周期状态机（分别留 M3.1–M3.5）。
 * - 旧单桌面 reducer 状态经 `hostContextFromLegacy` 适配为 `host` DesktopContext；
 *   旧结构兼容集中在入口适配层，不在各 Renderer/Reducer 扩散双结构分支。
 * - 所有初始化均为纯函数：不用随机数 / 系统时间 / 异步网络；Reducer 不生成 ID。
 */

/* ---------------- 焦点空间与指针捕获（§4.1） ---------------- */

/** 全局键盘输入所属空间。 */
export type FocusSpace = { kind: "host" } | { kind: "guest"; guestSystemId: string };

/** 可被捕获的交互目标：具体窗口 / 桌面空白 / 桌面图标 / 任务栏。 */
export type CaptureTarget =
  | { kind: "window"; id: string }
  | { kind: "desktop"; id: null }
  | { kind: "desktop-icon"; id: string }
  | { kind: "taskbar"; id: string | null };

/**
 * 捕获锁定的是输入上下文 + 交互目标。
 * M3.0 只定义可序列化数据结构，不实现捕获建立 / 释放 / 取消行为（留 M3.3）。
 */
export interface PointerCapture {
  context: FocusSpace;
  target: CaptureTarget;
}

/* ---------------- 桌面上下文（§4.2） ---------------- */

export interface MouseState {
  x: number;
  y: number;
}

/** Host 与 Guest 同形状的桌面上下文。 */
export interface DesktopContext {
  /** 现有 DesktopState（WM 状态 + 图标），形状不改。 */
  desktop: DesktopState;
  /** 实例状态表：instanceId → 实例状态；窗口关闭不删除此表。 */
  apps: Record<string, AppInstanceState>;
  /** 各自桌面的光标坐标。 */
  mouse: MouseState;
  /** 候选条随上下文隔离；Guest 首期保留空状态。 */
  candidate: CandidateState;
}

/* ---------------- Guest System（§4.3） ---------------- */

/** Guest System 状态；`guestSystems` 的 Record key 即为 Guest 唯一 ID，对象内不保留 `id` 字段。 */
export interface GuestSystemState {
  osType: "windows-xp";
  /** Guest 自身逻辑分辨率，不随连接窗口尺寸改变。 */
  resolution: { width: number; height: number };
  context: DesktopContext;
}

/* ---------------- Remote Session（§4.4） ---------------- */

/**
 * Session 只记录连接关系与路由引用，不持有 Guest 业务状态。
 * `remoteSessions` 的 Record key 即为 Session 唯一 ID，对象内不保留 `id` 字段。
 * 不存 connectionStatus / scaleMode / placeholderSceneId（由关联 Remote App State 投影派生）。
 */
export interface RemoteSessionState {
  /** 关联 Host 上的 Remote App 实例 ID。 */
  remoteAppInstanceId: string;
  /** 引用 Guest；`null` 表示合法的尚未关联 Guest 的 Session。 */
  guestSystemId: string | null;
}

/* ---------------- 聚合 EngineState（§4.5） ---------------- */

export interface EngineState {
  host: DesktopContext;
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;
  pointerCapture: PointerCapture | null;
}

/** Guest 确定性初始化配置（§6.2）。 */
export interface GuestInitConfig {
  guestSystemId: string;
  osType: "windows-xp";
  resolution: { width: number; height: number };
}

/**
 * 初始化原子结果：校验先全部完成再产生最终状态；任一校验失败不产生部分绑定。
 * 错误信息确定性，不依赖异常堆栈 / 时间 / 随机值。
 */
export type InitResult<T> = { ok: true; value: T } | { ok: false; error: string };

/* ---------------- 基础空状态构造 ---------------- */

/** 空候选条初始状态。 */
export function emptyCandidate(): CandidateState {
  return { visible: false, pinyin: "", options: [], emptyDelay: 0 };
}

/** 空鼠标坐标初始状态。 */
export function emptyMouse(): MouseState {
  return { x: 0, y: 0 };
}

/** 空 DesktopContext：空 WM、空图标、空应用表、空鼠标与候选条。 */
export function createEmptyDesktopContext(): DesktopContext {
  return {
    desktop: { windows: wmCreateEmptyState(), desktop: { icons: [] } },
    apps: {},
    mouse: emptyMouse(),
    candidate: emptyCandidate(),
  };
}

/** 分辨率合法性：正整数且在安全整数范围内。 */
function isValidResolution(resolution: { width: number; height: number }): boolean {
  return (
    Number.isSafeInteger(resolution.width) &&
    Number.isSafeInteger(resolution.height) &&
    resolution.width > 0 &&
    resolution.height > 0
  );
}

/* ---------------- Guest 初始化（§6.7） ---------------- */

/**
 * 从确定性配置创建 Guest System 状态。初始桌面图标 / 初始窗口 / App State 必须确定性生成；
 * 非法配置返回原子失败，不产生部分 Guest 状态。
 */
export function createInitialGuestSystem(config: GuestInitConfig): InitResult<GuestSystemState> {
  if (typeof config.guestSystemId !== "string" || config.guestSystemId.trim() === "") {
    return { ok: false, error: "Guest 初始化配置缺少有效的 guestSystemId" };
  }
  if (config.osType !== "windows-xp") {
    return { ok: false, error: `Guest 初始化配置 osType 非法: ${String(config.osType)}` };
  }
  if (!isValidResolution(config.resolution)) {
    return { ok: false, error: "Guest 初始化分辨率必须为正整数且在安全整数范围内" };
  }
  return {
    ok: true,
    value: {
      osType: config.osType,
      resolution: { width: config.resolution.width, height: config.resolution.height },
      context: createEmptyDesktopContext(),
    },
  };
}

/* ---------------- 旧单桌面 → Host 上下文适配层（§4.6） ---------------- */

/**
 * 将旧单桌面 reducer 状态整体适配为 Host DesktopContext。
 * 深拷贝嵌套可变对象：聚合 Host Context 不与旧状态共享 WM 状态、App 实例表、鼠标与候选条等嵌套引用。
 */
export function hostContextFromLegacy(legacy: LegacyEngineState): DesktopContext {
  return {
    desktop: structuredClone(legacy.desktop),
    apps: structuredClone(legacy.apps),
    mouse: structuredClone(legacy.mouse),
    candidate: structuredClone(legacy.candidate),
  };
}

/**
 * 从 Story 静态布局 + Registry 构建 Host 上下文（复用现有 initDesktopState 与 AppInstanceState 初始化逻辑）。
 */
export function buildHostContextFromStory(story: StoryFile, registry: AppRegistry): DesktopContext {
  const legacy = legacyInitialState(story, registry);
  return hostContextFromLegacy(legacy);
}

/* ---------------- Fixture 聚合初始化（§6.3） ---------------- */

/** Fixture 中一条 Session 关联的确定性输入。 */
export interface FixtureSession {
  /** Session Record key（Session 唯一 ID），由 Fixture 提供。 */
  sessionId: string;
  /** 关联 Host 上已存在的 Remote App 实例 ID。 */
  remoteAppInstanceId: string;
  /** 关联 Guest；`null` 表示尚未关联 Guest 的合法 Session。 */
  guestSystemId: string | null;
}

/** Fixture 聚合初始化输入。 */
export interface AggregateFixture {
  host: DesktopContext;
  /** 确定性预置的 Guest 初始化配置。 */
  guests?: GuestInitConfig[];
  /** 确定性预置的 Session 关联。 */
  sessions?: FixtureSession[];
}

/**
 * 由 Fixture 确定性构建聚合 EngineState（无连接成功事件、不调用随机数 / 当前时间）。
 *
 * 原子契约（§6.5 / 补充约束 D）：先完成全部引用、ID、分辨率校验，再统一提交；
 * 任一校验失败返回原子失败，不产生部分 Guest、部分 Session 或不完整绑定；不改输入原始 State。
 *
 * 校验规则：
 * - Guest ID、Session ID 唯一且非空；
 * - Session.guestSystemId 非 null 时必须引用预置存在的 Guest；
 * - 同一 remoteAppInstanceId 不得被两个 Session 绑定；
 * - Session 引用的 Remote App 实例必须存在于 Host Context 的 App 实例表。
 */
export function buildAggregateState(fixture: AggregateFixture): InitResult<EngineState> {
  const guests: GuestInitConfig[] = fixture.guests ?? [];
  const sessions: FixtureSession[] = fixture.sessions ?? [];

  // 1. Guest ID 唯一。
  const guestIds = new Set<string>();
  for (const g of guests) {
    if (typeof g.guestSystemId !== "string" || g.guestSystemId.trim() === "") {
      return { ok: false, error: "Fixture Guest 缺少有效的 guestSystemId" };
    }
    if (guestIds.has(g.guestSystemId)) {
      return { ok: false, error: `Fixture Guest ID 重复: ${g.guestSystemId}` };
    }
    if (!isValidResolution(g.resolution)) {
      return { ok: false, error: `Guest ${g.guestSystemId} 分辨率非法` };
    }
    guestIds.add(g.guestSystemId);
  }

  // 2. Session ID 唯一。
  const sessionIds = new Set<string>();
  const boundRemoteApps = new Set<string>();
  for (const s of sessions) {
    if (typeof s.sessionId !== "string" || s.sessionId.trim() === "") {
      return { ok: false, error: "Fixture Session 缺少有效的 sessionId" };
    }
    if (sessionIds.has(s.sessionId)) {
      return { ok: false, error: `Fixture Session ID 重复: ${s.sessionId}` };
    }
    sessionIds.add(s.sessionId);

    if (typeof s.remoteAppInstanceId !== "string" || s.remoteAppInstanceId.trim() === "") {
      return { ok: false, error: `Session ${s.sessionId} 缺少有效的 remoteAppInstanceId` };
    }
    // 同一 Remote App 首期只能关联一个 Session。
    if (boundRemoteApps.has(s.remoteAppInstanceId)) {
      return {
        ok: false,
        error: `Remote App 实例 ${s.remoteAppInstanceId} 已被另一个 Session 绑定`,
      };
    }
    boundRemoteApps.add(s.remoteAppInstanceId);

    // Remote App 必须存在于 Host Context。
    if (!fixture.host.apps[s.remoteAppInstanceId]) {
      return {
        ok: false,
        error: `Session ${s.sessionId} 引用的 Remote App 实例不存在于 Host: ${s.remoteAppInstanceId}`,
      };
    }

    // 非 null Guest 必须存在。
    if (s.guestSystemId !== null && !guestIds.has(s.guestSystemId)) {
      return {
        ok: false,
        error: `Session ${s.sessionId} 引用的 Guest 不存在: ${s.guestSystemId}`,
      };
    }
  }

  // 全部校验通过后，统一提交新聚合状态。
  const guestSystems: Record<string, GuestSystemState> = {};
  for (const g of guests) {
    const created = createInitialGuestSystem(g);
    if (!created.ok) return { ok: false, error: created.error };
    guestSystems[g.guestSystemId] = created.value;
  }

  const remoteSessions: Record<string, RemoteSessionState> = {};
  for (const s of sessions) {
    remoteSessions[s.sessionId] = {
      remoteAppInstanceId: s.remoteAppInstanceId,
      guestSystemId: s.guestSystemId,
    };
  }

  return {
    ok: true,
    value: {
      host: structuredClone(fixture.host),
      guestSystems,
      remoteSessions,
      focusSpace: { kind: "host" },
      pointerCapture: null,
    },
  };
}
