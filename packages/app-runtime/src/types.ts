/**
 * 应用运行时纯逻辑契约（不依赖 React / Electron / DOM / 真实时间 / 随机数）。
 *
 * 分层：
 * - AppDefinition：纯 TypeScript 状态逻辑（初始状态 + Command 归约）。
 * - AppRegistry：实例化注册表，内部受控类型擦除，对外返回擦除定义形状。
 * - AppRenderer：仅在 apps/studio 渲染层，按 appType 经适配器守卫展示 State。
 */

/** 一条应用内命令（由 StoryEvent 适配层转换而来，不直接暴露事件结构）。 */
export interface AppCommand<Payload = unknown> {
  /** 命令类型，由各应用自定义，例如 "chat:message"、"notepad:replace"。 */
  type: string;
  payload: Payload;
}

/**
 * 应用定义：某一类应用（chat / notepad / logtable）的纯逻辑。
 * State 为该应用实例的状态；Command 为可对该状态施加的命令。
 * 实现约束：不得修改传入 state；不得使用 React / Electron / DOM / 时间 / 随机数。
 */
export interface AppDefinition<State = unknown, Command = AppCommand> {
  /** 应用类型标识，对应 Story 窗口的 app 字段。 */
  appType: string;
  /** 为一个实例创建独立初始状态；instanceId 唯一标识一个窗口实例。 */
  createInitialState: (instanceId: string) => State;
  /** 纯函数归约：根据 Command 产生新状态，不得修改原状态。 */
  reduce: (state: State, command: Command) => State;
  /**
   * 把一条 Story 事件转换为该应用的 Command。
   * 集中在定义内完成事件适配；Story Runtime 不直接感知应用内部 State 结构。
   * 返回 null 表示该事件不由本应用处理（跳过）。
   */
  toCommand: (event: { type: string; target: string; payload: unknown }) => Command | null;
}

/** 已注册应用的运行实例状态。 */
export interface AppInstance<State = unknown> {
  appType: string;
  instanceId: string;
  state: State;
}
