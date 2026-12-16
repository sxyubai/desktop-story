/**
 * 系统级应用可用性 allowlist（冻结基线 §5 / 补充约束 C）。
 *
 * 职责边界：
 * - 只按上下文（Host / Guest）限定可用 appType，可用性不靠复制 Registry。
 * - 不注册不存在的 Definition；Guest 清单可先使用 Fixture 占位 appType 标识验证机制，
 *   不得因此在 Registry 提前创建 Guest 应用定义 / 实例 / 启动链路。
 * - 纯逻辑、可序列化、不依赖 Registry 实例。
 */

/** 应用所属系统上下文。 */
export type SystemContext = "host" | "guest";

/** 按上下文分组的可用 appType 清单。 */
export interface SystemAllowlist {
  host: string[];
  guest: string[];
}

/** 空 allowlist：两个上下文均无可⽤应⽤，用于占位与机制测试。 */
export function emptyAllowlist(): SystemAllowlist {
  return { host: [], guest: [] };
}

/** 判定某 appType 是否在指定上下文的 allowlist 中。 */
export function isAllowedOnContext(
  allowlist: SystemAllowlist,
  context: SystemContext,
  appType: string,
): boolean {
  return allowlist[context].includes(appType);
}

/** 确定性排序的可用 appType 清单（字典序），供渲染层 / 校验层读取。 */
export function listAllowed(allowlist: SystemAllowlist, context: SystemContext): string[] {
  return [...allowlist[context]].sort((a, b) => a.localeCompare(b));
}
