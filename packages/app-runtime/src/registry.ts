import type { AppDefinition } from "./types";

/** 与 AppCommand 对齐的内部信封，避免内部引用具体泛型。 */
interface AppCommandEnvelope {
  type: string;
  payload: unknown;
}

/** 对外暴露的擦除定义形状：供 Runtime 接收，不携带具体 State / Command 泛型。 */
export type AnyAppDefinition = AppDefinition<unknown, AppCommandEnvelope>;

/** 内部受控擦除形状：注册表内部用 unknown 存储定义，类型边界收敛在本类内。 */
type AnyDefinition = AnyAppDefinition;

/**
 * 实例化应用注册表。每个 AppRegistry 持有自己的 Map，不存在模块级全局单例。
 * 不同注册表可以注册同名 appType，彼此隔离。
 */
export class AppRegistry {
  private readonly defs = new Map<string, AnyDefinition>();

  /** 注册应用定义；重复注册相同 appType 直接报错，不静默覆盖。 */
  register<State, Command extends { type: string; payload: unknown }>(
    definition: AppDefinition<State, Command>,
  ): void {
    if (this.defs.has(definition.appType)) {
      throw new Error(`AppRegistry: 重复注册应用类型 "${definition.appType}"`);
    }
    this.defs.set(definition.appType, definition as unknown as AnyDefinition);
  }

  /**
   * 取已注册定义；不存在返回 undefined。
   * 返回擦除后的统一形状，调用方不能自行指定 State / Command 泛型来伪造类型。
   * 事件适配与归约由定义内部完成，Runtime 不接触具体泛型。
   */
  get(appType: string): AnyDefinition | undefined {
    return this.defs.get(appType);
  }

  has(appType: string): boolean {
    return this.defs.has(appType);
  }

  /** 确定性排序的应用类型列表（字典序）。 */
  list(): string[] {
    return [...this.defs.keys()].sort((a, b) => a.localeCompare(b));
  }
}
