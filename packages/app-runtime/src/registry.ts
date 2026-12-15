import type { AppDefinition } from "./types";

/**
 * 内部受控擦除形状：注册表内部用 unknown 存储定义，类型边界收敛在本类内。
 * 调用方通过泛型 API 注册 / 取值，业务代码不接触 any。
 */
type AnyDefinition = AppDefinition<unknown, AppCommandEnvelope>;

/** 与 AppCommand 对齐的内部信封，避免内部引用具体泛型。 */
interface AppCommandEnvelope {
  type: string;
  payload: unknown;
}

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

  /** 取已注册定义；不存在返回 undefined。 */
  get<State = unknown, Command = AppCommandEnvelope>(
    appType: string,
  ): AppDefinition<State, Command> | undefined {
    const def = this.defs.get(appType);
    return def as AppDefinition<State, Command> | undefined;
  }

  has(appType: string): boolean {
    return this.defs.has(appType);
  }

  /** 确定性排序的应用类型列表（字典序）。 */
  list(): string[] {
    return [...this.defs.keys()].sort((a, b) => a.localeCompare(b));
  }
}
