# M3 Gate B 方案征询 round1 — GPT 复核收口（close 稿）

> 复核日期：2026-12-16。会话：免费版 ChatGPT，接续会话「查看视频链接 (6)」，URL https://chatgpt.com/c/6b21e3b8-8a9c-83e9-b76-8440206274a3。
> 发出稿：M3-GateB-Proposal-round1.md；方案草案：M3-GateB-Proposal.md。以下为 GPT 回复原文，执行体未改写。

---

M3 Gate B 架构方案征询 round1：技术评审
有条件通过
允许进入方案修订

总体判断：方案方向正确，核心架构可以成立，但目前还不适合直接冻结为 Gate B 最终方案。

这份草案已经正确抓住了 M3 的核心：不是再造一套 XP 桌面，而是把 M1 已有的桌面运行时从单上下文扩展为多上下文，并让 Remote Session 成为 Host 与 Guest 之间的连接、视口和输入路由边界。

不过，我发现了几个必须在 Gate B 收口前解决的问题：
1. EngineState 的迁移方式必须明确，不能让新旧两套状态结构长期并存。
2. RemoteSessionState 不应重复保存 Remote App 已经拥有的连接状态和缩放状态。
3. disconnect 后保留 Guest 时，Session 与 Guest 的引用关系不能同时被清空。
4. keyboardFocus、WM activeId 和全局焦点空间必须分清权威来源。
5. 第二层坐标变换不能简单地把越界坐标夹到屏幕边缘，否则会产生错误点击。
6. 现有单维 StoryEvent.target 必须有 M3 可执行的 Guest 寻址策略，不能完全留待 M4 才解决。
7. 输入路由必须设计确定性的拖拽捕获机制，否则跨越 Remote 视口边界时会出现串扰。
这些都不意味着需要推翻草案。我的建议是：保留整体方向，修正状态所有权、事件寻址、输入路由和坐标变换四个关键部分，再进入 Gate B 最终版。

下面逐项裁定。
一、先确定 M3 的核心架构原则
我建议将 M3 的核心抽象明确为：

一个 Engine，多个 DesktopContext，若干 RemoteSession 引用关系。
M3 目标架构
EngineState
Host DesktopContext

Host WM / Desktop / Apps / Mouse / Candidate

Guest Systems
Guest XP DesktopContext

独立 WM / Desktop / Apps / Mouse / Candidate


Remote Sessions

Session ID → Guest ID、关联的 Remote App 实例、视口路由

Input Routing / Focus Space

决定输入当前属于 Host 还是哪个 Guest


示意结构，不代表最终 TypeScript 字段已经冻结。

三个重要所有权：
对象	所有权
Host DesktopContext	Engine
Guest DesktopContext	Engine
RemoteSession	Engine
Remote Session 只引用 Guest，不拥有 Guest 的窗口、应用或桌面状态。

Remote App 依然只是 Host 上的普通应用。它的 Renderer 可以显示 GuestStage，但不能因此成为 Guest Runtime 的父级。

这条原则必须进入 M3 Gate C 任务书。
二、3.1 多系统状态结构
方向通过，结构需要修订
1. EngineState 应该如何演进？
这里我明确选择第二条路线：

新增聚合结构，把旧 EngineState 的单桌面内容整体迁移为 Host DesktopContext。

不建议保留两套并行的 EngineState 归约路径。

理由：
- M1 的 EngineState 是单桌面时代的核心状态。
- M3 的目标是多系统统一归约。
- 如果保留旧 EngineState 和新 AggregateEngineState 两套正式状态，后续 Story Runtime、Preview、Renderer、M4 事件作用域都会出现双重适配。
- M5 渲染时也必须知道当前使用哪一种状态结构，长期维护成本更高。
推荐的概念结构：
interface DesktopContext {
  desktop: DesktopState;
  apps: Record<string, AppInstanceState>;
  mouse: MouseState;
  candidate: CandidateState;
}

interface GuestSystemState {
  id: string;
  osType: "windows-xp";
  resolution: {
    width: number;
    height: number;
  };
  context: DesktopContext;
}

interface EngineState {
  host: DesktopContext;
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;
}


这里有两个补充：
- GuestSystemState.id 与 Record key 应保持一致，或者只保留一种权威来源，避免两者不一致。
- resolution 应属于 Guest System，而不是 Remote Session。Guest 的逻辑分辨率是 Guest 自身属性，不应因为连接窗口改变大小而改变。
DesktopState 本身不需要改变，继续复用现有 WM + 桌面图标结构。
2. M1 兼容如何处理？
不能因为 M3 新结构而破坏 M1。

建议：
- 保留 M1 已有纯函数和 Definition 契约。
- 保留 M1 的 Story 样例和回归测试。
- 新增一个明确的状态迁移或初始化适配函数，将旧单桌面初始化数据转换成 EngineState.host。
- M3 之后正式运行统一使用聚合 EngineState。
不要在每个 Renderer、Reducer、组件中反复写：
if ("host" in state) {
  // 新结构
} else {
  // 旧结构
}


这种兼容逻辑会让新架构一直背负旧结构。

旧结构兼容应集中在入口适配层，而不是扩散到整个 Runtime。
3. keyboardFocus 是否单独存储？
需要修正
我不建议在每个 DesktopContext 中再增加一个独立的 keyboardFocus 窗口 ID。

现有 WM 已经有：
windows.activeId


它就是当前桌面内部的活动窗口权威来源。

如果再增加 keyboardFocus，就会出现：
WM activeId = notepad
keyboardFocus = browser


两个字段不一致时，究竟哪个接收键盘输入？

建议：
- 桌面内部活动窗口：由 WM activeId 决定。
- 当前键盘输入所属空间：由 EngineState 的 focusSpace 决定。
例如：
type FocusSpace =
  | { kind: "host" }
  | { kind: "guest"; guestSystemId: string };


这样就能表达：
Host WM activeId = remote-control
Guest WM activeId = notepad

focusSpace = guest:xp-01


键盘输入交给 Guest 的 notepad，而不是交给 Host 的 Remote Control。

点击 Host 工具栏时，焦点空间切回 Host；点击 Guest 画面内部时，焦点空间切到对应 Guest。
4. candidate 是否随上下文隔离？
建议保留在 DesktopContext
候选条是输入上下文相关状态，不能在 Host 和 Guest 之间共享。

即使 M3 首期 Guest 不做正式输入法候选条，也建议保留 candidate 字段，以保持 DesktopContext 形状统一。

但不要因此在 M3 实现输入法系统。

只要求：
- Host 和 Guest 不共享 CandidateState 对象。
- 当前焦点空间决定候选状态的作用范围。
- 未实现的 Guest 候选功能保持初始空状态。
三、3.2 Registry 上下文模型
建议共用单份 AppRegistry
这里我的裁定是：

Host 和 Guest 共用同一个 AppRegistry 实例，但各自的 DesktopContext 拥有独立的 AppInstanceState 表。

原因是 AppRegistry 注册的是 AppDefinition，不是运行中的应用实例。
AppRegistry
├── AI Client Definition
├── Browser Definition
├── File Explorer Definition
├── Remote Control Definition
├── Notepad Definition
└── Guest IM Definition


运行时：
Host DesktopContext
└── apps
    ├── ai1
    ├── br1
    ├── fe1
    └── rc1

Guest DesktopContext
└── apps
    ├── guest-notepad-1
    └── guest-im-1


两个上下文共享 Definition，但不共享 State。
为什么不建立两份 Registry？
两份 Registry 容易产生以下问题：
- 同一 Definition 在两个 Registry 中重复注册。
- Preview 和 Story Runtime 可能使用不同的注册上下文。
- 应用版本、Schema 和 Renderer 映射容易不一致。
- 同一个 AppDefinition 的行为可能因为注册位置不同而产生差异。
如果未来不同系统需要不同的应用可用性，不要靠复制 Registry 解决。

可以在 Runtime 或应用启动入口增加系统级 allowlist：
Host 可启动：
AI Client / Browser / File Explorer / Remote Control

Guest 可启动：
Notepad / Guest IM / Guest Browser


这属于应用可用性策略，不改变 AppRegistry 的定义共享机制。
Guest 应用 Definition 放在哪里？
建议仍然使用统一 AppDefinition 契约。

可以按目录分组：
app-runtime/
├── definitions/
│   ├── shared/
│   ├── host/
│   └── guest/


这只是代码组织方式，不是三套不同 Runtime。

M1 的 chat/notepad/logtable 是否复用，要逐个检查其 Definition 的主题依赖和状态假设。

我的建议：
- Notepad：可以复用，前提是 Renderer 支持主题化。
- Chat：可以作为 Guest IM 的基础逻辑参考，但不应直接认定它就是历史 QQ 的完整实现。
- LogTable：不是 XP 桌面首期必需应用，不需要为了复用而放进 Guest。
不要为了证明 Runtime 复用，强行让所有旧应用都在 Guest 中运行。
四、3.3 Remote Session 与 Guest 生命周期
必须修正生命周期草案
这是目前草案中最需要明确的地方。

原方案写的是：
disconnect：Session 解绑引用；GuestSystemState 保留与否见下。

但如果断开时解绑 guestSystemId，同时又希望 Guest 状态保留供重连恢复，那么系统就失去了明确的恢复关联。

我建议采用：

断开连接不等于销毁 Guest，也不等于解除 Session 与 Guest 的逻辑绑定。
1. 推荐生命周期
阶段	Session	Guest
初始	disconnected，无绑定	不存在
connect	connecting	不创建
succeeded	connected，绑定 Guest ID	创建或恢复
failed	connection-error	不创建新 Guest
disconnect	disconnected，保留 Guest ID	保留原状态
reconnect	connecting，保留原 Guest ID	保留原状态
succeeded	connected，重新确认绑定	恢复原状态
这样可以实现一个符合剧情需求的场景：
1. Host 远程连接 XP。
2. Guest 中打开记事本并输入内容。
3. Remote 断开。
4. Host 再次连接。
5. XP 记事本仍然保留原来的内容和窗口位置。
这才是一个有意义的远程会话运行时。
2. 谁创建 Guest？
建议由 Engine 聚合归约层负责。

不要让 Remote App Reducer 创建 Guest，也不要让 RemoteControlRenderer 在连接成功时创建 Guest。

例如，概念上的归约过程：
remote-session.connected
        ↓
Engine Reducer
        ↓
检查 guestSystemId
        ↓
Guest 不存在？
   ├── 是：按确定性初始化函数创建 GuestSystemState
   └── 否：恢复既有 GuestSystemState
        ↓
Session 记录 guestSystemId
        ↓
Session 进入 connected


创建 Guest 的初始化函数应是纯函数：
createInitialGuestSystem(
  guestSystemId,
  osType,
  resolution
): GuestSystemState


初始桌面图标、初始窗口和 App State 都必须确定性生成。
3. Guest 什么时候销毁？
M3 首期不实现动态销毁。

Guest 的生命周期建议与 Story Project / Engine 生命周期一致：
- disconnect：不销毁。
- Remote 窗口关闭：不销毁。
- Session 重连：恢复。
- Project/Engine 重置：整体重建。
- 未来显式删除 Guest：再设计独立生命周期事件。
不要把 Remote 窗口关闭等同于 Guest 关机。
4. Session 与 Remote App 的状态重复问题
这里还有一个需要解决的结构问题。

现有 M2.2 Remote App 已经拥有：
- connectionStatus
- viewport.scaleMode
- viewport.placeholderSceneId
如果 M3 的 RemoteSessionState 再保存一份 status 和 scaleMode，就出现两份权威状态。

例如：
Remote App: connected
Remote Session: disconnected


这会直接导致 Renderer 显示和输入路由不一致。

我的建议：

不要在 RemoteSessionState 中重复保存 Remote App 已有的状态。

建议 M3 的 Session 只保存真正属于连接关系和路由的信息：
interface RemoteSessionState {
  id: string;
  remoteAppInstanceId: string;
  guestSystemId: string | null;
}


至于 Session 是否 connected，读取关联 Remote App 的连接状态；或者在未来明确设计统一的聚合事件，让两个状态在一次归约中原子更新。

考虑到 M2.2.0 已经冻结，我更倾向第一种：Remote App State 继续作为连接状态的权威来源，Session 负责关联。

视口缩放模式也继续由 Remote App State 提供。Guest 分辨率归 Guest System；视口几何由纯函数派生。

这样不需要修改 M2.2.0 Remote State 契约。
五、3.4 输入路由：这是 M3 最重要的运行时工作
必须补充完整路由设计
你当前的输入路由方向正确，但还缺少一个决定性机制：

Pointer Capture（指针捕获 / 拖拽空间锁定）。

如果只在每次鼠标移动时重新判断鼠标位于 Host 还是 Guest，就会产生严重问题。

例如：
1. 鼠标在 XP 内按下，开始拖动 XP 窗口。
2. 鼠标拖出 Remote 视口。
3. 下一次 MouseMove 命中 Host 桌面。
4. 输入从 Guest 切换到了 Host。
5. XP 窗口拖动中断，甚至错误地拖动了 Host 窗口。
这是必须防止的。
1. 输入路由分层
我建议拆成三层：
第一层：DOM / Renderer 输入适配

接收浏览器鼠标和键盘事件，将其转换成标准化、可序列化输入动作。

第二层：Input Router

负责命中判定、焦点空间、Remote 视口识别、Pointer Capture、输入目标选择。

第三层：Runtime Reducer

只接收标准化输入动作，调用对应 DesktopContext 的 WM / App Definition 纯函数。

Renderer 不得直接修改 Host 或 Guest State。

也不要把 DOM MouseEvent、KeyboardEvent 对象直接放进 EngineState。
2. 命中判定放在哪？
建议由独立的纯逻辑 Input Router 负责。

不要把完整的路由规则放进 GuestStage，也不要让 RemoteSessionView 自己直接修改 Guest。

职责划分：
模块	职责
HostStage	提供 Host 逻辑画布输入入口
Host WM Hit Test	判断 Host 顶层窗口
RemoteSessionView	提供 Remote 工具栏、视口等布局几何
Input Router	决定事件属于 Host 还是 Guest
GuestStage	展示 Guest 状态、提交 Guest 输入动作
Runtime Reducer	执行确定性归约
注意：Remote 工具栏属于 Host 应用空间；Remote 画面区才是 Guest 输入空间。
3. 焦点空间如何变化？
建议：
点击 Host 桌面
    → focusSpace = host

点击 Host 普通应用窗口
    → focusSpace = host

点击 Remote 工具栏
    → focusSpace = host

点击 Remote 画面区
    → focusSpace = guest:<guestSystemId>

点击 Guest 内部窗口
    → focusSpace = guest:<guestSystemId>


键盘输入始终只发往 focusSpace 对应上下文。

例如：
Host.activeId = remote-control
Guest.activeId = notepad
focusSpace = guest:xp-01

按下 Alt+F4
    ↓
Guest WM close(notepad)


绝对不能触发 Host 的 Remote Control 窗口关闭。
4. Pointer Capture：按下空间锁定
建议明确以下规则：
- Pointer Down：命中一次，确定输入空间。
- Pointer Move：如果存在 Pointer Capture，始终交给按下时锁定的空间。
- Pointer Up：交给捕获空间，然后释放捕获。
- 没有捕获时，才重新执行正常命中判定。
概念状态：
interface PointerCapture {
  kind: "host" | "guest";
  guestSystemId?: string;
  targetWindowId: string | null;
}


实际结构可以更完整，但必须保持可序列化。

对于 M3 单鼠标场景，不需要提前实现多指针系统。
5. 键盘事件如何进入纯逻辑归约？
建议 Renderer 适配层把真实 DOM 输入转换为标准化动作：
type KeyboardInput =
  | {
      type: "key-down";
      key: string;
      modifiers: string[];
    }
  | {
      type: "key-up";
      key: string;
      modifiers: string[];
    }
  | {
      type: "text-input";
      text: string;
    };


随后由 Router 根据 focusSpace 确定目标 DesktopContext，再进入对应的纯逻辑处理。

这里有两个限制：
- KeyboardEvent 本身不能进入 State。
- preventDefault() 可以由 UI 适配层执行，但实际窗口关闭、快捷键、文本修改必须由 Runtime 归约决定。
另外，IME 输入法组合输入不必在 M3 首期完整实现，可以先将标准化文本输入作为单独动作。
6. 双击和右键如何确定性表达？
不要用 Date.now() 判断双击，也不要在 Reducer 内计算两次点击间隔。

建议将双击表达为明确的语义动作：
{
  type: "pointer-double-click",
  button: "primary",
  x: 120,
  y: 80
}


右键也应当是明确的输入动作：
{
  type: "pointer-down",
  button: "secondary",
  x: 120,
  y: 80
}


预览模式可以由浏览器的 click count 转换成双击动作；剧情回放时，Story 直接记录双击语义事件。

这样才能保证：

相同 Story、相同帧、相同事件序列，始终得到相同状态。
六、3.5 第二层坐标变换
核心公式正确，边界处理必须修订
你提出的公式正确：
\[
x_g = \frac{x_v-o_x}{s}
\]

\[
y_g = \frac{y_v-o_y}{s}
\]

但有一个关键问题：

不要把所有越界坐标直接夹取到 Guest 屏幕边缘。

假设 Guest 画面在 fit 模式下居中显示，左右各有一段黑边。

如果用户点击黑边，简单夹取就会把点击转换成 Guest 左侧边缘坐标，导致黑边点击错误地触发 Guest 图标。

正确做法是：
1. 先反算 Guest 逻辑坐标。
2. 判断这个点是否位于 Guest 画面有效区域。
3. 普通 Pointer Down 不在有效区域则拒绝路由。
4. 只有有效区域内的坐标才进入 Guest Runtime。
5. 对边界进行半开区间判断：0 <= x < width、0 <= y < height。
拖拽捕获期间则允许坐标暂时超出 Guest 屏幕边界，因为拖拽操作可能需要在窗口边缘继续进行。
1. 第二层变换应当是纯函数派生值
不建议把 offsetX / offsetY / scale 作为 RemoteSessionState 持久化字段。

它们会随着：
- Remote 窗口尺寸变化；
- 工具栏高度变化；
- Remote 视口可用空间变化；
- Guest 分辨率变化；
而变化。

建议：
interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  guestWidth: number;
  guestHeight: number;
}


由纯函数计算：
calculateViewportTransform(
  viewportWidth,
  viewportHeight,
  guestResolution,
  scaleMode
)


它的结果是派生值，不是 EngineState 的权威数据。
2. fit / fill / actual 几何语义
推荐明确为：
fit：完整显示
us.ktcplay.com


等比缩放，保证 Guest 完整显示，剩余空间留边。
\[
s=\min(V_w/G_w,\;V_h/G_h)
\]


fill：铺满裁剪
stackoverflow.com


等比放大铺满视口，超出部分裁剪。
\[
s=\max(V_w/G_w,\;V_h/G_h)
\]


actual：1:1
math.stackexchange.com


逻辑像素与视口像素一一对应，超出部分裁剪。首期左上角对齐即可，不实现滚动。
\[
s=1
\]



上面图片只是说明几何概念，不是要求引入图片素材或额外组件。
3. 工具栏高度不能参与 Guest 坐标换算
假设 Remote 窗口：
Remote Window
├── Title Bar
├── Toolbar
└── Guest Viewport


Guest 变换只使用最后的 Guest Viewport 可用宽高。

不能把整个 Remote 窗口尺寸直接当成 Guest 视口尺寸。

建议 Remote 视口布局提供：
interface ViewportBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}


其中 x/y 是 Remote 窗口内部逻辑坐标。
4. 两层坐标变换如何组合？
应当明确两层变换的顺序：
物理屏幕坐标
    ↓ 第一层 screenToLogical
Host 逻辑画布坐标
    ↓ Host WM 命中判定
Remote 窗口内部坐标
    ↓ 扣除工具栏 / 视口偏移
Remote Viewport 局部坐标
    ↓ 第二层 viewportToGuest
Guest 逻辑坐标


第一层负责 Host 画布缩放和居中偏移。

第二层负责 Guest 画面缩放和裁剪。

两层不可混成一个函数，也不能让第二层变换修改 Host WM 几何。

Guest 分辨率在窗口最大化、还原、拖动、改变尺寸时必须保持不变。

变化的只能是变换结果。
七、3.6 渲染层组件树与命令回传
方向通过，建议调整层级
当前组件树基本合理，但我建议明确区分三个概念：
- Host 窗口管理；
- Guest 桌面渲染；
- 输入路由。
不要让 GuestStage 既负责显示，又负责会话生命周期和输入路由。

推荐组件树：
StudioStage
└── HostViewport
    └── HostStage
        ├── HostDesktop
        ├── HostWindowLayer
        │   ├── BrowserWindow
        │   ├── AIClientWindow
        │   ├── FileExplorerWindow
        │   └── RemoteControlWindow
        │       └── RemoteSessionView
        │           ├── RemoteToolbar
        │           └── RemoteViewport
        │               └── GuestStage
        │                   ├── GuestDesktop
        │                   ├── GuestWindowLayer
        │                   └── GuestTaskbar
        └── HostTaskbar


另外，在 Stage 的交互入口附近增加逻辑上的 Input Router：
HostStage Input
      ↓
Input Router
      ├── Host Input Handler
      └── Guest Input Handler


Router 不必强制实现成一个 React 组件，可以是独立纯逻辑模块，由 HostStage 调用。
1. 哪些组件复用？
组件	复用建议
Window Manager	完全复用同一套纯函数
Desktop Runtime	完全复用
App Runtime	完全复用
WindowShell / WindowFrame	复用逻辑能力，允许主题表现不同
WindowLayer	可复用基础编排逻辑，但 Host / Guest 独立实例
DesktopIcon	复用基础能力，视觉按主题区分
Taskbar	复用交互逻辑，Host / Guest 分别渲染
HostStage / GuestStage	分开，不强行递归复用整个 Stage
这里继续遵守 M2.2 已经通过的原则：

复用运行时代码，不共享运行时状态；复用基础组件，不强制统一视觉表现。
2. Guest 命令回传
建议采用与现有 Preview Command 通道相同的思想，但必须显式带上下文。

概念上：
interface ContextCommand {
  context:
    | { kind: "host" }
    | { kind: "guest"; guestSystemId: string };

  command: AppCommand;
}


这样 Guest Notepad 的命令只会被分发到 Guest 对应实例的 Definition.reduce。

不要让 Guest Renderer 直接拿到整个 EngineState，也不要让它直接修改 guestSystems。
3. PreviewState 多上下文隔离
建议 PreviewState 与 EngineState 使用相同的聚合结构形状，但独立初始化、独立深拷贝。

不要采用：
previewState.host = engineState.host;
previewState.guestSystems = engineState.guestSystems;


这种浅引用方式。

应确保：
EngineState
├── Host Context
└── Guest Context

PreviewState
├── Host Context Copy
└── Guest Context Copy


两者不能共享可变对象引用。

同时要确保两个 Guest System 之间也不共享 WM 状态、App State 表或 MouseState。
八、草案中最容易遗漏的问题：M3 的 Story Event 寻址
Gate B 必须明确
你在草案中提到：
事件作用域 Schema 正式改造留 M4。

这个决定可以保留，但它不能意味着 M3 暂时没有 Guest Story Event 的寻址方式。

因为 M3 的目标之一是让 Guest 应用走完整的 Story → Runtime → Renderer 链路。

而现有：
StoryEvent.target: string


是单维字符串。

假设 Host 和 Guest 都有一个实例 ID：
Host: notepad-1
Guest: notepad-1


那么 Runtime 如何知道事件应该发给哪一个？

如果 M3 完全不解决这个问题，就无法可靠地支持 Guest 内应用的剧情驱动。
我的建议：M3 使用确定性的命名空间约定
暂时不修改 M4 预定的事件作用域 Schema，而是使用明确的 target 命名空间。

例如：
host:<instanceId>

guest:<guestSystemId>:<instanceId>


概念示例：
host:ai1

guest:xp-01:notepad-1
guest:xp-01:im-1


要求：
1. Host 旧 target 兼容规则保留。
2. Guest target 必须包含 Guest ID。
3. Runtime 内部统一解析 target。
4. 不允许依靠当前焦点空间猜测 Story Event 的目标。
5. Guest 不存在或实例不存在时，按明确的校验/拒绝规则处理。
6. M4 再正式把系统作用域、Session 作用域和 Guest 作用域纳入 Schema。
这里的命名空间只是 M3 内部过渡方案，不是 M4 最终协议。

这样可以让 M3 完成真正的 Guest Story 链路，又不提前修改冻结的事件 Schema。
九、3.7 测试策略与确定性
建议保留原方向，补充输入路由测试
244 项既有测试必须全部保留，不允许通过删除旧测试降低回归门槛。

M3 新增测试建议分为六组。
测试组	必须覆盖
聚合状态	Host/Guest 独立初始化、不可变归约、序列化
Registry	Definition 共享、App State 隔离、系统级应用可用性
生命周期	connect、succeeded、failed、disconnect、reconnect
坐标变换	fit/fill/actual、偏移、边界、视口尺寸变化
输入路由	Host/Guest 命中、焦点空间、Pointer Capture、快捷键
渲染与隔离	GuestStage SSR、Host/Guest 主题作用域、Preview 隔离
必须新增的输入路由测试
我建议重点增加以下案例：

案例 A：Guest 内拖动
Guest 内按下
→ 开始拖动 Guest 窗口
→ 鼠标移出 Remote 视口
→ Guest 窗口继续拖动
→ 鼠标释放
→ Pointer Capture 清除


整个过程中 Host WM 不得发生变化。

案例 B：Remote 工具栏
点击 Remote 工具栏
→ focusSpace = host
→ Host 按钮执行
→ Guest WM 不变化


案例 C：Guest 快捷键
Guest Notepad activeId = notepad
focusSpace = guest:xp-01
Alt+F4
→ 关闭 Guest Notepad
→ Host Remote 窗口保留


案例 D：点击 Guest 黑边
点击 fit 模式下的留边区域
→ Guest 坐标无效
→ 不向 Guest 分发点击


案例 E：断开后重连
Guest 打开记事本
→ 修改内容
→ Remote disconnect
→ Remote reconnect
→ Guest 记事本内容保留


案例 F：两个上下文同名窗口
Host: notepad-1
Guest: notepad-1

分别发送命令
→ 各自状态独立变化


这些测试比单纯增加大量组件渲染测试更有价值。
确定性要求
需要特别检查：
- 坐标转换纯函数相同输入产生相同输出。
- 输入动作不依赖 DOM 事件对象。
- 双击不依赖 Reducer 中的时间间隔计算。
- Pointer Capture 是可序列化状态。
- Story 事件不在 Reducer 内生成随机 ID。
- Guest 初始化数据不依赖当前时间。
- EngineState 可以 JSON 序列化。
- PreviewState 与 EngineState 没有共享可变引用。
另外，当前测试报告中的 244 项是 M2.2 的基线。M3 开发过程中应持续记录新增测试数量，不要把 M3 的测试增长误认为对旧测试的替换。
十、M3 子阶段拆分：建议调整
你提出的 M3.0–M3.4 大方向正确，但我认为有必要把输入路由和生命周期拆得更清晰。

推荐以下版本：
1. M3.0 — Multi-System Runtime Foundation
   
   建立聚合 EngineState、DesktopContext、GuestSystemState、RemoteSession 引用、统一 Registry 和系统级应用可用性。
   
   验收重点：
   - Host / Guest 两个上下文独立初始化。
   - 同一套 WM / Desktop Runtime / App Runtime。
   - Guest 可以独立创建窗口和 App State。
   - Preview 多上下文隔离。
   - Story target 的 M3 命名空间解析。
2. M3.1 — Remote Session Lifecycle
   
   建立连接成功、失败、断开、重连、Guest 保留和恢复逻辑。
   
   验收重点：
   - Session 不拥有 Guest 业务状态。
   - Remote App 不成为 Guest Runtime 父级。
   - 断开不销毁 Guest。
   - 重连恢复 Guest 原有状态。
   - 不重复创建 Guest。
3. M3.2 — Guest Viewport Transform
   
   实现第二层坐标变换和视口几何。
   
   验收重点：
   - fit/fill/actual 语义正确。
   - 视口有效区域判断正确。
   - 工具栏高度不参与 Guest 换算。
   - Host 画布变换与 Guest 视口变换正确组合。
   - 视口变化不修改 Guest 逻辑分辨率。
4. M3.3 — Pointer Routing
   
   实现鼠标命中、空间焦点、点击、双击、右键、拖动和 Pointer Capture。
   
   验收重点：
   - Guest 内操作不改变 Host WM。
   - Host 操作不改变 Guest WM。
   - 拖拽跨越视口边界不中断、不串扰。
   - Guest 光标和 Host 光标独立。
5. M3.4 — Keyboard Routing
   
   实现键盘焦点空间、快捷键路由、文本输入。
   
   验收重点：
   - Host / Guest 键盘输入隔离。
   - Alt+F4 等快捷键按焦点空间生效。
   - 不把 DOM KeyboardEvent 放进 State。
   - 输入动作可确定性回放。
6. M3.5 — Single Session Integrated Demo
   
   完成完整单会话交互演示，串联 Host、Remote Session、Guest、Guest App。
   
   验收重点：
   - Host 可以通过 Remote 视口操作 Guest。
   - Guest 应用有独立的完整 Story 链路。
   - 断开重连保留状态。
   - Electron 实跑没有跨空间串扰。
   - 相同 Story + 相同 frame 得到相同聚合状态。
我把生命周期放在坐标和输入路由之前，是因为如果 Session 和 Guest 的绑定关系还不稳定，后面的输入路由就没有可靠的目标对象。

同样，把 Pointer Routing 和 Keyboard Routing 拆开，是因为鼠标有坐标、命中和捕获问题，而键盘依赖焦点空间，两者的正确性边界不同。
十一、我对原草案的最终裁定表
原草案内容	裁定	修改要求
DesktopContext 统一结构	保留	Mouse / Candidate 随上下文隔离
EngineState 聚合	保留	新结构统一承载 Host / Guest
keyboardFocus 独立字段	不采纳	WM activeId + 全局 focusSpace
candidate 按上下文隔离	采纳	Guest 可先保留空状态
Guest 分辨率放在 Guest System	采纳	不放在 Session
单份 AppRegistry	采纳	系统级 allowlist
Guest State 由 Engine 管理	采纳	Session 只保存引用
disconnect 清除 Guest ID	不采纳	保留引用以支持重连
Session 重复保存 status	不采纳	避免状态双权威
Session 保存 offset/scale	不采纳	由纯函数派生
Stage 层路由	采纳	抽成独立纯逻辑 Input Router
focusSpace	采纳	放在 EngineState 聚合层
每次 Move 重新命中	不采纳	Pointer Capture
fit/fill/actual	采纳	明确公式与越界拒绝规则
M4 再改事件作用域	采纳	M3 必须先有 target 命名空间
HostStage / GuestStage 分离	采纳	复用原语，不共享状态
M3.0–M3.4 拆分	调整	建议 M3.0–M3.5
十二、最终结论与 Gate B 收口条件
M3 Gate B round1
有条件通过

方案的核心架构方向已经通过，不需要推倒重写。

但以下内容必须落实到 Gate B 修订版：
1. EngineState 统一聚合迁移，不保留两套并行正式 Runtime。
2. WM activeId 是桌面内活动窗口的权威来源，focusSpace 是全局键盘输入空间。
3. Registry 单实例共享 Definition，应用 State 按上下文隔离。
4. disconnect 保留 Guest 绑定关系和 Guest 状态。
5. Remote App 连接状态继续作为权威来源，避免 Session 重复状态。
6. 第二层变换由纯函数派生，越界点击拒绝，不简单夹取。
7. 增加 Pointer Capture 和明确的输入动作模型。
8. M3 建立临时 Guest target 命名空间，M4 再正式改造事件作用域 Schema。
9. PreviewState 使用独立的多上下文深拷贝。
10. 子阶段调整为 M3.0–M3.5。

本轮没有授权直接编码。 Gate B 修订版经复核通过后，才进入 Gate C 任务书。
下一步建议
请执行体基于本轮裁定，修订 M3-GateB-方案征询稿，重点修改第 3.1–3.6 节、第 5 节文件落点、第 6 节子阶段拆分和第 7 节验收标准。

我建议下一轮不要只给出修改摘要，而是提交完整的 Gate B round2 方案。这样我可以检查修订后的状态结构、生命周期、路由和事件寻址是否互相一致，再决定是否正式冻结方案。

当前阶段状态：M2 已关闭；M3 Gate B round1 评审完成；等待 Gate B round2 修订，不进入编码。