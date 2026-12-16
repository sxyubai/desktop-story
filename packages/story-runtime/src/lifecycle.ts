import type { StoryEvent, StoryEventType } from "@dss/core";
import type {
  AppRegistry,
  RemoteControlState,
  RemoteConnectionStatus,
} from "@dss/app-runtime";
import type {
  EngineState as AggregateEngineState,
  GuestInitConfig,
  GuestSystemState,
  RemoteSessionState,
} from "./aggregate";
import type { AppInstanceState } from "./reducer";
import { createInitialGuestSystem } from "./aggregate";

/**
 * M3.1 Remote Session 生命周期协调层（Gate B 冻结口径 / Gate C 定稿 §3.4）。
 *
 * 职责边界：
 * - 本模块只协调 Remote App / Guest / Session 的生命周期事务；不拥有 Host 既有事件迁移规则
 *   （归 M1 Legacy Reducer），不拥有 Remote App 四态转换规则（归 Remote App Definition）。
 * - 六命令统一经聚合协调入口进入；succeeded 为跨对象原子事务，任一失败返回原状态引用，不留下部分变更。
 * - 所有结果为确定性纯数据：错误码固定，不用异常堆栈 / 随机值 / 系统时间；不改输入原始 State。
 */

/* ---------------- 错误码（固定、可测试） ---------------- */

/** 生命周期协调错误（跨对象校验失败）。 */
export type LifecycleErrorCode =
  | "SESSION_NOT_FOUND"
  | "REMOTE_APP_NOT_FOUND"
  | "SESSION_REMOTE_MISMATCH"
  | "REMOTE_APP_ALREADY_BOUND"
  | "GUEST_ID_MISSING"
  | "GUEST_CONFIG_INVALID"
  | "GUEST_ID_MISMATCH"
  | "GUEST_NOT_FOUND"
  | "REMOTE_STATE_INVALID"
  | "GUEST_ID_CONFLICT"
  | "UNKNOWN_REMOTE_COMMAND"
  | "REMOTE_COMMAND_REJECTED"
  | "GUEST_ROUTE_UNSUPPORTED"
  | "INVALID_TARGET";

/**
 * 生命周期事务结果：
 * - accepted: true：事务被接受并完成提交（即使结果与原状态等值，也属成功命令）。
 * - accepted: false：事务被拒绝，返回原状态引用，不修改任何嵌套对象。
 */
export interface LifecycleResult {
  state: AggregateEngineState;
  accepted: boolean;
  errorCode: LifecycleErrorCode | null;
}

/** Remote 六命令类型集合。 */
export const REMOTE_LIFECYCLE_EVENTS: ReadonlySet<StoryEventType> = new Set([
  "remote.connect",
  "remote.succeeded",
  "remote.failed",
  "remote.disconnect",
  "remote.update-device",
  "remote.set-viewport",
]);

/**
 * Guest 确定性初始化默认配置（§3.4）。
 * OS 类型与分辨率为纯数据常量；1024×768 仅技术默认建议，最终取值待甲方拍板，不来自 Renderer /
 * Remote Definition / Session 状态，也不从 Remote App 状态或当前时间推断。
 */
export const DEFAULT_GUEST_INIT_CONFIG: Omit<GuestInitConfig, "guestSystemId"> = {
  osType: "windows-xp",
  resolution: { width: 1024, height: 768 },
};

/* ---------------- Session 只读投影（§3.5） ---------------- */

/** Session 连接状态只读投影：关联 Remote App 不存在时返回确定性无效结果，不伪装 disconnected。 */
export type SessionConnectionProjection =
  | { valid: true; status: RemoteConnectionStatus }
  | { valid: false; errorCode: "REMOTE_APP_NOT_FOUND" };

/**
 * 纯查询投影：Session 只存关联引用，连接状态只读 Remote App State 派生；不反向修改 Session 或 Remote App。
 */
export function getSessionConnectionState(
  session: RemoteSessionState,
  hostApps: Record<string, AppInstanceState>,
): SessionConnectionProjection {
  const remoteApp = hostApps[session.remoteAppInstanceId];
  if (!remoteApp) return { valid: false, errorCode: "REMOTE_APP_NOT_FOUND" };
  const state = remoteApp.state as RemoteControlState;
  return { valid: true, status: state.connectionStatus };
}

/* ---------------- 内部校验与不可变更新辅助 ---------------- */

function reject(state: AggregateEngineState, errorCode: LifecycleErrorCode): LifecycleResult {
  return { state, accepted: false, errorCode };
}

function commit(next: AggregateEngineState): LifecycleResult {
  return { state: next, accepted: true, errorCode: null };
}

/** 读取 Remote App 实例状态；实例缺失返回 undefined。 */
function findRemoteApp(
  state: AggregateEngineState,
  instanceId: string,
): AppInstanceState | undefined {
  return state.host.apps[instanceId];
}

/** 深拷贝聚合 Host Context，作为提交新状态的隔离基底。 */
function cloneHostContext(state: AggregateEngineState): AggregateEngineState["host"] {
  return structuredClone(state.host);
}

interface SucceededPayload {
  sessionId?: string;
  guestSystemId?: string;
  placeholderSceneId?: string | null;
}

/**
 * succeeded 跨对象原子事务校验（在原始 State 上计算，全部成功后才统一提交）。
 * 返回候选结果；任一校验失败返回对应错误码，不产生部分提交。
 */
function applySucceeded(
  state: AggregateEngineState,
  event: StoryEvent,
  registry: AppRegistry,
): LifecycleResult {
  const payload = (event.payload ?? {}) as SucceededPayload;

  // 节点 1：Session 显式关联 ID 必须存在。
  const sessionId = payload.sessionId;
  if (typeof sessionId !== "string" || sessionId.trim() === "") {
    return reject(state, "SESSION_NOT_FOUND");
  }
  const session = state.remoteSessions[sessionId];
  if (!session) return reject(state, "SESSION_NOT_FOUND");

  // 节点 2：Session 引用的 Remote App 必须存在于 Host Context。
  const remoteApp = findRemoteApp(state, session.remoteAppInstanceId);
  if (!remoteApp) return reject(state, "REMOTE_APP_NOT_FOUND");

  // 节点 3：event.target、Session.remoteAppInstanceId、Remote App 一致。
  if (event.target !== session.remoteAppInstanceId) {
    return reject(state, "SESSION_REMOTE_MISMATCH");
  }

  // 节点 4：同一 Remote App 不得被其他 Session 占用。
  for (const [otherId, other] of Object.entries(state.remoteSessions)) {
    if (otherId !== sessionId && other.remoteAppInstanceId === session.remoteAppInstanceId) {
      return reject(state, "REMOTE_APP_ALREADY_BOUND");
    }
  }

  // 节点 5：Guest ID 显式提供。
  const guestSystemId = payload.guestSystemId;
  if (typeof guestSystemId !== "string" || guestSystemId.trim() === "") {
    return reject(state, "GUEST_ID_MISSING");
  }

  // 节点 6：重连 vs 首次绑定。
  let guestCandidate: GuestSystemState;
  if (session.guestSystemId !== null) {
    // 重连：Guest ID 必须与原绑定一致；Guest 必须存在。
    if (session.guestSystemId !== guestSystemId) {
      return reject(state, "GUEST_ID_MISMATCH");
    }
    const existingGuest = state.guestSystems[session.guestSystemId];
    if (!existingGuest) return reject(state, "GUEST_NOT_FOUND");
    guestCandidate = existingGuest;
  } else {
    // 首次：Guest ID 不得与已有其他 Guest 冲突。
    if (state.guestSystems[guestSystemId]) {
      return reject(state, "GUEST_ID_CONFLICT");
    }
    const created = createInitialGuestSystem({
      guestSystemId,
      ...DEFAULT_GUEST_INIT_CONFIG,
    });
    if (!created.ok) return reject(state, "GUEST_CONFIG_INVALID");
    guestCandidate = created.value;
  }

  // 节点 7：Remote App 当前状态前置校验。
  const def = registry.get(remoteApp.appType);
  if (!def) return reject(state, "REMOTE_APP_NOT_FOUND");
  const current = remoteApp.state as RemoteControlState;
  if (current.connectionStatus === "connected") {
    // 已 connected 重复 succeeded：整个状态不变，视为成功命令（不覆盖状态）。
    return commit(state);
  }
  if (current.connectionStatus !== "connecting") {
    return reject(state, "REMOTE_STATE_INVALID");
  }

  const command = def.toCommand(event);
  if (!command) return reject(state, "UNKNOWN_REMOTE_COMMAND");

  // 节点 8：计算 Remote App 候选状态（Definition 纯逻辑，先不提交）。
  const nextRemote = def.reduce(current as never, command) as RemoteControlState;
  if (nextRemote === current) {
    // Definition 在当前状态下拒绝：不提交候选状态。
    return reject(state, "REMOTE_COMMAND_REJECTED");
  }

  // 节点 9：统一提交新聚合状态。
  const host = cloneHostContext(state);
  host.apps[session.remoteAppInstanceId] = { ...remoteApp, state: nextRemote };

  const guestSystems = { ...state.guestSystems };
  if (session.guestSystemId === null) {
    guestSystems[guestSystemId] = guestCandidate;
  }

  const remoteSessions = {
    ...state.remoteSessions,
    [sessionId]: { remoteAppInstanceId: session.remoteAppInstanceId, guestSystemId },
  };

  return commit({
    host,
    guestSystems,
    remoteSessions,
    focusSpace: state.focusSpace,
    pointerCapture: state.pointerCapture,
  });
}

/**
 * 普通 Remote 命令（connect / failed / disconnect / update-device / set-viewport）协调。
 * 沿用原 Remote Definition 状态迁移规则；不创建 Guest，不改 Session 绑定。
 */
function applySimpleRemoteCommand(
  state: AggregateEngineState,
  event: StoryEvent,
  registry: AppRegistry,
): LifecycleResult {
  const remoteApp = findRemoteApp(state, event.target);
  if (!remoteApp) return reject(state, "REMOTE_APP_NOT_FOUND");

  const def = registry.get(remoteApp.appType);
  if (!def) return reject(state, "REMOTE_APP_NOT_FOUND");

  const command = def.toCommand(event);
  if (!command) return reject(state, "UNKNOWN_REMOTE_COMMAND");

  const current = remoteApp.state as RemoteControlState;
  const nextRemote = def.reduce(current as never, command) as RemoteControlState;
  if (nextRemote === current) {
    // Definition 拒绝：不提交候选状态，保留原状态与嵌套引用。
    return reject(state, "REMOTE_COMMAND_REJECTED");
  }

  const host = cloneHostContext(state);
  host.apps[event.target] = { ...remoteApp, state: nextRemote };

  return commit({
    host,
    guestSystems: state.guestSystems,
    remoteSessions: state.remoteSessions,
    focusSpace: state.focusSpace,
    pointerCapture: state.pointerCapture,
  });
}

/**
 * 进入生命周期协调路径的六命令统一入口。
 * 非 Remote 事件不由本函数处理（由聚合协调入口分流）。
 */
export function applyRemoteLifecycleEvent(
  state: AggregateEngineState,
  event: StoryEvent,
  registry: AppRegistry,
): LifecycleResult {
  if (!REMOTE_LIFECYCLE_EVENTS.has(event.type)) {
    return reject(state, "UNKNOWN_REMOTE_COMMAND");
  }
  switch (event.type) {
    case "remote.succeeded":
      return applySucceeded(state, event, registry);
    case "remote.connect":
    case "remote.failed":
    case "remote.disconnect":
    case "remote.update-device":
    case "remote.set-viewport":
      return applySimpleRemoteCommand(state, event, registry);
    default:
      return reject(state, "UNKNOWN_REMOTE_COMMAND");
  }
}
