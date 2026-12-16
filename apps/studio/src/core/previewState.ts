import type {
  EngineState as LegacyEngineState,
  DesktopContext,
  GuestSystemState,
  RemoteSessionState,
  FocusSpace,
  PointerCapture,
  AppInstanceState,
  AggregateEngineState,
} from "@dss/story-runtime";
import { applyAggregateEvent } from "@dss/story-runtime";
import type { AppRegistry, AppCommand } from "@dss/app-runtime";
import type { StoryEvent } from "@dss/core";

/**
 * Studio 本地预览态（Live Preview）。
 * 与 Story Runtime 的 EngineState 严格隔离：仅用于本地临时交互，
 * 不回写剧情快照、不直接改 EngineState；不是未来正式 HostDesktopState。
 *
 * 结构对齐聚合 EngineState（冻结基线 §10.4）：Host 上下文 + 独立 guestSystems /
 * remoteSessions / focusSpace / pointerCapture。M3.0 不实现 Preview 双系统交互、
 * Guest 命令写入或 Guest 捕获；Guest 上下文为空 Fixture。
 */
export interface PreviewState {
  /** Host 桌面上下文（WM 状态 + 图标 + 应用表 + 鼠标 + 候选条），独立深拷贝副本。 */
  host: DesktopContext;
  /** 预览内 Guest 上下文；M3.0 为空 Fixture，不接本地交互写入。 */
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;
  pointerCapture: PointerCapture | null;
  /** 仅属于预览层的临时 UI 态。 */
  ui: {
    startMenuOpen: boolean;
    selectedDesktopIconId: string | null;
  };
}

/** 从旧单桌面快照构建 Host DesktopContext（深拷贝，不复用快照可变对象）。 */
function hostContextFromLegacySnapshot(legacy: LegacyEngineState): DesktopContext {
  return {
    desktop: structuredClone(legacy.desktop),
    apps: structuredClone(legacy.apps),
    mouse: structuredClone(legacy.mouse),
    candidate: structuredClone(legacy.candidate),
  };
}

/**
 * 从剧情快照初始化预览状态。
 * 必须建立独立状态：desktop / apps 及其内部嵌套数组、对象、消息记录一律深拷贝，
 * 不复用 EngineState 的可变对象；预览操作不得修改剧情快照。
 */
export function createPreviewState(snapshot: LegacyEngineState): PreviewState {
  return {
    host: hostContextFromLegacySnapshot(snapshot),
    guestSystems: {},
    remoteSessions: {},
    focusSpace: { kind: "host" },
    pointerCapture: null,
    ui: {
      startMenuOpen: false,
      selectedDesktopIconId: null,
    },
  };
}

/** 深拷贝预览状态（不可变更新时使用，避免与原预览对象共享可变引用）。 */
export function clonePreviewState(prev: PreviewState): PreviewState {
  return structuredClone(prev);
}

/**
 * 经注册表为新预览应用实例创建独立初始状态。
 * AppDefinition / Registry 定义可共享；AppInstanceState 不可共享可变状态。
 * 未注册应用类型返回 null。
 */
export function createPreviewAppInstance(
  registry: AppRegistry,
  appType: string,
  instanceId: string,
): AppInstanceState | null {
  const def = registry.get(appType);
  if (!def) return null;
  return {
    appType,
    instanceId,
    state: def.createInitialState(instanceId),
  };
}

/**
 * 本地预览命令归约通道（仅 Studio 预览层，不属于正式 Story Runtime）。
 * 复用既有 AppDefinition.reduce，不可变地更新 PreviewState.host.apps[instanceId]；
 * 不触碰 EngineState，不改 WM / AppRegistry / AppDefinition 接口。
 * 未知实例 / 未知 Definition / 命令归约无变化时返回原 preview（安全拒绝）。
 */
export function applyPreviewAppCommand(
  preview: PreviewState,
  registry: AppRegistry,
  instanceId: string,
  command: AppCommand,
): PreviewState {
  const inst = preview.host.apps[instanceId];
  if (!inst) return preview;
  const def = registry.get(inst.appType);
  if (!def) return preview;
  const nextState = def.reduce(inst.state, command);
  if (nextState === inst.state) return preview;
  return {
    ...preview,
    host: {
      ...preview.host,
      apps: { ...preview.host.apps, [instanceId]: { ...inst, state: nextState } },
    },
  };
}

/** 收集实例状态内已有消息 ID（结构化尽力读取，不依赖具体应用类型导入）。 */
function collectExistingMessageIds(state: unknown): Set<string> {
  const ids = new Set<string>();
  const root = state as { conversations?: Array<{ messages?: Array<{ id?: string }> }> };
  for (const conv of root?.conversations ?? []) {
    for (const m of conv?.messages ?? []) {
      if (typeof m?.id === "string" && m.id) ids.add(m.id);
    }
  }
  return ids;
}

/** 生成本地预览消息 ID：单调序号形式，不使用 Date.now / Math.random。 */
export function makePreviewMessageId(instanceId: string, sequence: number): string {
  return `preview-${instanceId}-${sequence}`;
}

/* ---------------- M3.1 生命周期协调适配（§3.6） ---------------- */

/**
 * PreviewState → 聚合 EngineState 映射（深拷贝隔离）。
 * Preview 与 Story 必须汇入同一套 Aggregate Coordinator 与相同事务规则；
 * 不为 Preview 另存一份 Guest / Session 生命周期状态。
 */
function previewToAggregate(preview: PreviewState): AggregateEngineState {
  return {
    host: structuredClone(preview.host),
    guestSystems: structuredClone(preview.guestSystems),
    remoteSessions: structuredClone(preview.remoteSessions),
    focusSpace: preview.focusSpace,
    pointerCapture: preview.pointerCapture,
  };
}

/** 聚合 EngineState → PreviewState 映射；保留预览层临时 ui 态。 */
function aggregateToPreview(
  preview: PreviewState,
  aggregate: AggregateEngineState,
): PreviewState {
  return {
    ...preview,
    host: aggregate.host,
    guestSystems: aggregate.guestSystems,
    remoteSessions: aggregate.remoteSessions,
    focusSpace: aggregate.focusSpace,
    pointerCapture: aggregate.pointerCapture,
    ui: preview.ui,
  };
}

/**
 * 预览生命周期事件归约通道：把 StoryEvent 适配为聚合协调入口可处理的输入，
 * 经与 Story Engine 相同的 Aggregate Coordinator 处理，再把结果安全映射回 PreviewState。
 * 被拒绝的事件不改变预览状态；本函数不复制生命周期业务规则。
 */
export function applyPreviewLifecycleEvent(
  preview: PreviewState,
  registry: AppRegistry,
  event: StoryEvent,
): PreviewState {
  const aggregate = previewToAggregate(preview);
  const result = applyAggregateEvent(aggregate, event, registry);
  return aggregateToPreview(preview, result.state);
}

/**
 * 为预览本地追加的消息补全唯一 ID。仅当命令为 append-message 且消息未带有效 ID（或与现有冲突）时，
 * 用单调序号生成；ID 生成在预览控制器层，不进入 Definition.reduce。
 */
export function ensurePreviewMessageId(
  preview: PreviewState,
  instanceId: string,
  command: AppCommand,
  nextSequence: () => number,
): AppCommand {
  if (command.type !== "aiclient:append-message") return command;
  const inst = preview.host.apps[instanceId];
  if (!inst) return command;
  const payload = command.payload as {
    message?: { id?: string; role: string; blocks: unknown[]; status?: string };
  };
  const message = payload?.message;
  if (!message) return command;
  const existing = collectExistingMessageIds(inst.state);
  if (typeof message.id === "string" && message.id && !existing.has(message.id)) return command;
  let seq = nextSequence();
  let id = makePreviewMessageId(instanceId, seq);
  while (existing.has(id)) {
    seq = nextSequence();
    id = makePreviewMessageId(instanceId, seq);
  }
  return { type: command.type, payload: { ...payload, message: { ...message, id } } };
}
