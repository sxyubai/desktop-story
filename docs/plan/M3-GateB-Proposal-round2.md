# M3 Gate B 架构方案征询 round2（发出稿）

## 背景与本轮诉求

承接上一轮（round1）复核：你裁定「方案方向正确、核心架构可以成立，有条件通过、允许进入方案修订」，并列出十条必须落实到修订版的内容。本轮按你的裁定重写**完整** Gate B 方案（不是修改摘要），请检查修订后的状态结构、生命周期、输入路由和事件寻址是否互相一致，再决定是否正式冻结方案。本轮仍只做架构方案评审，**不进入编码**；收口后才定 Gate C 任务书。

## round1 十条修订的落实位置（供逐项核对）

1. EngineState 统一聚合迁移、不保留两套并行正式 Runtime —— 见 §4.4 聚合结构、§4.5 迁移路线与入口适配层兼容。
2. WM activeId 为桌面内活动窗口权威、focusSpace 为全局键盘输入空间，不采 keyboardFocus 独立字段 —— 见 §4.1、§4.4、§8.3。
3. 单份 AppRegistry 共享 Definition、App State 按上下文隔离 + 系统级 allowlist —— 见 §5。
4. disconnect 保留 Guest 绑定关系和 Guest 状态 —— 见 §6.1 生命周期表、§6.2 销毁策略。
5. Remote App 连接状态继续权威，Session 不重复 status/scaleMode —— 见 §4.3。
6. 第二层变换纯函数派生、越界点击拒绝不简单夹取 —— 见 §9.1、§9.3。
7. Pointer Capture + 标准化输入动作模型 —— 见 §8.4、§8.5。
8. M3 临时 Guest target 命名空间，M4 再正式改 Schema —— 见 §7。
9. PreviewState 独立多上下文深拷贝 —— 见 §10.4。
10. 子阶段调整为 M3.0–M3.5 —— 见 §12。

## 请重点复核

- 状态结构是否自洽：DesktopContext / GuestSystemState / RemoteSessionState / EngineState / FocusSpace 字段归属与单一权威是否清晰。
- 生命周期与所有权是否一致：Session 只存引用、Guest 由 Engine 归约层创建、disconnect 保留、重连恢复。
- 输入路由是否闭环：三层结构、焦点空间切换、Pointer Capture 释放时机、标准化动作与确定性回放。
- 事件寻址是否可靠：target 命名空间解析、兼容旧 Host target、不存在实例的拒绝规则。
- 坐标换算是否正确：fit/fill/actual 公式、有效区域半开区间、工具栏不参与换算、两层变换顺序与 Guest 分辨率保持。
- 测试与隔离红线是否覆盖既有 244 基线。

硬约束（不可突破）：复用同一套 WM/Desktop/App Runtime，禁止复制两套 WM；Session 不持 Guest 业务态；State 可序列化；不用随机数/时间/异步网络；不引第三方运行时/依赖/测试库；不接真实外部；事件作用域 Schema 正式改造留 M4；正式 XP 视觉 Token 留 M2.3。

以下为完整方案草案。

---

# M3 实施方案（Gate B round2 修订稿，待 GPT 复核冻结）

> 阶段：M3「Remote Session + App Runtime」— Gate B 架构方案设计与评审，**不直接编码**。
> 状态：基于 Gate B round1「有条件通过」裁定修订的完整方案；待 GPT round2 复核通过后才冻结为 Gate C 任务书。
> 输入：M2.2.5 收口结论（M2.2 正式关闭）；现状梳理 `M3-GateA-current-state.md`；round1 复核收口 `M3-GateB-Proposal-round1-close.md`；M1 已验收契约；ROADMAP 第六/七/八节。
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
- **可复用纯逻辑**：
  - WM：`packages/window-manager/state.ts`，`open/close/focus/minimize/maximize/restore/move/resize` + 六条不变量校验；纯函数、不可变、无 React/时间/随机数。
  - Desktop Runtime：`packages/desktop-runtime`，`DesktopState { windows: WindowManagerState, desktop: { icons } }`，`initDesktopState` 静态布局迁移。
  - App Runtime：`packages/app-runtime`，`AppDefinition` 三方法；`AppRegistry` 类实例（内部 Map，非模块单例）；`AppInstanceState`。
  - Story Runtime：`packages/story-runtime/reducer.ts`，现 `EngineState { desktop, apps, candidate, mouse }`，`initialState / getStateAtFrame / applyEvent / validateStory`。
  - 第一层坐标变换：`apps/studio/src/core/canvasTransform.ts`，Host 逻辑画布 1920×1080 ↔ 容器，`screenToLogical/logicalToScreen` 往返配对。
  - Remote 连接状态机：`packages/app-runtime/.../remote-control`，四态 + 六命令；归约不触发网络、不持 Guest 状态。
- **现状缺口**：EngineState/PreviewState 均为单桌面；事件 target 无作用域；mouse/candidate 全局单份；Registry 在 main.tsx 单份；Stage 按主题二选一，无嵌套 Guest Stage；Remote 视口只渲染静态占位，无事件监听与第二层换算。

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
- 确定性：状态由事件按整数帧归约；不用随机数/当前时间/异步网络结果；ID 由事件或单调序号提供。

## 4. 状态结构（round2 定稿候选）

### 4.1 DesktopContext：Host 与 Guest 同形状

```ts
interface MouseState { x: number; y: number }

interface DesktopContext {
  desktop: DesktopState;            // 现有 DesktopState（WM 状态 + 图标），形状不改
  apps: Record<string, AppInstanceState>;
  mouse: MouseState;                // 各自桌面的光标坐标
  candidate: CandidateState;         // 候选条随上下文隔离；Guest 首期保留空状态
}
```

- 桌面内部活动窗口权威来源是 WM `windows.activeId`；**不**在 DesktopContext 增设独立 `keyboardFocus` 窗口 ID，避免 activeId 与 keyboardFocus 不一致时无法判定谁接收键盘输入。
- `candidate` 随上下文隔离：Host/Guest 不共享 CandidateState 对象；当前焦点空间决定候选状态作用范围；未实现的 Guest 候选功能保持初始空状态。M3 不实现输入法系统。

### 4.2 GuestSystemState

```ts
interface GuestSystemState {
  id: string;                       // 与 guestSystems Record key 一致，单一权威来源
  osType: "windows-xp";
  resolution: { width: number; height: number };  // Guest 自身属性，不随连接窗口尺寸改变
  context: DesktopContext;
}
```

- `resolution` 属于 Guest System，不属于 Remote Session；Guest 逻辑分辨率在窗口最大化/还原/拖动/改尺寸时保持不变，变化的只能是视口变换结果。

### 4.3 RemoteSessionState：只存连接关系与路由引用

```ts
type FocusSpace = { kind: "host" } | { kind: "guest"; guestSystemId: string };

interface RemoteSessionState {
  id: string;
  remoteAppInstanceId: string;       // 关联 Host 上的 Remote App 实例
  guestSystemId: string | null;      // 引用 Guest；不存 Guest 业务态
}
```

- **不**在 Session 重复保存 Remote App 已有的 `connectionStatus`、`viewport.scaleMode`、`placeholderSceneId`，避免两份权威状态导致 Renderer 显示与输入路由不一致。
- Session 是否 connected 读关联 Remote App State；视口缩放模式也由 Remote App State 提供。这样不需要修改 M2.2.0 已冻结的 Remote State 契约。
- 视口几何（偏移/缩放/分辨率）由纯函数派生，不作为 Session 持久化字段（见 4.6）。

### 4.4 聚合 EngineState

```ts
interface EngineState {
  host: DesktopContext;
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;           // 全局键盘输入所属空间
}
```

### 4.5 迁移路线与 M1 兼容

- **路线**：新增聚合结构，把旧 EngineState 的单桌面内容整体迁移为 `host`；**不保留**新旧两套并行的正式 EngineState 归约路径。
- M1 已有纯函数、Definition 契约、Story 样例与回归测试全部保留。
- 新增一个明确的状态迁移/初始化适配函数，将旧单桌面初始化数据转换成 `EngineState.host`。
- 旧结构兼容**集中在入口适配层**；不在每个 Renderer/Reducer/组件中反复写 `if ("host" in state) { 新结构 } else { 旧结构 }` 双分支。
- M3 之后正式运行统一使用聚合 EngineState。

## 5. Registry 上下文模型

- **单份 AppRegistry**：Host 与 Guest 共用同一个 AppRegistry 实例；各 DesktopContext 拥有独立的 AppInstanceState 表。Registry 注册的是 AppDefinition，不是运行中的应用实例。
- 不建立两份 Registry：避免同一 Definition 重复注册、Preview 与 Story Runtime 使用不同注册上下文、应用版本/Schema/Renderer 映射不一致、同一 Definition 行为因注册位置不同而差异。
- 应用可用性不靠复制 Registry：在 Runtime 或应用启动入口增加**系统级 allowlist**（Host 可启动：AI Client / Browser / File Explorer / Remote Control；Guest 可启动：Notepad / Guest IM / Guest Browser）。
- Guest 应用 Definition 仍使用统一 AppDefinition 契约，代码目录可分组 `app-runtime/definitions/{shared,host,guest}/`，这只是组织方式，不是三套不同 Runtime。
- M1 旧定义复用逐个检查主题依赖与状态假设：
  - Notepad：可复用，前提是 Renderer 支持主题化。
  - Chat：可作为 Guest IM 的基础逻辑参考，但不直接认定为历史 QQ 的完整实现。
  - LogTable：不是 XP 桌面首期必需应用，不为复用而放进 Guest。

## 6. 会话生命周期与所有权

### 6.1 推荐生命周期

| 阶段 | Session | Guest |
| --- | --- | --- |
| 初始 | disconnected，无绑定 | 不存在 |
| connect | connecting | 不创建 |
| succeeded | connected，绑定 Guest ID | 创建或恢复 |
| failed | connection-error | 不创建新 Guest |
| disconnect | disconnected，**保留 Guest ID** | 保留原状态 |
| reconnect | connecting，保留原 Guest ID | 保留原状态 |
| succeeded | connected，重新确认绑定 | 恢复原状态 |

- 断开连接**不等于**销毁 Guest，也不等于解除 Session 与 Guest 的逻辑绑定。disconnect 若同时清空 `guestSystemId`，又希望 Guest 状态保留供重连恢复，就会失去明确的恢复关联。
- 目标场景：Host 远程连接 XP → Guest 打开记事本并输入内容 → Remote 断开 → Host 再次连接 → XP 记事本仍保留原来的内容和窗口位置。

### 6.2 谁创建、谁销毁 Guest

- **创建**：由 Engine 聚合归约层负责；不让 Remote App Reducer 创建 Guest，也不让 RemoteControlRenderer 在连接成功时创建 Guest。归约过程：`remote-session.connected` → Engine Reducer → 检查 guestSystemId → Guest 不存在则按确定性初始化函数创建、存在则恢复既有 → Session 记录 guestSystemId → Session 进入 connected。
- 初始化纯函数：`createInitialGuestSystem(guestSystemId, osType, resolution): GuestSystemState`；初始桌面图标、初始窗口和 App State 必须确定性生成。
- **销毁**：M3 首期不实现动态销毁。Guest 生命周期与 Story Project / Engine 生命周期一致：disconnect 不销毁；Remote 窗口关闭不销毁；Session 重连恢复；Project/Engine 重置整体重建；未来显式删除 Guest 再设计独立生命周期事件。不把 Remote 窗口关闭等同于 Guest 关机。

### 6.3 所有权边界（写入 Gate C）

- Session 不得持有 Guest 桌面状态/窗口列表/AppRegistry；Remote App 不得成为 Guest Runtime 父级。
- Guest 内开窗/拖动/关窗/点任务栏只改 Guest 状态，不向外冒泡；Host 操作不触碰 Guest 状态。

## 7. 事件寻址（M3 临时 target 命名空间）

现有 `StoryEvent.target: string` 是单维字符串；Host 与 Guest 可能存在同名实例 ID（如两侧都有 `notepad-1`），Runtime 必须能区分目标。M3 在不修改 M4 预定事件作用域 Schema 的前提下，使用**确定性 target 命名空间约定**过渡：

- `host:<instanceId>`，例：`host:ai1`
- `guest:<guestSystemId>:<instanceId>`，例：`guest:xp-01:notepad-1`、`guest:xp-01:im-1`

要求：
1. Host 旧 target 兼容规则保留。
2. Guest target 必须包含 Guest ID。
3. Runtime 内部统一解析 target → 上下文 + 实例；不允许依靠当前 focusSpace 猜测 Story Event 目标。
4. Guest 不存在或实例不存在时，按明确的校验/拒绝规则处理（安全拒绝，不假装成功）。
5. M4 再正式把系统作用域、Session 作用域和 Guest 作用域纳入 Schema；本命名空间只是 M3 内部过渡方案，不是 M4 最终协议。

## 8. 输入路由

### 8.1 三层结构

| 层 | 职责 |
| --- | --- |
| 第一层 DOM / Renderer 输入适配 | 接收浏览器鼠标和键盘事件，转换成标准化、可序列化输入动作；不把 DOM MouseEvent/KeyboardEvent 对象放进 EngineState |
| 第二层 Input Router（独立纯逻辑模块） | 命中判定、焦点空间、Remote 视口识别、Pointer Capture、输入目标选择 |
| 第三层 Runtime Reducer | 只接收标准化输入动作，调用对应 DesktopContext 的 WM / App Definition 纯函数 |

- Renderer 不得直接修改 Host 或 Guest State；也不要把 DOM 事件对象直接放进 EngineState。
- Input Router 不必强制实现成 React 组件，可以是独立纯逻辑模块，由 HostStage 调用，分 Host Input Handler / Guest Input Handler。

### 8.2 职责划分

| 模块 | 职责 |
| --- | --- |
| HostStage | 提供 Host 逻辑画布输入入口 |
| Host WM Hit Test | 判断 Host 顶层窗口 |
| RemoteSessionView | 提供 Remote 工具栏、视口等布局几何 |
| Input Router | 决定事件属于 Host 还是 Guest |
| GuestStage | 展示 Guest 状态、提交 Guest 输入动作 |
| Runtime Reducer | 执行确定性归约 |

Remote 工具栏属于 Host 应用空间；Remote 画面区才是 Guest 输入空间。

### 8.3 焦点空间切换

- 点击 Host 桌面 → `focusSpace = host`
- 点击 Host 普通应用窗口 → `focusSpace = host`
- 点击 Remote 工具栏 → `focusSpace = host`
- 点击 Remote 画面区 → `focusSpace = guest:<guestSystemId>`
- 点击 Guest 内部窗口 → `focusSpace = guest:<guestSystemId>`

键盘输入始终只发往 focusSpace 对应上下文。例：`Host.activeId = remote-control`、`Guest.activeId = notepad`、`focusSpace = guest:xp-01` 时按下 Alt+F4 → Guest WM close(notepad)，**绝对不能**触发 Host 的 Remote Control 窗口关闭。

### 8.4 Pointer Capture（指针捕获 / 拖拽空间锁定）

只在每次鼠标移动时重新判断空间会导致跨视口边界串扰：鼠标在 XP 内按下拖窗 → 拖出 Remote 视口 → 下一次 Move 命中 Host 桌面 → 输入切到 Host → XP 拖窗中断甚至错误拖动 Host 窗。必须用 Pointer Capture：

- Pointer Down：命中一次，确定输入空间。
- Pointer Move：存在 Pointer Capture 时，始终交给按下时锁定的空间。
- Pointer Up：交给捕获空间，然后释放捕获。
- 没有捕获时，才重新执行正常命中判定。

```ts
interface PointerCapture {
  kind: "host" | "guest";
  guestSystemId?: string;
  targetWindowId: string | null;
}
```

- 捕获状态可序列化；M3 单鼠标场景，不提前实现多指针系统。
- 拖拽捕获期间允许坐标暂时超出 Guest 屏幕边界。

### 8.5 标准化输入动作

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
  | { type: "pointer-context-menu"; x: number; y: number };
```

- KeyboardEvent 本身不能进入 State；`preventDefault()` 可由 UI 适配层执行，但实际窗口关闭、快捷键、文本修改必须由 Runtime 归约决定。
- IME 输入法组合输入首期不完整实现，标准化文本输入作为单独动作。
- 双击不用 `Date.now()` 判断，也不在 Reducer 内计算两次点击间隔；双击表达为明确语义动作 `pointer-double-click`。右键为明确动作 `pointer-down`（button `secondary`）或 `pointer-context-menu`。预览模式由浏览器 click count 转换成双击动作；剧情回放时 Story 直接记录双击语义事件。相同 Story、相同帧、相同事件序列始终得到相同状态。

## 9. 第二层坐标变换

### 9.1 变换是纯函数派生值，不进权威 State

```ts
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

- `offsetX/offsetY/scale` 随 Remote 窗口尺寸、工具栏高度、视口可用空间、Guest 分辨率变化，是派生值，不是 EngineState 权威数据。

### 9.2 缩放模式几何语义

- **fit**：等比缩放保证 Guest 完整显示，剩余空间留边；`s = min(Vw/Gw, Vh/Gh)`。
- **fill**：等比放大铺满视口，超出部分裁剪；`s = max(Vw/Gw, Vh/Gh)`。
- **actual**：1:1 不缩放，逻辑像素与视口像素一一对应，超出部分裁剪，首期左上角对齐，不实现滚动；`s = 1`。

### 9.3 有效区域判断（不简单夹取）

公式 `xg = (xh - ox)/s`、`yg = (yh - oy)/s` 正确，但**不能**把所有越界坐标直接夹取到 Guest 屏幕边缘：fit 模式居中留边时点击黑边，简单夹取会把点击转换成 Guest 左侧边缘坐标，错误触发 Guest 图标。正确做法：

1. 先反算 Guest 逻辑坐标。
2. 判断该点是否位于 Guest 画面有效区域。
3. 普通 Pointer Down 不在有效区域则**拒绝路由**，不进入 Guest Runtime。
4. 只有有效区域内的坐标才进入 Guest Runtime。
5. 边界用半开区间判断：`0 ≤ x < width`、`0 ≤ y < height`。
6. 拖拽捕获期间允许坐标暂时超出 Guest 屏幕边界。

### 9.4 工具栏高度不参与 Guest 换算

Remote 窗口结构：`Title Bar → Toolbar → Guest Viewport`。Guest 变换只使用最后的 Guest Viewport 可用宽高，不能把整个 Remote 窗口尺寸直接当成 Guest 视口尺寸。布局提供：

```ts
interface ViewportBounds { x: number; y: number; width: number; height: number }
```

其中 `x/y` 是 Remote 窗口内部逻辑坐标。

### 9.5 两层变换组合顺序

```
物理屏幕坐标
  ↓ 第一层 screenToLogical
Host 逻辑画布坐标
  ↓ Host WM 命中判定
Remote 窗口内部坐标
  ↓ 扣除工具栏 / 视口偏移
Remote Viewport 局部坐标
  ↓ 第二层 viewportToGuest
Guest 逻辑坐标
```

- 第一层负责 Host 画布缩放和居中偏移；第二层负责 Guest 画面缩放和裁剪。两层不可混成一个函数，也不能让第二层变换修改 Host WM 几何。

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

- PreviewState 与 EngineState 使用**相同的聚合结构形状**，但独立初始化、独立深拷贝。
- 不采用 `previewState.host = engineState.host` 这类浅引用；EngineState 的 Host/Guest 上下文与 PreviewState 的 Host/Guest 副本互不共享可变对象引用。
- 两个 Guest System 之间也不共享 WM 状态、App State 表或 MouseState。

## 11. 文件落点（复核后定稿 Gate C）

> 建议落点，待 GPT round2 复核确认后再建。

- **纯逻辑（packages/）**：
  - `story-runtime`：聚合 EngineState、DesktopContext、GuestSystemState、RemoteSession 引用、focusSpace 状态；上下文归约、会话生命周期协调、Input Router 判定纯函数（可测部分抽出）；target 命名空间解析。
  - `desktop-runtime`：`DesktopContext` 形状承载（`DesktopState` 本身不改）。
  - 新增纯函数模块：Guest 视口第二层坐标变换（参照 `canvasTransform.ts` 范式）；`createInitialGuestSystem` 确定性初始化。
  - `app-runtime`：系统级 allowlist 判定；Definition 目录分组。
- **渲染层（apps/studio/src）**：`GuestStage / GuestDesktop / GuestWindowLayer / GuestTaskbar`；Input Router 模块；RemoteSessionView 内 Guest 挂载区；带上下文命令通道适配。
- **协议层**：不改现有事件 Schema；Guest 内应用事件先在现有事件类型内扩展，target 走 M3 命名空间；作用域字段留 M4。
- **测试（源码旁置 `*.test.ts` / `*.test.tsx`）**：聚合状态隔离、Registry 共享与隔离、生命周期、坐标变换、输入路由、SSR 断言；保留现有 244 测试不删/不跳/不降断言。

## 12. 子阶段拆分（M3.0–M3.5）

| 子阶段 | 内容 | 验收重点 |
| --- | --- | --- |
| M3.0 Multi-System Runtime Foundation | 聚合 EngineState、DesktopContext、GuestSystemState、RemoteSession 引用、统一 Registry 和系统级应用可用性 | Host/Guest 两个上下文独立初始化；同一套 WM/Desktop/App Runtime；Guest 可独立创建窗口和 App State；Preview 多上下文隔离；Story target M3 命名空间解析 |
| M3.1 Remote Session Lifecycle | 连接成功/失败/断开/重连/Guest 保留和恢复逻辑 | Session 不拥有 Guest 业务状态；Remote App 不成为 Guest Runtime 父级；断开不销毁 Guest；重连恢复 Guest 原有状态；不重复创建 Guest |
| M3.2 Guest Viewport Transform | 第二层坐标变换和视口几何 | fit/fill/actual 语义正确；视口有效区域判断正确；工具栏高度不参与 Guest 换算；Host 画布变换与 Guest 视口变换正确组合；视口变化不修改 Guest 逻辑分辨率 |
| M3.3 Pointer Routing | 鼠标命中、空间焦点、点击、双击、右键、拖动和 Pointer Capture | Guest 内操作不改变 Host WM；Host 操作不改变 Guest WM；拖拽跨越视口边界不中断、不串扰；Guest 光标和 Host 光标独立 |
| M3.4 Keyboard Routing | 键盘焦点空间、快捷键路由、文本输入 | Host/Guest 键盘输入隔离；Alt+F4 等快捷键按焦点空间生效；不把 DOM KeyboardEvent 放进 State；输入动作可确定性回放 |
| M3.5 Single Session Integrated Demo | 完整单会话交互演示，串联 Host、Remote Session、Guest、Guest App | Host 可通过 Remote 视口操作 Guest；Guest 应用有独立完整 Story 链路；断开重连保留状态；Electron 实跑无跨空间串扰；相同 Story + 相同 frame 得到相同聚合状态 |

拆分顺序理由：Session 与 Guest 绑定关系稳定后，输入路由才有可靠目标对象；Pointer Routing 与 Keyboard Routing 拆开，因为鼠标有坐标/命中/捕获问题，键盘依赖焦点空间，两者正确性边界不同。

## 13. 验收标准（Gate D，草案）

- 四件套：`pnpm typecheck`、`pnpm lint`、`pnpm test`（244 基线不删不减，新增计入并单独计数）、`pnpm --filter @dss/studio build` 全绿。
- 隔离：Host 与 Guest 各自 WM 状态/Apps 表/鼠标/候选条互不污染；两上下文不共享可变对象引用；Definition 可共享、实例状态不共享。
- 路由：命中判定正确；Guest 内开窗/拖动/关窗/点任务栏只改 Guest；Host 操作不触碰 Guest；快捷键按焦点空间路由；Pointer Capture 跨边界不中断。
- 换算：第二层坐标往返一致；有效区域判断与半开区间正确；视口尺寸变化不改变 Guest 逻辑坐标与分辨率。
- 确定性：相同 Story + 相同 frame → 相同聚合状态；State 可 JSON 序列化；无 React state/DOM/定时器/Promise/随机数进入 AppInstanceState；坐标转换纯函数相同输入相同输出；输入动作不依赖 DOM 事件对象；双击不依赖 Reducer 时间间隔；Pointer Capture 可序列化；Story 事件不在 Reducer 内生成随机 ID；Guest 初始化数据不依赖当前时间。
- 链路与隔离：Guest 应用一条完整 Story→Renderer 链路；M1/M2 既有测试不删/不跳/不降断言。
- 证据归档：Gate A 梳理、Gate B 复核归档、验收报告、demo 样例；截图留 M5 管线或人工补。

### 13.1 必须新增的输入路由测试案例

- **案例 A：Guest 内拖动**：Guest 内按下 → 开始拖动 Guest 窗口 → 鼠标移出 Remote 视口 → Guest 窗口继续拖动 → 鼠标释放 → Pointer Capture 清除；整个过程 Host WM 不得变化。
- **案例 B：Remote 工具栏**：点击 Remote 工具栏 → focusSpace = host → Host 按钮执行 → Guest WM 不变化。
- **案例 C：Guest 快捷键**：Guest Notepad activeId = notepad、focusSpace = guest:xp-01、Alt+F4 → 关闭 Guest Notepad → Host Remote 窗口保留。
- **案例 D：点击 Guest 黑边**：点击 fit 模式留边区域 → Guest 坐标无效 → 不向 Guest 分发点击。
- **案例 E：断开后重连**：Guest 打开记事本 → 修改内容 → Remote disconnect → Remote reconnect → Guest 记事本内容保留。
- **案例 F：两个上下文同名窗口**：Host: notepad-1、Guest: notepad-1，分别发送命令 → 各自状态独立变化。

### 13.2 测试分组

| 测试组 | 必须覆盖 |
| --- | --- |
| 聚合状态 | Host/Guest 独立初始化、不可变归约、序列化 |
| Registry | Definition 共享、App State 隔离、系统级应用可用性 |
| 生命周期 | connect、succeeded、failed、disconnect、reconnect |
| 坐标变换 | fit/fill/actual、偏移、边界、视口尺寸变化 |
| 输入路由 | Host/Guest 命中、焦点空间、Pointer Capture、快捷键 |
| 渲染与隔离 | GuestStage SSR、Host/Guest 主题作用域、Preview 隔离 |

## 14. 红线（直接写入 Gate C）

1. 复用同一套 WM / Desktop Runtime / App Runtime；禁止为 Guest 复制一套互不兼容的窗口管理器。
2. Remote Session 只做连接/视口/输入路由，不持有 Guest 业务状态；Remote App 不成为 Guest Runtime 父级。
3. 确定性：状态由事件按整数帧归约；不用随机数/当前时间/异步网络结果；ID 由事件或单调序号提供。
4. 不可变归约：reduce 不改原始 state 与嵌套数组；不在 reducer 随机生成 ID。
5. PreviewState 与 EngineState 不共享可变引用；Renderer 只读 State。
6. 不接真实互联网/AI API/磁盘/远程协议；不引第三方运行时/依赖/测试库。
7. 不改 M1/M2.2.0 已冻结契约：Remote 四态状态机与六命令语义保留；事件作用域 Schema 正式改造留 M4。
8. 渲染层不承担运行时职责：组件只展示与交互入口，状态变更交对应 Runtime。
9. 旧结构兼容集中在入口适配层，不向 Runtime/Renderer 扩散双结构分支。

## 15. 待甲方拍板的呈现取舍（留空占位，技术不代决）

> 沿用 M2.2.5 清单（会话名/示例消息/按钮文案/圆角透明度阴影/图标风格/品牌色商标/壁纸路径/Browser 与 File Explorer 文案/Remote 设备与按钮文案/XP 图标名与 IM 名称等）；M3 新增：

- Guest XP 内应用种类与示例内容（首期挂哪些 XP 风格应用；系统级 allowlist 具体清单）。
- Guest 桌面分辨率与默认 Remote 视口缩放模式。
- 会话与设备命名文案、连接状态与错误提示措辞。

## 16. 风险与遗留

- **多会话扩展**：M3 单会话；`remoteSessions`/`guestSystems` 表结构预留，不实现并发切换。
- **事件作用域 Schema**：`system/session/guest` 作用域字段正式改造留 M4；M3 内部 target 命名空间解决寻址。
- **本地预览态逐帧跟随**：沿用 M2 边界，预览态不逐帧跟随剧情；demo 初始事件 frame 0 规避，不算修复。
- **actual 模式滚动**：1:1 超出区域的滚动/裁剪首期可占位，不实现虚拟滚动。
- **视觉素材版权**：壁纸/图标/QQ 皮肤/头像/表情分发授权需单独确认；M3 不随工程发布受限素材。
- **人工复核项**：真实双击启动行为、跨空间拖拽边界、键盘快捷键在确定性回放中的表达，自动化覆盖后仍需人工实跑核对。
