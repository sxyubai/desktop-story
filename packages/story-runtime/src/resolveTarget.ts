import { GLOBAL_TARGETS } from "./reducer";

/**
 * M3 临时 target 命名空间解析骨架（冻结基线 §7.1 / §7.1.1）。
 *
 * 纯函数：只做寻址分类与上下文存在性校验，不执行命中测试、坐标变换或输入分发；
 * 无法识别 / 格式错误 / 无效 Guest ID 一律拒绝，不静默回退 Host。
 *
 * 解析优先级：
 * 1. 先识别 M3 显式命名空间：`host:<id>`、`guest:<guestSystemId>:<id>`、`host:desktop`、`guest:<guestSystemId>:desktop`。
 * 2. 旧版无前缀 target 沿用 M1 语义：旧版全局特殊 target（`candidate` / `cursor`）保持全局语义；
 *    其余旧版 App Instance ID 解析为 Host 实例。
 * 3. Guest target 只允许显式 `guest:<guestSystemId>:<id>` 寻址；不用 focusSpace 推断缺失 Guest 上下文。
 * 4. `desktop` 为桌面级保留字，实例 ID 不得占用；命名空间 ID 首期禁止含 `:`。
 */

/** 解析上下文：当前已存在的 Guest ID、Host App 实例 ID，以及各 Guest 内已存在的实例 ID 集合。 */
export interface TargetContext {
  guestIds: ReadonlySet<string>;
  hostAppIds: ReadonlySet<string>;
  /** guestSystemId → 该 Guest 上下文内已存在的 App 实例 ID 集合；两层存在性校验。 */
  guestAppIdsBySystem: Record<string, ReadonlySet<string>>;
}

/** 解析结果判别联合。 */
export type TargetResolution =
  | { kind: "host-instance"; instanceId: string }
  | { kind: "guest-instance"; guestSystemId: string; instanceId: string }
  | { kind: "host-desktop" }
  | { kind: "guest-desktop"; guestSystemId: string }
  | { kind: "host-global"; target: string }
  | { kind: "invalid"; reason: string };

/** 桌面级目标保留字。 */
export const DESKTOP_TARGET = "desktop";

/** 保留命名空间前缀。 */
const HOST_PREFIX = "host";
const GUEST_PREFIX = "guest";

/** ID 合法性：非空、不含冒号、不占用桌面保留字。 */
function isValidInstanceId(id: string): boolean {
  return id.length > 0 && id !== DESKTOP_TARGET && !id.includes(":");
}

/** 解析显式 `host:` 命名空间。 */
function parseHost(parts: string[], ctx: TargetContext): TargetResolution {
  if (parts.length !== 2) {
    return { kind: "invalid", reason: "host: 命名空间格式错误" };
  }
  const id = parts[1];
  if (id === DESKTOP_TARGET) return { kind: "host-desktop" };
  if (!isValidInstanceId(id)) {
    return { kind: "invalid", reason: `host: 实例 ID 非法: ${id}` };
  }
  if (!ctx.hostAppIds.has(id)) {
    return { kind: "invalid", reason: `Host 实例不存在: ${id}` };
  }
  return { kind: "host-instance", instanceId: id };
}

/** 解析显式 `guest:` 命名空间。 */
function parseGuest(parts: string[], ctx: TargetContext): TargetResolution {
  if (parts.length !== 3) {
    return { kind: "invalid", reason: "guest: 命名空间格式错误（应为 guest:<guestSystemId>:<id>）" };
  }
  const [, guestSystemId, id] = parts;
  if (guestSystemId.length === 0 || guestSystemId.includes(":")) {
    return { kind: "invalid", reason: "guest: guestSystemId 非法" };
  }
  if (!ctx.guestIds.has(guestSystemId)) {
    return { kind: "invalid", reason: `Guest 不存在: ${guestSystemId}` };
  }
  if (id === DESKTOP_TARGET) return { kind: "guest-desktop", guestSystemId };
  if (!isValidInstanceId(id)) {
    return { kind: "invalid", reason: `guest: 实例 ID 非法: ${id}` };
  }
  // 第二层存在性校验：实例必须属于该 Guest 上下文；Guest 存在不代表任意实例 ID 合法。
  const bySystem = ctx.guestAppIdsBySystem[guestSystemId];
  if (bySystem && !bySystem.has(id)) {
    return { kind: "invalid", reason: `Guest ${guestSystemId} 内实例不存在: ${id}` };
  }
  return { kind: "guest-instance", guestSystemId, instanceId: id };
}

/**
 * 解析一条 Story 事件 target。
 * 旧版无前缀全局 target（`candidate` / `cursor`）始终映射到 Host 上下文全局状态处理，
 * 不因当前 focusSpace 为 Guest 改写目标上下文（旧版兼容落点 §7.1.1）。
 */
export function parseTarget(target: string, ctx: TargetContext): TargetResolution {
  if (typeof target !== "string" || target.trim() === "") {
    return { kind: "invalid", reason: "target 为空" };
  }

  if (target.includes(":")) {
    const parts = target.split(":");
    const prefix = parts[0];
    if (prefix === HOST_PREFIX) return parseHost(parts, ctx);
    if (prefix === GUEST_PREFIX) return parseGuest(parts, ctx);
    return { kind: "invalid", reason: `未知命名空间前缀: ${prefix}` };
  }

  // 旧版无前缀：全局特殊 target 保持旧版 Host 全局语义。
  if (GLOBAL_TARGETS.has(target)) {
    return { kind: "host-global", target };
  }

  // `desktop` 是 M3 保留字，无前缀形式不解释为应用实例。
  if (target === DESKTOP_TARGET) {
    return { kind: "invalid", reason: "desktop 为桌面级保留字，无前缀不能解释为应用实例" };
  }

  if (!ctx.hostAppIds.has(target)) {
    return { kind: "invalid", reason: `Host 实例不存在: ${target}` };
  }
  return { kind: "host-instance", instanceId: target };
}
