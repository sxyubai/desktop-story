# M3 Gate B 架构方案征询 round2.4（最终冻结确认稿）

## 背景与本轮诉求

承接 round2.3 复核：你裁定「架构主体通过，六项缺口全部解决；唯一补充旧版 Story target 兼容解析与 Z 测试；完成后可直接冻结，不需重新提交整份大规模架构修订」。本轮只落实这一项补充，并附上完整方案便于最终核对。本轮仍只做架构方案评审，**不进入编码**。

## 本轮补充落实位置

1. §7.1.1 旧版 Story target 兼容解析：解析优先级（先显式命名空间，再沿用 M1 旧解析器语义）；旧版 App Instance ID 继续解析 Host；旧版特殊 target（candidate/cursor）保持原有全局语义，不误判为实例；旧版 desktop 若有特殊语义须保留；Guest 只能显式 guest: 寻址；不用 focusSpace 推断；无法识别明确拒绝、不静默回退 Host。
2. §7.3 / §2 现状预扫描：区分旧版实例 ID 与旧版特殊 target，列入 Gate C 兼容清单。
3. §13.1 扩充 Z、§13.2 命名空间分组：旧版特殊 target 兼容测试。
4. §13 测试报告口径：Gate D 分别报告旧测试保留、新增数量、覆盖功能、总数，不只报新总数。

## 源码核对结论（以旧解析器与 Schema 为准，不仅凭 ID 列表）

- 旧解析器 `GLOBAL_TARGETS = new Set(["candidate", "cursor"])`：二者为全局特殊目标，由全局状态处理器处理，不交给 AppRegistry；candidate.show/candidate.update 走候选条状态，mouse.move 走全局鼠标状态。
- 旧版实例 ID：qq / ai / notepad / logtable / ai1 / br1 / fe1 / rc1 等。
- 旧样例不存在 target `desktop`；旧 GLOBAL_TARGETS 也不含 desktop，旧版 desktop 无既有特殊语义，可作 M3 保留字。
- 上下文校验沿用 M1：target 必须在 scene.windows 声明，或属于 GLOBAL_TARGETS。

## 请最终确认

- 旧版 target 兼容规则是否闭合，是否存在改变 M1 已有事件含义的风险。
- 除该项外，其余状态结构、生命周期原子性、单一输入链路、坐标契约、命名空间、测试覆盖是否已可冻结。
- 冻结后按路线：先只授权 M3.0 Multi-System Runtime Foundation，验收后再逐步授权 M3.1–M3.5；不把 M3.0 扩张成完整双系统交互。

硬约束（不可突破）：复用同一套 WM/Desktop/App Runtime；Session 不持 Guest 业务态；State 可序列化；不用随机数/时间/异步网络；Reducer 不生成 ID；不引第三方运行时/依赖/测试库；不接真实外部；事件作用域 Schema 正式改造留 M4；正式 XP 视觉 Token 留 M2.3；不改 M2.2.0 冻结契约。

以下为完整方案定稿草案。

---

# M3 实施方案（Gate B round2.4 最终冻结稿候选）

> 阶段：M3「Remote Session + App Runtime」— Gate B 架构方案设计与评审，**不直接编码**。
> 状态：基于 round2.3 复核「架构主体通过、唯一补充旧版 target 兼容解析 + Z 测试」裁定落实；待 GPT 最终确认后冻结为 Gate C 任务书。
> 输入：M2.2.5 收口结论（M2.2 正式关闭）；现状梳理 `M3-GateA-current-state.md`；round1/round2/round2.1/round2.2/round2.3 close；M1 已验收契约。
> **本轮边界：只改方案文档；不改主工程源码、不装依赖、不建业务组件、不动 M1/M2.2.0 已冻结契约。**

## 1. 目标与范围

### 1.1 本阶段做成

在 M2 已建成的 Win11 Host 桌面 + 四现代应用 + Remote 窗内 XP 静态占位之上，把「两台电脑真正独立运行和交互」从视觉闭环推进到**运行时闭环**：

- 把 M1 单桌面运行时扩展为**多上下文聚合**：Host 桌面上下文与至少一个 Guest（XP）桌面上下文各自持有独立 WM 状态、独立 App 状态表、独立鼠标坐标、独立候选条。
- 建立 Remote Session 与 Guest System 的引用与所有权边界：Session 只记录连接关系、视口与输入路由，不持有 Guest 业务状态。
- 打通 Host→Guest 输入路由：命中判定、焦点空间、Pointer Capture、鼠标/键盘/双击/右键统一路由，两套光标与焦点互不串扰。
- 建立第二层坐标换算：视口局部坐标 → Guest 逻辑坐标（缩放、偏移、有效区域判断、分辨率保持），变换集中处理。
- 单会话完整闭环：一个 Remote 会话连接到一个 Guest，可在 Guest 内开窗/拖动/点击/切换，状态只改 Guest，不冒泡到 Host。

### 1.2 明确不做（越界即暂停）

- 多会话并发与切换（M3 先完成单会话完整输入转发，多会话后续扩展）。
- 真实 RDP/VNC/远程协议、设备发现、真实网络往返、真实远程桌面传输；不接真实互联网/AI API/磁盘。
- 事件作用域（system/session/guest）Schema 正式改造：属 M4；M3 使用内部 target 命名空间过渡，不改现有 `StoryEvent.target` 单维字符串语义与冻结解析行为。
- M2.3 正式 XP Luna Blue 视觉 Token、QQ 2005–2006 面板精修；M3 Guest 先用现有基础 ThemeSpec / 占位结构。
- M4 双系统剧情时间轴编排、M5 确定性视频渲染管线。
- 不引入大型 UI 组件库、新运行时框架、新测试库（沿用 `react-dom/server` SSR 断言范式）。

### 1.3 State 硬性约束（沿用 M2.2 红线）

Host 与 Guest 的 State 全部为**可序列化、可确定性归约的纯数据**；不得放入 React 组件状态、DOM 引用、定时器、异步 Promise、随机数或系统时间。`AppState` 只含可序列化数据；Renderer 只读 State；预览与 EngineState 不共享可变引用；Definition 可共享、实例状态不共享。

## 2. 现状基线（Gate A 已逐文件核对，未改动）

- 测试基线：15 文件 / **244 passed**（previewState 46、renderers 44、win11.demo 6、m22-apps 20，其余基线不变）；M3 评审不动基线，新增测试单独计数。
- **可复用纯逻辑**：WM（六条不变量、纯函数不可变）；Desktop Runtime（`DesktopState { windows, desktop: { icons } }`）；App Runtime（`AppDefinition` 三方法、`AppRegistry` 类实例、`AppInstanceState`）；Story Runtime（`initialState / getStateAtFrame / applyEvent / validateStory`）；第一层坐标变换（Host 1920×1080 ↔ 容器往返配对）；Remote 四态 + 六命令状态机。
- **现状缺口**：EngineState/PreviewState 均为单桌面；事件 target 无作用域；mouse/candidate 全局单份；Registry 在 main.tsx 单份；Stage 按主题二选一，无嵌套 Guest Stage；Remote 视口只渲染静态占位，无事件监听与第二层换算。
- **现有 ID 前置扫描**：旧版实例 ID 为 `qq / ai / notepad / logtable / ai1 / br1 / fe1 / rc1` 等，旧版特殊 target 为 `candidate / cursor`；均不含冒号、不含 `host:` / `guest:` 保留前缀，与 M3 命名空间无冲突（Gate C 编码前再复核一次，详见 §7.1.1）。

## 3. 核心架构原则

> 一个 Engine，多个 DesktopContext，若干 RemoteSession 引用关系。

| 对象 | 所有权 |
| --- | --- |
| Host DesktopContext | Engine |
| Guest DesktopContext | Engine |
| RemoteSession | Engine |

- Remote Session 只**引用** Guest，不拥有 Guest 的窗口、应用或桌面状态。
- Remote App 依然只是 Host 上的普通应用；它的 Renderer 可以显示 GuestStage，但不能因此成为 Guest Runtime 的父级。
- 复用同一套 WM / Desktop Runtime / App Runtime；禁止为 Guest 复制一套互不兼容的窗口管理器。
- 确定性：状态由事件按整数帧归约；不用随机数/当前时间/异步网络结果；ID 由事件或 Story 预编排数据提供，Reducer 不生成 ID。

## 4. 状态结构（round2.4 定稿候选）

### 4.1 FocusSpace 与 PointerCapture

```ts
type FocusSpace = { kind: "host" } | { kind: "guest"; guestSystemId: string };

type CaptureTarget =
  | { kind: "window"; id: string }        // 具体窗口
  | { kind: "desktop"; id: null }         // 桌面空白区域
  | { kind: "desktop-icon"; id: string }  // 具体桌面图标
  | { kind: "taskbar"; id: string | null }; // 任务栏或具体任务栏项目（项目由 id 标识）

interface PointerCapture {
  context: FocusSpace;          // 完整 FocusSpace，不再用 kind + guestSystemId 两套字段
  target: CaptureTarget;
}
```

- 捕获锁定的是**输入上下文 + 交互目标**，不只锁定某个 WM 窗口；桌面空白、桌面图标、任务栏都可能成为按下和拖动目标。
- Pointer Capture 的建立、释放、取消必须发生在**确定性 Runtime 归约**中；不能只保存在 React `useRef` 或浏览器原生 DOM Pointer Capture 里。浏览器原生 Pointer Capture 仅作为防止 DOM 丢失输入的辅助机制，不能代替 Runtime 逻辑捕获状态。
- 捕获状态随 EngineState 序列化，可在快照、seek、回放中完整还原。
- 这里不提前设计复杂的通用 Pointer Capture 框架，只要能够确定性恢复当前交互目标即可。
- **拖动临时状态归属**：`PointerCapture` 只记录 context + target。拖动过程中的临时状态（是否已进入拖动状态、是否有待完成的任务栏交互、取消时是否恢复原始位置）必须明确归属：若 WM 现有拖动逻辑完全不保存这些状态，Cancel 的职责就是释放捕获、停止后续输入，不声称清理一个并不存在的 Runtime 状态；若确实存在临时交互状态，必须归 Runtime 对应对象管理，不能放在 Studio 的 React `useRef` 中成为第二份权威。

### 4.2 DesktopContext：Host 与 Guest 同形状

```ts
interface MouseState { x: number; y: number }

interface DesktopContext {
  desktop: DesktopState;            // 现有 DesktopState（WM 状态 + 图标），形状不改
  apps: Record<string, AppInstanceState>;
  mouse: MouseState;                // 各自桌面的光标坐标
  candidate: CandidateState;         // 候选条随上下文隔离；Guest 首期保留空状态
}
```

- 桌面内部活动窗口权威来源是 WM `windows.activeId`；**不**在 DesktopContext 增设独立 `keyboardFocus` 窗口 ID。
- `candidate` 随上下文隔离；未实现的 Guest 候选功能保持初始空状态。M3 不实现输入法系统。

### 4.3 GuestSystemState：以 Record key 为唯一 ID

```ts
interface GuestSystemState {
  osType: "windows-xp";
  resolution: { width: number; height: number };  // Guest 自身属性，不随连接窗口尺寸改变
  context: DesktopContext;
}
```

- **不保留** `id` 字段：`guestSystems` 的 Record key 即为 Guest 唯一 ID，避免 id 字段与 Record key 双权威、各自独立修改。任何读写都以 Record key 为准。
- `resolution` 属于 Guest System，不属于 Remote Session；Guest 逻辑分辨率在窗口最大化/还原/拖动/改尺寸时保持不变，变化的只能是视口变换结果。

### 4.4 RemoteSessionState：只存连接关系与路由引用

```ts
interface RemoteSessionState {
  remoteAppInstanceId: string;       // 关联 Host 上的 Remote App 实例
  guestSystemId: string | null;      // 引用 Guest；不存 Guest 业务态
}
```

- **与 GuestSystemState 相同原则：`remoteSessions` 的 Record key 即为 Session 唯一 ID**，`RemoteSessionState` 不保留 `id` 字段，避免 id 字段与 Record key 双权威、各自独立修改。任何读写都以 Record key 为准；初始化与 Schema 校验以 Record key 为 Session ID。
- **不**在 Session 重复保存 Remote App 已有的 `connectionStatus`、`viewport.scaleMode`、`placeholderSceneId`。Session 表中出现的 connected / connecting / disconnected 等状态，**是由关联 Remote App State 投影出的派生状态**，不是 Session 自己持有的权威状态。
- Session 是否 connected 读关联 Remote App State；视口缩放模式也由 Remote App State 提供。不修改 M2.2.0 已冻结的 Remote State 契约。
- 视口几何（偏移/缩放/分辨率）由纯函数派生，不作为 Session 持久化字段（见 §9）。

### 4.5 聚合 EngineState

```ts
interface EngineState {
  host: DesktopContext;
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;           // 全局键盘输入所属空间
  pointerCapture: PointerCapture | null;  // 当前指针捕获；无捕获为 null
}
```

### 4.6 迁移路线与 M1 兼容

- **路线**：新增聚合结构，把旧 EngineState 的单桌面内容整体迁移为 `host`；**不保留**新旧两套并行的正式 EngineState 归约路径。
- M1 已有纯函数、Definition 契约、Story 样例与回归测试全部保留。
- 新增明确的状态迁移/初始化适配函数，将旧单桌面初始化数据转换成 `EngineState.host`。
- 旧结构兼容**集中在入口适配层**；不在每个 Renderer/Reducer/组件中反复写双分支。
- M3 之后正式运行统一使用聚合 EngineState。

## 5. Registry 上下文模型

- **单份 AppRegistry**：Host 与 Guest 共用同一个 AppRegistry 实例；各 DesktopContext 拥有独立的 AppInstanceState 表。Registry 注册的是 AppDefinition，不是运行中的应用实例。
- 不建立两份 Registry：避免 Definition 重复注册、Preview 与 Story Runtime 使用不同注册上下文、应用版本/Schema/Renderer 映射不一致。
- 应用可用性不靠复制 Registry：在 Runtime 或应用启动入口增加**系统级 allowlist**（Host：AI Client / Browser / File Explorer / Remote Control；Guest：Notepad / Guest IM / Guest Browser，具体清单待甲方拍板）。
- Definition 目录可分组 `app-runtime/definitions/{shared,host,guest}/`，这只是组织方式，不是三套不同 Runtime。
- M1 旧定义复用逐个检查：Notepad 可复用（前提 Renderer 主题化）；Chat 作 Guest IM 逻辑参考（不等同历史 QQ 完整实现）；LogTable 不强行进 Guest。
- **Definition 共享 ≠ 实例上下文共享**：Preview 与 Engine、两个 Guest 之间都可共享同一 Definition，但 AppInstanceState 表各自独立。

## 6. 会话生命周期与所有权

### 6.1 权威关系（三层）

| 层 | 职责 |
| --- | --- |
| Remote App State | 连接状态唯一权威：disconnected / connecting / connected / connection-error |
| Engine 聚合归约层 | 监听明确的连接成功归约结果，执行 Guest 创建或恢复、Session 绑定；不另立一份连接状态 |
| RemoteSessionState | 只记录 Remote App 与 Guest 的关联引用，不独立保存连接状态 |

### 6.2 初始化配置来源

Guest ID 并不等于 Guest 初始化配置。首次连接成功时，Runtime 必须能确定 Guest ID、OS 类型、初始逻辑分辨率三个值：

```ts
interface GuestInitConfig {
  guestSystemId: string;
  osType: "windows-xp";
  resolution: { width: number; height: number };
}
```

规则：
1. Guest ID、OS 类型、初始逻辑分辨率都必须来自**确定性初始化配置**；不能让 Renderer 临时决定，也不能在 Reducer 内部根据当前窗口尺寸推断 Guest 分辨率。
2. 首期采用**固定默认 XP 配置**（作为明确的常量配置，不散落在不同 Reducer 中）；后续再由 Project 配置管理不同 Guest。Story / 测试 Fixture 也可显式提供配置。
3. Guest 已存在时，重连**不得重新应用初始配置覆盖原状态**。
4. Remote 视口尺寸不得改变 Guest 逻辑分辨率。

### 6.3 Session 创建时机与关联数据来源

- M3.0：Fixture 可以确定性初始化 Session 与 Remote App 关联。
- M3.1：正式运行时使用预先建立的 Session 关联，不在连接成功事件中临时猜测 Session。
- Session ID、Remote App instance ID 均由初始化数据或事件提供。
- 同一个 Remote App instance ID 首期只能关联一个 Session。
- Session 引用的 Remote App 必须存在于 Host Context。
- 这不是新增复杂的 Session 管理系统，只是让首次连接成功时的关联对象有确定来源。

### 6.4 首次绑定的确定性来源

- **首次连接成功事件必须显式携带 `guestSystemId`**；Reducer 不从 Remote App 状态、Renderer 临时变量或隐式默认值推断应创建哪个 Guest。
- Guest ID 由 Story 预编排或确定性初始化数据提供；Reducer 不生成 Guest ID。
- 已绑定 Session 重连时，必须使用原有 `guestSystemId`，不允许重连事件随意更换 Guest ID。
- Guest 不存在时按确定性初始化函数创建；已存在时恢复原状态；首次连接失败不创建 Guest；已绑定 Session 重连失败时保留原绑定关系。

### 6.5 原子归约契约（事务式聚合归约顺序）

Guest 创建、Session 绑定与 Remote App 进入 connected，必须是一个**逻辑上原子**的归约结果：不能出现 Remote App 已 connected，但 Guest 创建失败、Session 却已绑定的半完成状态。

**执行顺序（针对原始 State，全部检查与计算完成后统一提交）：**

```ts
function reduceConnectSucceeded(
  state: EngineState,
  event: ConnectSucceededEvent
): EngineState {
  // 1. 检查 Session（Record key）是否存在
  // 2. 检查关联 Remote App 是否存在于 Host Context
  // 3. 检查 Remote App 与 Session 的关联是否匹配
  // 4. 检查 Guest ID 与 Guest 初始化配置（osType / resolution）是否合法
  // 5. 检查当前 Remote App 状态是否允许进入 succeeded
  // 6. 计算 Remote App 新状态（复用 M2 Remote Reducer 纯逻辑，但不在此步提交）
  // 7. 计算 Guest 创建或恢复结果
  // 8. 计算 Session 绑定结果

  // 所有检查与计算成功后，统一提交新 EngineState；任一环节失败，返回原 EngineState。
}
```

硬性约束：
- **不能先提交 Remote App 的 connected 状态，再执行 Guest 创建。** 第 6 步只是计算候选新状态，不单独落盘。
- 所有前置检查必须针对原始 State 完成，中途不得留下可观察的部分修改。
- 失败诊断可由归约调用方或独立诊断机制提供，但不能为记录错误而破坏原子性。
- M2 的 Remote App Reducer 纯逻辑可被复用，但**最终提交必须由 M3 聚合归约层统一完成**；这既不改变 M2.2.0 四态状态机语义，也保证 M3 原子性。
- 连接成功事件缺少 Guest ID、Session 不存在、Remote App 不存在、关联不匹配、或初始化配置非法时，必须**拒绝整个归约**，返回原 State，不留部分状态变化。
- 事件来源二选一，不建立两套成功事件来源：采用「保留 M2 Remote App 既有连接命令与状态语义，由 M3 聚合归约层统一协调成功后的 Guest 绑定」，对 M2 冻结契约扰动最小。

### 6.6 推荐生命周期

> 下表 Session 一列的状态均指关联 Remote App State 投影出的连接状态，RemoteSessionState 本身不存储该字段。

| 阶段 | Session（投影自 Remote App State） | Guest |
| --- | --- | --- |
| 初始 | disconnected，无绑定 | 不存在 |
| connect | connecting | 不创建 |
| succeeded | connected，绑定 Guest ID | 创建或恢复 |
| failed | connection-error | 不创建新 Guest |
| disconnect | disconnected，**保留 Guest ID** | 保留原状态 |
| reconnect | connecting，保留原 Guest ID | 保留原状态 |
| succeeded | connected，重新确认绑定 | 恢复原状态 |

- 重复提交的连接成功事件不重复创建 Guest；已连接状态下非法再次成功不改变原状态。
- 目标场景：Host 远程连接 XP → Guest 打开记事本并输入内容 → Remote 断开 → Host 再次连接 → XP 记事本仍保留原来的内容和窗口位置。

### 6.7 谁创建、谁销毁 Guest

- **创建**：由 Engine 聚合归约层负责；不让 Remote App Reducer 创建 Guest，也不让 RemoteControlRenderer 在连接成功时创建 Guest。初始化纯函数：`createInitialGuestSystem(config: GuestInitConfig): GuestSystemState`；初始桌面图标、初始窗口和 App State 必须确定性生成。
- **销毁**：M3 首期不实现动态销毁。Guest 生命周期与 Story Project / Engine 生命周期一致：disconnect 不销毁；Remote 窗口关闭不销毁；Session 重连恢复；Project/Engine 重置整体重建；未来显式删除 Guest 再设计独立生命周期事件。

### 6.8 所有权边界（写入 Gate C）

- Session 不得持有 Guest 桌面状态/窗口列表/AppRegistry；Remote App 不得成为 Guest Runtime 父级。
- Guest 内开窗/拖动/关窗/点任务栏只改 Guest 状态，不向外冒泡；Host 操作不触碰 Guest 状态。

## 7. 事件寻址（M3 临时 target 命名空间）

现有 `StoryEvent.target: string` 是单维字符串；Host 与 Guest 可能存在同名实例 ID。M3 在不修改 M4 预定事件作用域 Schema 的前提下，使用确定性 target 命名空间约定过渡。

### 7.1 解析语法与规则

| 输入形式 | 解析规则 |
| --- | --- |
| `ai1` | 旧格式，解析为 Host 实例（旧 Host target 解析行为保持不变） |
| `host:ai1` | 显式 Host 实例 |
| `guest:xp-01:notepad-1` | Guest `xp-01` 中的实例 |
| `host:desktop` | Host 桌面级目标 |
| `guest:xp-01:desktop` | Guest `xp-01` 桌面级目标 |
| 格式错误的 `guest:` / `host:` | 拒绝 |
| Guest 不存在 | 拒绝 |
| 实例不存在 | 拒绝 |

补充规则：
- 命名空间中的 ID 首期**禁止包含 `:`**（不实现转义规则）；`host:`、`guest:` 均为保留前缀。
- **`desktop` 是桌面级目标保留字**：首期 Host 和 Guest 的 App Instance ID 均禁止使用 `desktop`；`host:desktop` 与 `guest:<guestSystemId>:desktop` 只表示桌面级目标，不允许解释为应用实例 ID。若未来需要名为 `desktop` 的应用实例，必须通过 M4 正式事件作用域设计解决，不在 M3 临时解析器引入模糊规则。
- 不允许用当前 `focusSpace` 补全缺失的 Guest ID。
- 不存在目标时，Runtime 必须产生明确的拒绝结果或诊断信息，**不能默默把事件应用到 Host**。

#### 7.1.1 旧版 Story target 兼容解析

M3 引入命名空间解析器时，必须完整保留 M1 已有 target 解析语义，**不能将所有无冒号字符串一律解释为 Host App Instance ID**。解析优先级：

1. **先识别 M3 新增显式命名空间格式**：`host:<id>`、`guest:<guestSystemId>:<id>`、`host:desktop`、`guest:<guestSystemId>:desktop`。
2. **对旧版无命名空间 target，沿用 M1 现有解析器语义**：
   - 旧版 App Instance ID 继续解析为 Host 实例。
   - 旧版特殊 target（`candidate`、`cursor`，以及现有解析器实际支持的其他特殊目标）继续执行原有全局语义，不得误判为 App Instance ID。
   - 若旧版 `desktop` 已有特殊含义，必须原样保留；只有确认它没有既有特殊语义后，才能将其作为 M3 新增的保留实例 ID 使用。
3. 新增 Guest target 只允许通过显式 `guest:<guestSystemId>:<id>` 寻址。
4. 不允许使用 `focusSpace` 推断缺失的 Guest 上下文。
5. 无法识别或格式错误的 target，明确拒绝，不得静默回退到 Host。

**源码核对结论（Gate A 只读核对，以旧解析器与 Schema 为准）**：
- 旧解析器 `GLOBAL_TARGETS = new Set(["candidate", "cursor"])`：二者为全局特殊目标，由全局状态处理器处理，不交给 AppRegistry；`candidate.show / candidate.update` 走候选条状态，`mouse.move` 走全局鼠标状态。
- 旧版 App Instance ID：`qq / ai / notepad / logtable / ai1 / br1 / fe1 / rc1` 等。
- 旧样例中**不存在** target `desktop`；旧解析器 GLOBAL_TARGETS 也不含 `desktop`，即旧版 `desktop` 无既有特殊语义，可作为 M3 保留字。
- 上下文校验规则沿用 M1：target 必须在 `scene.windows` 声明，或属于 GLOBAL_TARGETS。

Gate C 编码前必须检查现有 target 解析器、Story Schema、所有 Story 样例和 App Instance ID，形成旧版 target 兼容清单，至少区分：旧版 App Instance ID、旧版特殊 target、M3 新增保留前缀、M3 新增桌面级 target、`desktop` 保留字与旧版语义之间的兼容关系。验收：所有现有 M1 Story target 在新解析器下保持原有解析结果和业务语义；新增 Guest target 不得改变旧 Host target 的解释方式。

### 7.2 事件分类与桌面级寻址

- **应用实例事件**：按 Host / Guest 命名空间解析到具体实例（`host:<id>` / `guest:<guestSystemId>:<id>`）。
- **桌面级事件**：使用扩展临时命名空间 `host:desktop` / `guest:<guestSystemId>:desktop`，与应用实例事件区分目标类别，由 Runtime 解析（方案 A，便于未来衔接 M4 作用域升级）。
- M4 正式事件作用域 Schema 改造之前，不允许把缺失的上下文信息交给 focusSpace 猜测。

### 7.3 前置兼容性检查（Gate C 编码前执行）

1. 扫描现有 Story 样例和所有现有 App Instance ID。
2. 确认现有 Host target 不包含 `host:` / `guest:` 保留命名空间前缀。
3. 确认现有 ID 不含冒号，且不使用保留字 `desktop`。
4. 区分旧版 App Instance ID 与旧版特殊 target（`candidate` / `cursor`），分别列入兼容清单。
5. 如发现冲突，必须在迁移方案中显式处理，不能静默改变旧 target 的解释方式。
- 现状预扫描结论（详见 §7.1.1）：旧版特殊 target 为 `candidate / cursor`；旧版实例 ID 为 `qq / ai / notepad / logtable / ai1 / br1 / fe1 / rc1` 等；无冒号、无保留前缀、无旧版 `desktop` 目标，当前无冲突。

## 8. 输入路由

### 8.1 三层结构

| 层 | 位置 | 职责 |
| --- | --- | --- |
| 第一层 DOM / Renderer 输入适配 | apps/studio（Studio） | 接收浏览器鼠标和键盘事件，转换成标准化、可序列化输入动作；不把 DOM MouseEvent/KeyboardEvent 对象放进 EngineState；**不把 DOM 布局对象传入 EngineState** |
| 第二层 Input Router（独立纯逻辑模块） | packages/story-runtime（Runtime） | 命中判定、焦点空间、Remote 视口识别、Pointer Capture、输入目标选择；**捕获状态归约与上下文分发属于 Runtime，Studio 不另存一份捕获状态** |
| 第三层 Runtime Reducer | packages/story-runtime | 只接收标准化输入动作，调用对应 DesktopContext 的 WM / App Definition 纯函数 |

- Renderer 不得直接修改 Host 或 Guest State；也不要把 DOM 事件对象直接放进 EngineState。
- DOM 输入适配属于 Studio；输入空间判定、捕获状态归约和上下文分发属于 Runtime。Studio 与 Runtime 各存一份捕获状态迟早不一致。

### 8.2 坐标契约

**Runtime 收到的普通指针动作坐标一律为 Host 逻辑画布坐标**（不是浏览器 DOM 物理屏幕坐标，也不是 Remote Viewport 局部坐标）。完整流程固定为：

```
DOM clientX / clientY
  ↓ Studio 第一层坐标转换
Host 逻辑画布坐标
  ↓ Runtime Input Router
  ├─ Host WM 命中
  └─ Remote Window 命中
       ↓ 扣除工具栏 / 视口偏移（确定性布局规则派生）
       Remote Viewport 局部坐标
       ↓ Guest Viewport Transform
       Guest 逻辑坐标
```

Runtime 获取 Remote Viewport 几何的方式：
- Remote Window 几何从 Host WM 状态读取。
- **布局几何只有一个逻辑来源：确定性纯函数。** 同一函数的计算结果分别用于（1）Runtime 的命中测试和坐标转换；（2）Renderer 的 CSS 布局参数。不能由 Runtime 算一套，再由 CSS 独立写一套近似尺寸。
- Remote Toolbar 和 Viewport 的布局尺寸、Remote Viewport 的局部边界均由该纯逻辑布局函数计算。
- Runtime 不读取 DOM，也不直接读取浏览器布局对象；CSS 实际布局必须与该函数结果一致。
- 保证同一输入动作在 Story 回放时仍有相同路由结果；测试 R 验证 Runtime 与 Renderer 使用同一套确定性布局结果，窗口尺寸变化后两者仍一致（而非比较两个手工指定数值）。

### 8.3 职责划分

| 模块 | 职责 |
| --- | --- |
| HostStage | **整个双系统的统一指针输入入口**；提供 Host 逻辑画布输入，接收浏览器事件并转换成标准化动作 |
| Host WM Hit Test | 判断 Host 顶层窗口 |
| RemoteSessionView | 根据确定性布局函数的结果渲染 Toolbar 和 Viewport；呈现 Remote Viewport 区域，供 HostStage 事件适配器识别；不计算/提供独立布局尺寸 |
| Input Router | 使用同一纯逻辑布局函数派生的几何执行命中判定、空间判定与坐标转换；决定事件属于 Host 还是 Guest |
| GuestStage | **只负责渲染 Guest 状态**；不独立建立第二套输入路由，不独立维护 Pointer Capture，不绕过 Input Router 直接提交 Guest Pointer Input |
| Runtime Reducer | 执行确定性归约 |

**单一输入入口（禁止绕过路由链）：**
- HostStage 是统一指针输入入口；RemoteSessionView 只呈现 Viewport 并供适配器识别其区域；所有 Guest 输入必须经过 Runtime Input Router 的 Host 命中、Remote Viewport 几何判定和 Guest 坐标转换。
- GuestStage 不独立维护 Pointer Capture；不绕过 Input Router 直接把 Guest 事件送入 Guest Runtime。
- 键盘遵循同一原则：由统一输入适配层接收，再由 Runtime 按 focusSpace 分发。
- RemoteSessionView 与 GuestStage 都可以拥有视觉组件复用，但输入链路只有一条，不得出现重复处理。

Remote 工具栏属于 Host 应用空间；Remote 画面区才是 Guest 输入空间。

### 8.4 焦点空间切换

- 点击 Host 桌面 → `focusSpace = host`
- 点击 Host 普通应用窗口 → `focusSpace = host`
- 点击 Remote 工具栏 → `focusSpace = host`
- 点击 Remote 画面区 → `focusSpace = guest:<guestSystemId>`
- 点击 Guest 内部窗口 → `focusSpace = guest:<guestSystemId>`

键盘输入始终只发往 focusSpace 对应上下文。例：`Host.activeId = remote-control`、`Guest.activeId = notepad`、`focusSpace = guest:xp-01` 时按下 Alt+F4 → Guest WM close(notepad)，**绝对不能**触发 Host 的 Remote Control 窗口关闭。

### 8.5 Pointer Capture 状态转移

| 输入动作 | 捕获状态转移 |
| --- | --- |
| Pointer Down，命中可捕获目标 | 建立捕获（记录 context + target） |
| Pointer Move，存在捕获 | 始终路由到捕获空间 |
| Pointer Up，存在捕获 | 先执行捕获目标的最终操作，再释放捕获 |
| Pointer Cancel | 取消当前捕获并释放，清理相关临时交互状态 |
| 无捕获时 Pointer Move | 正常命中判定 |

- Pointer Down 命中 Remote 工具栏 → 捕获属于 Host；命中 Remote Viewport 内有效 Guest 图像 → 捕获属于 Guest。拖动过程中鼠标跨过工具栏/视口边界不改变输入空间。
- **Pointer Cancel 最小行为契约**：① 清除 Runtime Pointer Capture；② 终止捕获目标对应的未完成交互；③ 不触发 Pointer Up 的正常完成操作；④ 不修改另一 Context 的 WM 状态；⑤ 不自动改变 focusSpace；⑥ 是否恢复拖动前位置，明确沿用 WM 已有行为；若 WM 没有回滚语义，就不承诺回滚。拖动临时状态的归属按 §4.1 规则；若 WM 不保存临时拖动状态，Cancel 不声称清理不存在的 Runtime 状态。
- 拖拽捕获期间允许坐标暂时超出 Guest 屏幕边界；超界坐标不得被错误夹取成边缘点击。
- M3 单鼠标场景，不提前实现多指针系统。

### 8.6 标准化输入动作

```ts
type KeyboardInput =
  | { type: "key-down"; key: string; modifiers: string[] }
  | { type: "key-up"; key: string; modifiers: string[] }
  | { type: "text-input"; text: string };

type PointerInput =
  | { type: "pointer-down"; button: "primary" | "secondary"; x: number; y: number }
  | { type: "pointer-move"; x: number; y: number }
  | { type: "pointer-up"; x: number; y: number }
  | { type: "pointer-double-click"; button: "primary"; x: number; y: number }
  | { type: "pointer-context-menu"; x: number; y: number }
  | { type: "pointer-cancel" }
```

- 键盘动作与指针动作的坐标语义：指针动作 x/y 为 Host 逻辑画布坐标（见 §8.2）。KeyboardEvent 本身不能进入 State；`preventDefault()` 可由 UI 适配层执行，实际窗口关闭、快捷键、文本修改由 Runtime 归约决定。IME 组合输入首期不完整实现，标准化文本输入作为单独动作。
- **双击唯一语义**：各动作允许触发的业务行为固定为：

| 动作 | 允许触发的业务行为 |
| --- | --- |
| Pointer Down | 按下状态 |
| Pointer Move | 拖动 |
| Pointer Up | 释放、普通点击确认或选中 |
| Pointer Double Click | 启动应用等双击专属业务行为 |

  其中 **Pointer Up 不能提前执行与双击相同的启动业务**（如普通单击只选中图标，双击才启动应用）。适配层必须确保一次物理双击最多产生一次双击专属业务动作；Runtime 不通过时间间隔自行判断双击；Story 回放直接消费确定性双击语义事件，不通过 Runtime 时间间隔重新判断。不设计完整的操作系统双击模拟。
- **右键唯一路径**：右键菜单只由 `pointer-context-menu` 触发；**`pointer-down` 的 secondary 按钮不得触发上下文菜单**。Runtime 不再将同一次右键同时处理为 secondary down 和 context-menu；如确实需要 secondary down 参与底层交互，必须规定它不能再次触发菜单语义。
- 相同 Story、相同帧、相同事件序列始终得到相同状态。

## 9. 第二层坐标变换

### 9.1 坐标系与派生值

```ts
interface ViewportBounds { x: number; y: number; width: number; height: number }

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  guestWidth: number;
  guestHeight: number;
}

calculateViewportTransform(
  viewportWidth: number,
  viewportHeight: number,
  guestResolution: { width: number; height: number },
  scaleMode: "fit" | "fill" | "actual"
): ViewportTransform
```

坐标系统一约定：
- `ViewportBounds.x/y`：Remote Window 内 Guest Viewport 左上角位置。
- `viewportToGuest()` 的输入：相对于 Guest Viewport 左上角的局部坐标；**不再接收 Remote Window 坐标**，避免工具栏偏移被重复扣除。
- `ViewportTransform.offsetX/offsetY`：Guest 图像左上角相对于 Guest Viewport 左上角的偏移。
- `offsetX/offsetY/scale` 是派生值，不是 EngineState 权威数据。

### 9.2 几何公式

- **fit**：等比缩放保证 Guest 完整显示，剩余空间留边；`s = min(Vw/Gw, Vh/Gh)`。
- **fill**：等比放大铺满视口，超出部分裁剪；`s = max(Vw/Gw, Vh/Gh)`。
- **actual**：1:1 不缩放，逻辑像素与视口像素一一对应，超出部分裁剪，首期左上角对齐，不实现滚动；`s = 1`。
- fit / fill 图像居中：`ox = (Vw - Gw·s)/2`，`oy = (Vh - Gh·s)/2`；fill 可能产生负偏移，表示图像超出视口并被裁剪。actual：`ox = 0, oy = 0`。
- 反向转换：`xg = (xv - ox)/s`，`yg = (yv - oy)/s`。

### 9.3 有效区域判断

有效区域以**变换后的 Guest 图像矩形与 Viewport 矩形的交集**为准，边界用半开区间 `0 ≤ x < width`、`0 ≤ y < height`：

- **fit**：留边（黑边）点击拒绝。
- **fill**：视口内被图像覆盖的区域有效，超出 Guest 图像的区域拒绝。
- **actual**：Guest 图像以左上角对齐，图像以外的空白区域拒绝。
- 普通 Pointer Down 不在有效区域则拒绝路由，不进入 Guest Runtime；拖拽捕获期间允许坐标暂时超出有效区域，但不夹取。

### 9.4 数值边界与小数坐标

- Guest 分辨率必须为**正整数**，且在安全整数范围内。
- 计算得到的 `scale` 必须为正数且有限；`offsetX/offsetY` 必须为有限数值；计算结果溢出时拒绝变换。
- `viewportWidth / viewportHeight` 允许有限正小数（来自逻辑布局尺寸，不强制整数）。
- 小数坐标策略：首期保留浮点坐标交给 WM Hit Test，命中判断使用统一的半开区间，不在不同组件中各自 `Math.round()`；未来需要整数像素定位时，再统一定义转换规则。

### 9.5 两层变换组合顺序

```
物理屏幕坐标
  ↓ 第一层 screenToLogical（Studio 适配层 → Host 逻辑坐标）
Host 逻辑画布坐标
  ↓ Host WM 命中判定
Remote 窗口内部坐标
  ↓ 扣除工具栏 / 视口偏移 → ViewportBounds 局部坐标
Remote Viewport 局部坐标
  ↓ 第二层 viewportToGuest
Guest 逻辑坐标
```

第一层负责 Host 画布缩放和居中偏移；第二层负责 Guest 画面缩放和裁剪。两层不可混成一个函数，也不能让第二层变换修改 Host WM 几何。

## 10. 渲染层组件树与命令回传

### 10.1 组件树

```
StudioStage
└─ HostViewport
    └─ HostStage
        ├─ HostDesktop
        ├─ HostWindowLayer
        │   ├─ BrowserWindow
        │   ├─ AIClientWindow
        │   ├─ FileExplorerWindow
        │   └─ RemoteControlWindow
        │       └─ RemoteSessionView
        │           ├─ RemoteToolbar
        │           └─ RemoteViewport
        │               └─ GuestStage
        │                   ├─ GuestDesktop
        │                   ├─ GuestWindowLayer
        │                   └─ GuestTaskbar
        └─ HostTaskbar
```

- 区分三个概念：Host 窗口管理、Guest 桌面渲染、输入路由；不让 GuestStage 既负责显示，又负责会话生命周期和输入路由。
- **GuestStage 是纯渲染层**：不独立维护 Pointer Capture；不绕过 Input Router 直接提交 Guest Pointer/Keyboard 输入；不直接把 Guest 事件送入 Guest Runtime。所有 Guest 输入必须经 HostStage 统一入口 → Runtime Input Router 的 Host 命中、Remote Viewport 几何判定、Guest 坐标转换。
- 现有 `XpStage`（M1 旧单桌面正式舞台）保持禁区，不接入 Remote 视口。

### 10.2 组件复用边界

| 组件 | 复用建议 |
| --- | --- |
| Window Manager | 完全复用同一套纯函数 |
| Desktop Runtime | 完全复用 |
| App Runtime | 完全复用 |
| WindowShell / WindowFrame | 复用逻辑能力，允许主题表现不同 |
| WindowLayer | 复用基础编排逻辑，Host/Guest 独立实例 |
| DesktopIcon | 复用基础能力，视觉按主题区分 |
| Taskbar | 复用交互逻辑，Host/Guest 分别渲染 |
| HostStage / GuestStage | 分开，不强行递归复用整个 Stage |

原则：复用运行时代码，不共享运行时状态；复用基础组件，不强制统一视觉表现。

### 10.3 带上下文的命令回传

```ts
interface ContextCommand {
  context: { kind: "host" } | { kind: "guest"; guestSystemId: string };
  command: AppCommand;
}
```

- Guest Notepad 的命令只被分发到 Guest 对应实例的 Definition.reduce。
- Guest Renderer 不直接拿到整个 EngineState，也不直接修改 `guestSystems`。

### 10.4 PreviewState 多上下文隔离

- PreviewState 与 EngineState 使用**相同的聚合结构形状**，包含独立的 `focusSpace` 和 `pointerCapture`；独立初始化、独立深拷贝。
- 不采用 `previewState.host = engineState.host` 这类浅引用；EngineState 的 Host/Guest 上下文与 PreviewState 的 Host/Guest 副本互不共享可变对象引用。
- 两个 Guest System 之间也不共享 WM 状态、App State 表或 MouseState。
- Preview 与 Engine 可以共享 AppRegistry 中的 Definition，但不能共享 AppInstanceState。
- Preview 的命令归约和 Engine 的 Story 事件归约必须最终进入**相同的纯逻辑 Reducer**；Preview 不能通过调用 Engine 的状态对象实现交互。
- Preview 的初始化、重置、Guest 创建均不得污染 Engine。
- 同一套 Reducer 不代表同一个 State 对象；以上隔离必须落实到测试，不只写在架构说明里。

## 11. 文件落点（复核后定稿 Gate C）

| 位置 | 职责 |
| --- | --- |
| `packages/story-runtime` | EngineState 聚合、Context 路由、Pointer Capture 状态、生命周期协调、target 解析、纯输入归约；纯逻辑坐标模块（Guest Viewport Transform 与边界判定）；确定性布局规则派生 Remote Viewport 边界 |
| `packages/desktop-runtime` | 现有 DesktopState 和桌面基础能力，必要时增加 Context 相关类型出口 |
| `packages/app-runtime` | AppRegistry、Definition、系统级 allowlist |
| `apps/studio/src` | DOM 输入适配、坐标采集、HostStage / GuestStage、RemoteSessionView、输入事件提交；CSS 布局须与 Runtime 确定性规则一致 |

- 协议层：不改现有事件 Schema；Guest 内应用事件先在现有事件类型内扩展，target 走 M3 命名空间；作用域字段留 M4。
- 测试（源码旁置 `*.test.ts` / `*.test.tsx`）：聚合状态隔离、Registry 共享与隔离、生命周期、坐标变换、输入路由、SSR 断言；保留现有 244 测试不删/不跳/不降断言。

## 12. 子阶段拆分（M3.0–M3.5）

| 子阶段 | 内容 | 验收重点 |
| --- | --- | --- |
| M3.0 Multi-System Runtime Foundation | 聚合 EngineState、DesktopContext、GuestSystemState、RemoteSession 引用、统一 Registry 和系统级应用可用性 | **允许通过测试 Fixture 确定性创建 Guest 与 Session 关联**，重点验证多上下文聚合、同一 Registry、命名空间解析和隔离；不要求接入完整 Remote 生命周期 |
| M3.1 Remote Session Lifecycle | 正式接入 Remote App 连接状态与 Session 生命周期；连接成功/失败/断开/重连/Guest 保留和恢复逻辑 | 验证首次创建、失败、断开、重连和恢复；Session 不拥有 Guest 业务状态；Remote App 不成为 Guest Runtime 父级；断开不销毁 Guest；重连恢复原状态；不重复创建 Guest |
| M3.2 Guest Viewport Transform | 第二层坐标变换和视口几何 | fit/fill/actual 语义正确；视口有效区域判断正确；工具栏高度不参与 Guest 换算；两层变换正确组合；视口变化不修改 Guest 逻辑分辨率 |
| M3.3 Pointer Routing | 鼠标命中、空间焦点、点击、双击、右键、拖动和 Pointer Capture | Guest 内操作不改变 Host WM；Host 操作不改变 Guest WM；拖拽跨越视口边界不中断、不串扰；Guest 光标和 Host 光标独立 |
| M3.4 Keyboard Routing | 键盘焦点空间、快捷键路由、文本输入 | Host/Guest 键盘输入隔离；Alt+F4 等快捷键按焦点空间生效；不把 DOM KeyboardEvent 放进 State；输入动作可确定性回放 |
| M3.5 Single Session Integrated Demo | 完整单会话交互演示，串联 Host、Remote Session、Guest、Guest App | Host 可通过 Remote 视口操作 Guest；Guest 应用有独立完整 Story 链路；断开重连保留状态；Electron 实跑无跨空间串扰；相同 Story + 相同 frame 得到相同聚合状态 |

- M3.0 不提前实现 M3.1 职责；也不在 M3.0 顺手把 GuestStage、完整鼠标路由和键盘路由全部做进去，否则失去阶段验收意义。
- 拆分顺序理由：Session 与 Guest 绑定关系稳定后，输入路由才有可靠目标对象；Pointer 与 Keyboard 拆开，因鼠标涉坐标/命中/捕获、键盘依赖焦点空间。

## 13. 验收标准（Gate D，草案）

- 四件套：`pnpm typecheck`、`pnpm lint`、`pnpm test`（244 基线不删不减，新增计入并单独计数）、`pnpm --filter @dss/studio build` 全绿。
- 测试报告口径：Gate D 须分别报告原有测试是否全部保留、新增测试数量、新增测试实际覆盖的功能、总测试数量及通过数量；不能只报一个新总数，以判断旧测试未被悄悄替换。
- 隔离：Host 与 Guest 各自 WM 状态/Apps 表/鼠标/候选条互不污染；两上下文不共享可变对象引用；Definition 可共享、实例状态不共享。
- 路由：命中判定正确；Guest 内开窗/拖动/关窗/点任务栏只改 Guest；Host 操作不触碰 Guest；快捷键按焦点空间路由；Pointer Capture 跨边界不中断。
- 换算：第二层坐标往返一致；有效区域判断与半开区间正确；视口尺寸变化不改变 Guest 逻辑坐标与分辨率。
- 确定性：相同 Story + 相同 frame → 相同聚合状态；State 可 JSON 序列化；无 React state/DOM/定时器/Promise/随机数进入 AppInstanceState；坐标转换纯函数相同输入相同输出；输入动作不依赖 DOM 事件对象；双击不依赖 Reducer 时间间隔；PointerCapture 可序列化；Story 事件不在 Reducer 内生成随机 ID；Guest 初始化数据不依赖当前时间。
- 链路与隔离：Guest 应用一条完整 Story→Renderer 链路；M1/M2 既有测试不删/不跳/不降断言；Electron 实跑不能只用 SSR 测试代替。
- 证据归档：Gate A 梳理、Gate B 复核归档、验收报告、demo 样例；截图留 M5 管线或人工补。

### 13.1 输入路由测试案例（在 A–F 基础上扩充）

- **案例 A：Guest 内拖动**：Guest 内按下 → 拖动 Guest 窗口 → 鼠标移出 Remote 视口 → Guest 窗口继续拖动 → 鼠标释放 → Pointer Capture 清除；整个过程 Host WM 不得变化。
- **案例 B：Remote 工具栏**：点击 Remote 工具栏 → focusSpace = host → Host 按钮执行 → Guest WM 不变化。
- **案例 C：Guest 快捷键**：Guest Notepad activeId = notepad、focusSpace = guest:xp-01、Alt+F4 → 关闭 Guest Notepad → Host Remote 窗口保留。
- **案例 D：点击 Guest 黑边**：点击 fit 模式留边区域 → Guest 坐标无效 → 不向 Guest 分发点击。
- **案例 E：断开后重连**：Guest 打开记事本 → 修改内容 → Remote disconnect → Remote reconnect → Guest 记事本内容保留。
- **案例 F：两个上下文同名窗口**：Host: notepad-1、Guest: notepad-1，分别发送命令 → 各自状态独立变化。
- **扩充 G**：Pointer Capture 建立后，Host 窗口几何变化不会导致输入空间错误切换。
- **扩充 H**：Pointer Up 在 Remote Viewport 外发生，仍释放原 Guest 捕获。
- **扩充 I**：Pointer Cancel 能清理捕获。
- **扩充 J**：Guest 桌面图标拖动不依赖窗口 ID。
- **扩充 K**：Guest 任务栏点击不触发 Host 任务栏。
- **扩充 L**：双击不重复执行普通点击语义；右键只触发一次上下文菜单语义。
- **扩充 M**：无效 Guest 目标不回退到 Host；捕获状态 JSON 序列化后能够完整恢复。
- **扩充 N**：Desktop Icon 捕获目标能正确建立、移动、释放。
- **扩充 O**：一次双击不会执行两次普通启动逻辑。
- **扩充 P**：一次右键不会同时触发 secondary down 和 context-menu 两套菜单逻辑。
- **扩充 Q**：非法 Guest 初始化配置不能产生部分 Guest 或部分 Session 绑定。
- **扩充 R**：Runtime 与 Renderer 使用同一套确定性布局结果；Remote Viewport 布局尺寸变化后，两者派生几何仍一致（验证同一函数结果，而非比较两个手工指定数值）。
- **扩充 S**：旧 Host target 与保留命名空间前缀之间不存在歧义。
- **扩充 T**：连接成功原子性——Guest 初始化配置失败时，Remote App 不得提前进入 connected（返回原 State）。
- **扩充 U**：Session Record key 与其唯一 ID 规则保持一致（无重复 id 字段）。
- **扩充 V**：`desktop` 保留字——Host/Guest 应用实例 ID 不得与桌面级 target 冲突。
- **扩充 W**：双击业务语义——双击不执行两次启动逻辑，普通点击（Pointer Up）不提前执行双击专属行为。
- **扩充 X**：单一输入入口——GuestStage 不得绕过 Runtime Input Router 直接归约输入。
- **扩充 Y**：Cancel 状态清理——Cancel 后不存在残留 Pointer Capture 或未完成交互。
- **扩充 Z**：旧版特殊 target 兼容——旧版 `candidate`、`cursor` 等特殊 target 保持原有解析结果；旧版 App Instance ID 仍解析到 Host；`host:desktop` 与 Guest 桌面级 target 不产生歧义；若旧版 `desktop` 有特殊语义须验证兼容；不存在的 Guest target 不得回退到 Host。

### 13.2 测试分组

| 测试组 | 必须覆盖 |
| --- | --- |
| 聚合状态与所有权 | Host/Guest 独立初始化、不可变归约、序列化；GuestSystem ID 与 Record key 一致性；Session Record key 为唯一 ID（无重复 id 字段）；Session 引用不存在的 Remote App / Guest 时拒绝；同一 Remote App 不得被绑定到两个 Session；Guest 创建失败不留半完成 Session 绑定；connected 与 Guest 绑定原子成功或原子失败；Guest 初始化失败时 Remote App 不提前进入 connected |
| Registry | Definition 共享、App State 隔离、系统级应用可用性 |
| 生命周期 | 首次连接成功显式提供 Guest ID 与初始化配置创建 Guest；首次失败不创建；已绑定重连失败保留绑定；重连成功恢复原状态不重新初始化；重复成功不重复创建；已连接非法再次成功不改状态；Remote App 与 Session 关联不匹配拒绝 |
| 坐标变换 | fit 居中留边/四边边界/黑边拒绝；fill 负偏移/裁剪区域/有效边界；actual 左上对齐/超视口裁剪/图像外拒绝；全部模式坐标往返、零尺寸或非法尺寸拒绝、尺寸变化后 Guest 分辨率不变；分辨率整数与安全整数校验、变换结果有限值校验、浮点坐标半开区间命中 |
| 输入路由 | Host/Guest 命中、焦点空间、Pointer Capture、快捷键；捕获建立/释放/取消；双击/右键唯一语义；无效目标不回退 Host；捕获状态序列化恢复；图标/桌面/任务栏捕获目标；Cancel 后无残留 Capture 或未完成交互；GuestStage 不绕过 Input Router 直接归约输入；双击不重复启动、普通点击不提前执行双击专属 |
| 命名空间 | 旧 Host target 解析不变；`host:` 显式格式正确；Guest ID 与 App Instance ID 分别解析；格式错误 Guest target 拒绝；冒号保留字符处理；同名 Instance ID 不串扰；focusSpace 切换不影响 target 解析结果；桌面级 `host:desktop` / `guest:<id>:desktop` 寻址；`desktop` 保留字，实例 ID 不得占用、不解释为实例；旧版特殊 target（candidate/cursor）保持原有全局语义，不被误判为实例；旧版 target 兼容清单与验收 |
| 渲染与隔离 | GuestStage SSR、Host/Guest 主题作用域、Preview 隔离（独立 focusSpace/pointerCapture、共享 Definition 不共享实例、不污染 Engine）；Runtime 与 Renderer 使用同一套确定性布局函数结果，尺寸变化后几何仍一致；GuestStage 纯渲染、不独立建输入路由 |

## 14. 红线（直接写入 Gate C）

1. 复用同一套 WM / Desktop Runtime / App Runtime；禁止为 Guest 复制一套互不兼容的窗口管理器。
2. Remote Session 只做连接/视口/输入路由，不持有 Guest 业务状态；Remote App 不成为 Guest Runtime 父级。
3. 确定性：状态由事件按整数帧归约；不用随机数/当前时间/异步网络结果；ID 由事件或 Story 预编排数据提供，Reducer 不生成 ID。
4. 不可变归约：reduce 不改原始 state 与嵌套数组；不在 reducer 随机生成 ID。
5. PreviewState 与 EngineState 不共享可变引用；Renderer 只读 State；共享 Definition 不共享实例状态。
6. 不接真实互联网/AI API/磁盘/远程协议；不引第三方运行时/依赖/测试库。
7. 不改 M1/M2.2.0 已冻结契约：Remote 四态状态机与六命令语义保留；事件作用域 Schema 正式改造留 M4。
8. 渲染层不承担运行时职责：组件只展示与交互入口，状态变更交对应 Runtime；捕获状态只存 Runtime，Studio 不另存一份；DOM 布局对象不进入 EngineState。
9. 旧结构兼容集中在入口适配层，不向 Runtime/Renderer 扩散双结构分支。
10. 原子归约：连接成功归约要么整体成功（App connected + Guest 创建/恢复 + Session 绑定），要么整体拒绝，不留半完成状态。
11. 坐标语义统一：Runtime 输入动作坐标为 Host 逻辑画布坐标；不混用 DOM 物理坐标、Host 逻辑坐标、Viewport 局部坐标。

## 15. 待甲方拍板的呈现取舍（留空占位，技术不代决）

> 沿用 M2.2.5 清单（会话名/示例消息/按钮文案/圆角透明度阴影/图标风格/品牌色商标/壁纸路径/Browser 与 File Explorer 文案/Remote 设备与按钮文案/XP 图标名与 IM 名称等）；M3 新增：

- Guest XP 内应用种类与示例内容（首期挂哪些 XP 风格应用；系统级 allowlist 具体清单）。
- Guest 桌面分辨率（默认固定 XP 配置取值）与默认 Remote 视口缩放模式。
- 会话与设备命名文案、连接状态与错误提示措辞。

## 16. 风险与遗留

- **多会话扩展**：M3 单会话；`remoteSessions`/`guestSystems` 表结构预留，不实现并发切换。
- **事件作用域 Schema**：`system/session/guest` 作用域字段正式改造留 M4；M3 内部 target 命名空间解决寻址。
- **本地预览态逐帧跟随**：沿用 M2 边界，预览态不逐帧跟随剧情；demo 初始事件 frame 0 规避，不算修复。
- **actual 模式滚动**：1:1 超出区域的滚动/裁剪首期可占位，不实现虚拟滚动。
- **视觉素材版权**：壁纸/图标/QQ 皮肤/头像/表情分发授权需单独确认；M3 不随工程发布受限素材。
- **人工复核项**：真实双击启动行为、跨空间拖拽边界、键盘快捷键在确定性回放中的表达、React 实际布局与 Runtime 派生几何一致性，自动化覆盖后仍需人工实跑核对。
