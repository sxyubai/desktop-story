import type { StoryEvent } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import type { EngineState as LegacyEngineState } from "./reducer";
import { applyLegacyEvent, sortEvents } from "./reducer";
import type {
  EngineState as AggregateEngineState,
  DesktopContext,
} from "./aggregate";
import type { TargetContext } from "./resolveTarget";
import { parseTarget } from "./resolveTarget";
import {
  applyRemoteLifecycleEvent,
  REMOTE_LIFECYCLE_EVENTS,
  type LifecycleResult,
} from "./lifecycle";

/**
 * M3.1 聚合协调入口（Aggregate Coordinator）+ Host 状态适配层 + Story 连续归约适配器。
 *
 * 职责分层（定稿 §3.1）：
 * - M1 Legacy Reducer：计算 Host 既有事件的状态迁移。
 * - Remote App Definition：计算 Remote App 六命令原有状态转换。
 * - Lifecycle Coordinator：校验并协调 Remote App / Guest / Session 生命周期事务。
 * - Aggregate Coordinator：事件分流、候选计算、统一提交。
 * - Story Adapter：按帧序连续调用 Aggregate Coordinator。
 *
 * 定位 A 约束：本入口不拥有 Host 业务迁移规则，不形成第二套并行 Reducer；旧单桌面 Reducer
 * 仍是 Host 既有状态迁移的唯一权威。
 */

/* ---------------- Host 状态适配层（§3.2） ---------------- */

/** 从聚合状态提取 Host Context 为旧 Legacy EngineState（深拷贝，不混 Guest 进旧结构）。 */
export function aggregateToLegacyHostState(
  state: AggregateEngineState,
): LegacyEngineState {
  return {
    desktop: structuredClone(state.host.desktop),
    apps: structuredClone(state.host.apps),
    mouse: structuredClone(state.host.mouse),
    candidate: structuredClone(state.host.candidate),
  };
}

/**
 * 把旧 Reducer 计算出的 Host 结果合回原聚合状态；保留 guestSystems / remoteSessions /
 * focusSpace / pointerCapture。引用隔离：合入的 Host 嵌套对象为独立深拷贝。
 */
export function mergeLegacyHostState(
  aggregate: AggregateEngineState,
  legacyHost: LegacyEngineState,
): AggregateEngineState {
  const host: DesktopContext = {
    desktop: structuredClone(legacyHost.desktop),
    apps: structuredClone(legacyHost.apps),
    mouse: structuredClone(legacyHost.mouse),
    candidate: structuredClone(legacyHost.candidate),
  };
  return {
    host,
    guestSystems: aggregate.guestSystems,
    remoteSessions: aggregate.remoteSessions,
    focusSpace: aggregate.focusSpace,
    pointerCapture: aggregate.pointerCapture,
  };
}

/* ---------------- 分流上下文 ---------------- */

/** 汇总 Guest 内已存在实例 ID 集合（两层存在性校验用）。 */
function guestAppIdsBySystem(
  state: AggregateEngineState,
): TargetContext["guestAppIdsBySystem"] {
  const out: Record<string, Set<string>> = {};
  for (const [guestSystemId, guest] of Object.entries(state.guestSystems)) {
    out[guestSystemId] = new Set(Object.keys(guest.context.apps));
  }
  return out;
}

function buildTargetContext(state: AggregateEngineState): TargetContext {
  return {
    guestIds: new Set(Object.keys(state.guestSystems)),
    hostAppIds: new Set(Object.keys(state.host.apps)),
    guestAppIdsBySystem: guestAppIdsBySystem(state),
  };
}

/* ---------------- 协调入口 ---------------- */

/** Host 普通事件：委托旧 Reducer 计算 Host 状态，再合回聚合。 */
function applyHostEvent(
  state: AggregateEngineState,
  event: StoryEvent,
  registry: AppRegistry,
): LifecycleResult {
  const legacyHost = aggregateToLegacyHostState(state);
  const nextLegacy = applyLegacyEvent(legacyHost, event, registry);
  const next = mergeLegacyHostState(state, nextLegacy);
  return { state: next, accepted: true, errorCode: null };
}

/**
 * 事件分流（定稿 §3.1 / 补充 A）：
 * - Remote 六命令 → Lifecycle Coordinator。
 * - Host 目标事件 → 委托 M1 Legacy Reducer。
 * - Guest 目标事件 / 未授权多系统事件 → 确定性拒绝，不 fallback Host Reducer。
 * - 非法 target → 确定性拒绝，不被隐式解释为 Host 全局事件。
 */
export function applyAggregateEvent(
  state: AggregateEngineState,
  event: StoryEvent,
  registry: AppRegistry,
): LifecycleResult {
  if (REMOTE_LIFECYCLE_EVENTS.has(event.type)) {
    return applyRemoteLifecycleEvent(state, event, registry);
  }

  const resolution = parseTarget(event.target, buildTargetContext(state));
  switch (resolution.kind) {
    case "host-instance":
    case "host-desktop":
    case "host-global":
      return applyHostEvent(state, event, registry);
    case "guest-instance":
    case "guest-desktop":
      return { state, accepted: false, errorCode: "GUEST_ROUTE_UNSUPPORTED" };
    case "invalid":
      return { state, accepted: false, errorCode: "INVALID_TARGET" };
  }
}

/* ---------------- Story 连续归约适配器（§3.3） ---------------- */

/**
 * 按 M1 冻结帧序（frame → priority → id）连续归约事件；聚合状态作为后续事件输入，
 * 不每事件重建 Fixture。被拒绝的事件不改变状态，后续合法事件继续归约。
 */
export function reduceAggregateEvents(
  initial: AggregateEngineState,
  events: StoryEvent[],
  registry: AppRegistry,
): AggregateEngineState {
  let state = initial;
  for (const event of sortEvents(events)) {
    const result = applyAggregateEvent(state, event, registry);
    state = result.state;
  }
  return state;
}
