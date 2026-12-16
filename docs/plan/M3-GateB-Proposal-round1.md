# M3 Gate B 架构方案征询 round1（发出稿）

## 背景与本轮诉求

我们在开发「程序化桌面剧情视频引擎」：Host Win11 桌面 + 内嵌 Guest XP，由 Story JSON 按整数帧驱动、确定性渲染 MP4。角色分工：你是策划/经理做技术判断，执行体负责落档/编码/测试/交付；甲方只在呈现取舍上拍板。

阶段进度：M1 核心运行时、M2 双系统视觉基础已全部收口并经你复核通过（当前基线 15 文件 / 244 passed）。你上一轮 close 裁定「M2.2.5 通过，M2.2 正式关闭，下一步进入 M3 Gate B 架构方案评审；本轮没有必须追加的修复任务」，并划定 M3 五个核心问题与架构原则。

本轮诉求：进入 M3「Remote Session + App Runtime」Gate B 方案评审。**本轮只做架构方案设计与评审，不直接编码**；方案经你复核收口后再定 Gate C 任务书。

请重点从以下角度复核草案：
1. 多系统聚合状态结构（Host/Guest 各持独立 DesktopContext；Session↔Guest 引用与所有权）是否正确、可扩展、可序列化。
2. Registry 上下文模型：定义共享、实例状态隔离的边界；Host/Guest 是否共用单份 AppRegistry。
3. 会话生命周期：connect/succeeded/failed/disconnect 各阶段 Guest 上下文的创建/保留/重置/销毁时序与所有权。
4. 输入路由分层：命中判定、焦点空间、鼠标/键盘/双击/右键路由；如何避免跨空间串扰；键盘事件如何进入纯逻辑归约。
5. 第二层坐标换算：视口局部→Guest 逻辑坐标的变换结构、fit/fill/actual 语义、边界夹取、与第一层 Host 画布变换的组合。
6. 渲染层分层组件树与状态下发/命令回传通道；Renderer 复用范围；预览态多上下文隔离。
7. 测试策略与确定性、不可变归约、状态隔离红线。

硬约束（不可突破）：复用同一套 WM/Desktop Runtime/App Runtime，禁止为 Guest 复制一套不兼容 WM；Session 不持有 Guest 业务状态，Remote App 不成为 Guest Runtime 父级；State 只含可序列化纯数据；不用随机数/当前时间/异步网络；不引第三方运行时/依赖/测试库；不接真实互联网/AI API/磁盘/远程协议；事件作用域 Schema 正式改造留 M4；正式 XP 视觉 Token 留 M2.3。

以下是现状梳理要点与方案草案，草案中标注「待裁定」处即请你给出明确建议裁定的点。

---

# M3 实施方案（Gate B 方案征询稿，待 GPT 复核）

> 阶段：M3「Remote Session + App Runtime」— Gate B（架构方案设计与评审，**不直接编码**）。
> 状态：草案，待 GPT Gate B 复核后再定 Gate C 任务书；本稿所有结构命名/字段/子阶段拆分均为待裁定建议。
> 输入：M2.2.5 收口结论（`M2.2.5-gpt-impl-review-round1-close.md`，M2.2 正式关闭）；现状梳理 `M3-GateA-current-state.md`；M1 已验收契约；ROADMAP 第六/七/八节状态结构、复用隔离原则、输入路由与坐标换算。
> **本轮边界：只改方案文档；不改主工程源码、不装依赖、不建业务组件、不动 M1/M2.2.0 已冻结契约。**

## 1. 目标与范围

### 1.1 本阶段做成

在 M2 已建成的 Win11 Host 桌面 + 四现代应用 + Remote 窗内 XP 静态占位之上，把「两台电脑真正独立运行和交互」从视觉闭环推进到**运行时闭环**：

- 建立多系统聚合状态：Host 桌面上下文与至少一个 Guest（XP）桌面上下文各自持有独立 WM 状态、独立 App 状态表、独立鼠标/键盘焦点/候选条。
- 建立 Remote Session 与 Guest System 的引用与所有权边界：Session 只记录连接关系、视口与输入路由，不持有 Guest 业务状态。
- 打通 Host→Guest 输入路由：命中判定、焦点空间、鼠标/键盘/双击/右键统一路由，两套光标与焦点互不串扰。
- 建立第二层坐标换算：Host 视口局部坐标 → Guest 逻辑坐标（缩放、偏移、夹取、分辨率），变换集中处理。
- 单会话完整闭环：一个 Remote 会话连接到一个 Guest，可在 Guest 内开窗/拖动/点击/切换，状态只改 Guest，不冒泡到 Host。

### 1.2 明确不做（越界即暂停）

- 多会话并发与切换（ROADMAP 已定：M3 先完成单会话完整输入转发，多会话作为后续扩展）。
- 真实 RDP/VNC/远程协议、设备发现、真实网络往返、真实远程桌面传输；不接真实互联网/AI API/磁盘。
- 事件作用域（system / session / guest）Schema 的正式改造：属 M4；M3 方案可提结构预留，不改现有 `StoryEvent.target` 单维字符串语义。
- M2.3 正式 XP Luna Blue 视觉 Token、QQ 2005–2006 面板精修；M3 Guest 先用现有基础 ThemeSpec / 占位结构。
- M4 双系统剧情时间轴编排、M5 确定性视频渲染管线。
- 不引入大型 UI 组件库、新运行时框架、新测试库（沿用 `react-dom/server` SSR 断言范式）。

### 1.3 State 硬性约束（沿用 M2.2 红线）

Guest 与 Host 的 State 全部为**可序列化、可确定性归约的纯数据**；不得放入 React 组件状态、DOM 引用、定时器、异步 Promise、随机数或系统时间。`AppState` 只含可序列化数据；Renderer 只读 State；预览与 EngineState 不共享可变引用；Definition 可共享、实例状态不共享。

## 2. 现状基线（Gate A 已逐文件核对，未改动）

- 测试基线：15 文件 / **244 passed**（previewState 46、renderers 44、win11.demo 6、m22-apps 20，其余基线不变）；M3 评审不动基线。
- **可复用纯逻辑**：
  - WM：`packages/window-manager/state.ts`，`open/close/focus/minimize/maximize/restore/move/resize` + 六条不变量校验；纯函数、不可变、无 React/时间/随机数。
  - Desktop Runtime：`packages/desktop-runtime`，`DesktopState { windows: WindowManagerState, desktop: { icons } }`，`initDesktopState` 静态布局迁移。
  - App Runtime：`packages/app-runtime`，`AppDefinition` 三方法；`AppRegistry` 类实例（内部 Map，非模块单例，可多份）；`AppInstanceState`。
  - Story Runtime：`packages/story-runtime/reducer.ts`，`EngineState { desktop, apps, candidate, mouse }`，`initialState / getStateAtFrame / applyEvent / validateStory`。
  - 第一层坐标变换：`apps/studio/src/core/canvasTransform.ts`，Host 逻辑画布 1920×1080 ↔ 容器，`screenToLogical/logicalToScreen` 往返配对。
  - Remote 连接状态机：`packages/app-runtime/.../remote-control`，四态 + 六命令；归约不触发网络、不持 Guest 状态。
- **现状缺口**：EngineState/PreviewState 均为单桌面；事件 target 无作用域；mouse/candidate 全局单份；Registry 在 main.tsx 单份；Stage 按主题二选一，无嵌套 Guest Stage；Remote 视口只渲染静态占位，无事件监听与第二层换算。

## 3. 待裁定架构草案

> 以下为执行体基于现状与 ROADMAP 示意提出的草案；每条标注「待 GPT 裁定」的取舍点。复核结论可能调整结构、命名与归属，Gate C 任务书以复核收口为准。

### 3.1 多系统状态结构

**草案：把「一个桌面上下文」抽成可复用形状，Host 与 Guest 复用同一形状。**

```ts
// 一个桌面上下文（Host / Guest 同形状，复用现有 DesktopState 与 AppInstanceState）
interface DesktopContext {
  desktop: DesktopState;            // 现有 DesktopState（WM 状态 + 图标）
  apps: Record<instanceId, AppInstanceState>;
  mouse: { x: number; y: number };  // 各自桌面的光标坐标
  keyboardFocus: string | null;     // 桌面内焦点窗口/实例 id
  candidate: CandidateState;        // 候选条归各自桌面，不再全局单份
}

interface GuestSystemState {
  osType: "windows-xp";
  context: DesktopContext;
}

interface RemoteSessionState {
  id: string;
  status: RemoteConnectionStatus;   // 沿用现有四态
  guestSystemId: string | null;     // 关联 Guest；Session 只存引用，不存 Guest 业务态
  device: { name: string; id: string };
  errorMessage: string | null;
  viewport: {
    scaleMode: "fit" | "fill" | "actual";
    guestResolution: { width: number; height: number };
    // 第二层变换几何（由视口尺寸与 Guest 分辨率派生；不存 Guest 业务态）
    offsetX: number; offsetY: number; scale: number;
  };
}

// 聚合引擎状态（M3 目标形状，草案）
interface EngineState {
  host: DesktopContext;
  guestSystems: Record<guestSystemId, GuestSystemState>;
  remoteSessions: Record<sessionId, RemoteSessionState>;
}
```

**待裁定：**
1. 现有 `EngineState { desktop, apps, candidate, mouse }` 是 M1/M2 冻结形状。M3 是**在其上演进为聚合结构**，还是**新增聚合层、把旧形状整体作为 `host` 子上下文**（保留旧归约路径供 M1 样例回归）？两种迁移路线的风险与兼容取舍。
2. `keyboardFocus` 与现有 `WM activeId` 的关系：焦点窗口权威来源是 WM `activeId`，`keyboardFocus` 是否还需要独立字段，还是直接派生自 WM。
3. `candidate` 是否随桌面上下文隔离；首期 Guest 不做输入法候选条时，Guest 上下文是否保留该字段占位。
4. Guest 分辨率取值（现状 `windows-xp` 基础 ThemeSpec 为 1280×720）；是否作为 GuestSystemState 固定配置，还是由视口 `guestResolution` 派生。

### 3.2 Registry 上下文模型

**草案：AppDefinition 定义共享；实例状态隔离。**

- 同一套 Definition 注册一次，Host 与 Guest 经 Registry 取定义；各 DesktopContext 持独立 `apps` 表，实例状态互不共享。
- 现状 main.tsx 为单份 `AppRegistry`；草案倾向**单份 Registry 提供定义**，上下文隔离落在各 DesktopContext 的 apps 表，而非为 Host/Guest 各建一份 Registry。

**待裁定：**
1. Host / Guest 共用同一 `AppRegistry` 实例，还是各持一份注册上下文（定义可共享、注册上下文独立）？两种做法对「Guest 内置 XP 风格应用（聊天/记事本等）注册」的影响。
2. Guest 侧应用定义与 Host 现代应用定义是否放在同一包、同一注册集合，还是按系统分区登记。
3. 现有 M1 旧定义（chat/notepad/logtable）在 Guest 上下文的复用范围。

### 3.3 会话生命周期与所有权

**草案：引擎聚合层拥有 GuestSystemState；Remote Session 只存 `guestSystemId` 引用。**

| 阶段 | 归约动作（草案） |
| --- | --- |
| connect（disconnected/error→connecting） | 不创建 Guest 业务上下文；Session 进入 connecting，落设备信息 |
| succeeded（connecting→connected） | 绑定 `guestSystemId`；创建或恢复对应 GuestSystemState 上下文 |
| failed（connecting→connection-error） | 不建 Guest 上下文；落 `errorMessage` |
| disconnect（connected/error→disconnected） | Session 解绑引用；GuestSystemState 保留与否见下 |

**待裁定：**
1. disconnect 后 Guest 实例状态：**保留供重连恢复**（建议），还是**重置**；回收时机（会话结束事件 / 关窗）由谁触发。
2. GuestSystemState 的创建/销毁时序：由 succeeded 事件协调，还是由独立 Guest 生命周期事件驱动。
3. 所有权边界：明确 Session 不得持有 Guest 桌面状态/窗口列表/AppRegistry；Remote App 不得成为 Guest Runtime 父级。
4. 单会话落地边界：M3 只建一个 Session、一个 Guest；`remoteSessions` 表结构是否按多会话预留字段。

### 3.4 输入路由分层与焦点空间

**草案：交互入口 → Stage 路由层 → 按空间写入对应 DesktopContext；Renderer 不直接改状态。**

- **命中判定**：事件先判定落点空间——Host 桌面 / Host 应用窗 / Remote 工具栏 / Remote 画面区 / Guest 内。落在 Remote 画面区路由到 Guest；落在 Remote 工具栏/窗外/Host 桌面/Host 应用留 Host。
- **焦点空间**：`focusSpace: { kind: "host" } | { kind: "guest"; guestSystemId }`；键盘快捷键（如 Alt+F4）按当前焦点空间路由，不跨空间触发。
- **事件类型**：鼠标移动、点击、双击、右键、拖拽、键盘输入统一走同一套路由；两套光标坐标、两套焦点各自独立。
- **串扰红线**：XP 内拖窗不移动外层远程窗；XP 内 Alt+F4 不关闭 Host/Electron；Guest 任务栏点击不影响 Host 任务栏；Host 光标位置与 Guest 光标位置不混为一谈。

**待裁定：**
1. 命中判定放哪一层（Stage 路由层 / RemoteSessionView / GuestStage）；视口内「画面区 vs 工具栏」的几何边界由哪个组件提供。
2. 焦点空间状态存哪（聚合 EngineState / 各 DesktopContext / 路由层临时态）；预览态与剧情态如何分别维护。
3. 键盘事件如何进入纯逻辑归约（不依赖真实 DOM 事件时序、不引入真实键盘监听时序依赖）；双击/右键在确定性回放中的表达。
4. 拖拽跨空间边界时的判定（按下空间锁定 vs 实时命中）。

### 3.5 第二层坐标换算

**草案：新增纯函数模块，集中处理「视口局部 → Guest 逻辑」，与第一层 Host 画布变换组合。**

- 输入：Remote 视口局部坐标 `(xh, yh)`、画面区偏移 `(ox, oy)`、缩放 `s`、Guest 分辨率 `(Wg, Hg)`、`scaleMode`。
- 换算：`xg = (xh - ox) / s`，`yg = (yh - oy) / s`；夹取到 `[0, Wg)` / `[0, Hg)` 后交给 Guest WM/应用。
- 缩放语义（草案，待裁定）：
  - `fit`：等比完整显示 Guest 画面，不足区域留边/黑边；
  - `fill`：等比铺满视口，超出部分裁剪；
  - `actual`：1:1 不缩放，超出滚动/裁剪（首期可先做视觉占位，不实现滚动）。
- 变换纯函数、无 DOM/时间/随机数；与 `canvasTransform` 第一层变换组合；提供往返一致性与边界夹取测试。

**待裁定：**
1. 第二层变换字段结构（偏移/缩放/分辨率放在 Session viewport 派生值，还是纯函数每次由视口尺寸计算）。
2. fit/fill/actual 三种模式的几何口径与裁剪/留边表现。
3. Guest 画面被缩放居中时，画面区在 Remote 窗内的布局（工具栏占用高度后剩余区域如何参与换算）。
4. 分辨率变化（窗口缩放/最大化）时换算重算口径，逻辑坐标不被视口尺寸改变。

### 3.6 渲染层分层组件树

**草案：在现有 Host 分层内嵌套 GuestStage，复用共同原语。**

```
Stage
└─ HostViewport
   └─ HostStage（host DesktopContext）
      ├─ HostDesktop
      ├─ HostWindowLayer
      │   └─ RemoteControlRenderer / RemoteSessionView
      │       └─ GuestStage（guest DesktopContext，仅 connected 且绑定 guestSystemId）
      │           ├─ GuestDesktop
      │           └─ GuestWindowLayer
      └─ HostTaskbar
```

- GuestStage 复用现有 WM/Desktop 纯函数与共同窗口原语；Host/Guest 差异通过主题 Token 与控件层表达，**不复制第二套 WM**。
- Guest 内命令经路由层写入 guest context，不冒泡到 host；Remote 工具栏命令仍走 Host 侧 Remote 应用状态。
- 现有 `XpStage`（M1 旧单桌面正式舞台）保持禁区，不接入 Remote 视口。

**待裁定：**
1. GuestStage 与 HostStage 抽取共享原语的边界（WindowShell / 窗口层 / 桌面图标层哪些可复用，哪些按系统分叉）。
2. 状态下发与命令回传通道：Guest 内交互命令如何经 RemoteSessionView 路由层到达 guest context；Renderer 守卫与注册表适配是否按系统分区。
3. 预览态（PreviewState）如何扩展为多上下文隔离副本，避免 Host/Guest 预览状态共享可变引用。

## 4. 两条路径边界（沿用 M2.2）

### 4.1 本地预览路径（Studio 交互）

Host 桌面图标/窗内操作 → 路由层判定空间 → 对应 DesktopContext 的 WM / Preview 命令归约；预览态独立深拷贝副本，不回写剧情快照。

### 4.2 剧情驱动路径（确定性回放）

Story JSON → Schema 校验 → Story Runtime 聚合归约 → 各 DesktopContext 的 AppInstance State → Definition.reduce → Renderer。相同 Story + 相同 frame → 相同聚合状态。

### 4.3 隔离红线

- 两条路径复用相同 Definition / State / Renderer。
- 预览交互处理器不得写入 EngineState；窗口生命周期归 WM；应用内容状态归 Definition；Renderer 只读 State。
- Host 操作不触碰 Guest 状态；Guest 操作不冒泡到 Host。

## 5. 文件落点（草案，复核后定稿 Gate C）

> 以下为建议落点，待 GPT 复核与子阶段拆分确认后再建。

- **纯逻辑（packages/）**：
  - `story-runtime`：聚合状态结构、上下文归约、会话生命周期协调、输入路由判定纯函数（可测部分抽出）。
  - `desktop-runtime`：`DesktopContext` 形状抽取（或保持 `DesktopState` 不变、聚合在 runtime 层）。
  - 新增纯函数模块：Guest 视口第二层坐标换算（参照 `canvasTransform.ts` 范式）。
- **渲染层（apps/studio/src）**：`GuestStage / GuestDesktop / GuestWindowLayer`；路由层组件；RemoteSessionView 内 Guest 挂载区。
- **协议层**：原则上不改现有事件 Schema；如需 Guest 内应用事件，先在现有事件类型内扩展，作用域字段留 M4。
- **测试（源码旁置 `*.test.ts` / `*.test.tsx`）**：聚合状态隔离、会话生命周期、路由判定、第二层换算往返与夹取、不可变归约、SSR 断言；保留现有 244 测试不删/不跳/不降断言。

## 6. 子阶段拆分建议（待 GPT 裁定）

| 建议子阶段 | 内容 | 验收重点 |
| --- | --- | --- |
| M3.0 聚合状态骨架 | 多上下文状态结构 + Registry/上下文隔离 + 单 Guest 静态挂载渲染 | Host/Guest 状态互不串扰；双上下文独立 WM/Apps；无输入转发；SSR 与隔离测试通过 |
| M3.1 第二层坐标换算 | 视口局部 → Guest 逻辑坐标；fit/fill/actual 口径；夹取 | 变换纯函数往返一致；边界夹取；最大化/还原重算口径 |
| M3.2 输入路由 | 命中判定 + 焦点空间 + 鼠标路由 | 落点空间正确；Guest 内点击/拖动只改 Guest；串扰回归 |
| M3.3 键盘/双击/右键 | 键盘快捷键按焦点空间路由；双击/右键事件归约 | 不跨空间触发；两套焦点/光标独立 |
| M3.4 单会话完整演示 | Host↔Guest 可交互、状态隔离、确定性回放核对 | Electron 实跑串扰核对；相同帧状态确定；完整链路测试 |

**拆分原则（GPT 建议口径）**：先把状态结构与上下文隔离定下来并跑通双上下文挂载，再补换算与路由，避免在未定型的状态结构上叠加交互。

## 7. 验收标准（Gate D，草案）

- 四件套：`pnpm typecheck`、`pnpm lint`、`pnpm test`（244 基线不删不减，新增计入）、`pnpm --filter @dss/studio build` 全绿。
- 隔离：Host 与 Guest 各自 WM 状态/Apps 表/光标/焦点/候选条互不污染；两上下文不共享可变对象引用；Definition 可共享、实例状态不共享。
- 路由：命中判定正确；Guest 内开窗/拖动/关窗/点任务栏只改 Guest；Host 操作不触碰 Guest；快捷键按焦点空间路由。
- 换算：第二层坐标往返一致；夹取边界正确；视口尺寸变化不改变 Guest 逻辑坐标。
- 确定性：相同 Story + 相同 frame → 相同聚合状态；State 可序列化；无 React state/DOM/定时器/Promise/随机数进入 AppInstanceState。
- 链路与隔离：Guest 应用一条完整 Story→Renderer 链路；M1/M2 既有测试不删/不跳/不降断言。
- 证据归档：Gate A 梳理、Gate B 复核归档、验收报告、demo 样例；截图留 M5 管线或人工补。

## 8. 红线（直接写入 Gate C）

1. 复用同一套 WM / Desktop Runtime / App Runtime；**禁止为 Guest 复制一套互不兼容的窗口管理器**。
2. Remote Session 只做连接/视口/输入路由，不持有 Guest 业务状态；Remote App 不成为 Guest Runtime 父级。
3. 确定性：状态由事件按整数帧归约；不用随机数/当前时间/异步网络结果；ID 由事件或单调序号提供。
4. 不可变归约：reduce 不改原始 state 与嵌套数组；不在 reducer 随机生成 ID。
5. PreviewState 与 EngineState 不共享可变引用；Renderer 只读 State。
6. 不接真实互联网/AI API/磁盘/远程协议；不引第三方运行时/依赖/测试库。
7. 不改 M1/M2.2.0 已冻结契约：Remote 四态状态机与六命令语义保留；事件作用域 Schema 正式改造留 M4。
8. 渲染层不承担运行时职责：组件只展示与交互入口，状态变更交对应 Runtime。

## 9. 待甲方拍板的呈现取舍（留空占位，技术不代决）

> 沿用 M2.2.5 清单（会话名/示例消息/按钮文案/圆角透明度阴影/图标风格/品牌色商标/壁纸路径/Browser 与 File Explorer 文案/Remote 设备与按钮文案/XP 图标名与 IM 名称等）；M3 新增：

- Guest XP 内应用种类与示例内容（首期挂哪些 XP 风格应用）。
- Guest 桌面分辨率与默认 Remote 视口缩放模式。
- 会话与设备命名文案、连接状态与错误提示措辞。

## 10. 风险与遗留

- **多会话扩展**：M3 单会话；`remoteSessions`/`guestSystems` 表结构预留，不实现并发切换。
- **事件作用域 Schema**：`system/session/guest` 作用域字段正式改造留 M4；M3 内部路由先在运行时层解决寻址。
- **本地预览态逐帧跟随**：沿用 M2 边界，预览态不逐帧跟随剧情；demo 初始事件 frame 0 规避，不算修复。
- **actual 模式滚动**：1:1 超出区域的滚动/裁剪首期可占位，不实现虚拟滚动。
- **视觉素材版权**：壁纸/图标/QQ 皮肤/头像/表情分发授权需单独确认；M3 不随工程发布受限素材。
- **人工复核项**：真实双击启动行为、跨空间拖拽边界、键盘快捷键在确定性回放中的表达，自动化覆盖后仍需人工实跑核对。
