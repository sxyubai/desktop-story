import type { EngineState, AppInstanceState } from "@dss/story-runtime";
import type { DesktopState } from "@dss/desktop-runtime";
import type { AppRegistry } from "@dss/app-runtime";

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
