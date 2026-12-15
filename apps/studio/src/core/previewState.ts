import type { EngineState, AppInstanceState } from "@dss/story-runtime";
import type { DesktopState } from "@dss/desktop-runtime";
import type { AppRegistry, AppCommand } from "@dss/app-runtime";

/**
 * Studio 本地预览态（Live Preview）。
 * 与 Story Runtime 的 EngineState 严格隔离：仅用于本地临时交互，
 * 不回写剧情快照、不直接改 EngineState；不是未来正式 HostDesktopState。
 */
export interface PreviewState {
  /** 桌面运行期状态（WM 状态 + 图标），独立深拷贝副本。 */
  desktop: DesktopState;
  /** 实例状态表：instanceId → 实例状态，独立深拷贝副本。 */
  apps: Record<string, AppInstanceState>;
  /** 仅属于预览层的临时 UI 态。 */
  ui: {
    startMenuOpen: boolean;
    selectedDesktopIconId: string | null;
  };
}

/**
 * 从剧情快照初始化预览状态。
 * 必须建立独立状态：desktop / apps 及其内部嵌套数组、对象、消息记录一律深拷贝，
 * 不复用 EngineState 的可变对象；预览操作不得修改剧情快照。
 */
export function createPreviewState(snapshot: EngineState): PreviewState {
  return {
    desktop: structuredClone(snapshot.desktop),
    apps: structuredClone(snapshot.apps),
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
 * 复用既有 AppDefinition.reduce，不可变地更新 PreviewState.apps[instanceId]；
 * 不触碰 EngineState，不改 WM / AppRegistry / AppDefinition 接口。
 * 未知实例 / 未知 Definition / 命令归约无变化时返回原 preview（安全拒绝）。
 */
export function applyPreviewAppCommand(
  preview: PreviewState,
  registry: AppRegistry,
  instanceId: string,
  command: AppCommand,
): PreviewState {
  const inst = preview.apps[instanceId];
  if (!inst) return preview;
  const def = registry.get(inst.appType);
  if (!def) return preview;
  const nextState = def.reduce(inst.state, command);
  if (nextState === inst.state) return preview;
  return {
    ...preview,
    apps: { ...preview.apps, [instanceId]: { ...inst, state: nextState } },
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
  const inst = preview.apps[instanceId];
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
