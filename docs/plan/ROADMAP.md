# Desktop Story Studio 交接主计划（M0–M10 路线 + 双 OS 架构）

> **版本 V1.1**（2026-12-16 架构评审通过）。本文件是项目唯一主文档，给接手方（人 / AI）通读，路线、架构、约束、当前位置都在这里。
> 目标：程序化生成"双时代桌面剧情视频"——现代 Windows 11 主机经远程控制软件连入一台过去的 Windows XP 电脑，AI 与年代差构成剧情爽点。代码模拟桌面 + Story JSON 驱动 + 确定性渲染 MP4，**不是**做完整操作系统模拟器。
> 已验收的 M1 运行时不废弃，作为 Guest 与未来 Host 复用基础。

## 一、核心产品形态（已拍板）

最终视频同一画面存在三个嵌套空间，且 Host 是**完整可交互**的现代桌面（非 XP 静态背景）：

```
┌─ Host OS（Windows 11，完整可交互桌面）──────────────────────┐
│  桌面 / 任务栏 / 现代窗口 / 浏览器 / AI 客户端 / 文件管理器  │
│  ┌─ Remote Control App（远程控制软件，Host 上的普通窗口）──┐ │
│  │  连接状态 / 设备 ID·名称 / 工具栏 / 缩放 / 全屏·窗口化  │ │
│  │  ┌─ Remote Session（远程会话画面区）─────────────────┐ │ │
│  │  │  ┌─ Guest OS（Windows XP，独立桌面系统）────────┐ │ │ │
│  │  │  │  XP 桌面 / 任务栏 / 窗口 / QQ / 记事本 / 浏览器 │ │ │ │
│  │  │  └───────────────────────────────────────────────┘ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │
│  └────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────┘
```

1. **Host Runtime**：管理现代桌面状态、现代窗口与应用（浏览器、AI 客户端、文件管理器、远程控制软件等），可开/关/拖/最小化/切换窗口。
2. **Remote Session**：Host 上的普通应用窗口（ToDesk/UU 远程风），负责连接关系、设备 ID/名称、远程画面视口、分辨率/缩放、全屏/窗口化、输入转发与连接异常（黑屏/延迟/断开）语义；不持有 Guest 业务状态。
3. **Guest Runtime**：管理过去电脑的独立桌面、任务栏、窗口、QQ/记事本/浏览器等应用状态；Guest 窗口操作只影响 Guest，不向外冒泡到 Host。
4. **Story Runtime**：统一按帧调度三类事件（Host / Remote / Guest），保证确定性。

**爽点来源**：现代 AI（GPT/Claude 等）与过去技术水平在同一画面对照，主角在两个时代之间自由切换。剧情始终保留三个视觉空间：现代主机空间、远程连接空间、过去电脑空间。

## 二、已拍板的架构决策（V1.1 评审确认）

### 2.1 Stage 采用分层组件，不用单一递归 Stage

Host 与 Guest 拆分为分层组件，底层复用共同渲染原语；**复用组件、不复用视觉表现；复用运行时代码、不共享运行时状态**。不把整个 Host/Guest Stage 强行做成一个组件、靠大量条件判断切换主题与状态。

```
StudioStage
└── HostStage
    ├── HostDesktop
    ├── HostTaskbar
    └── HostWindowLayer
        ├── BrowserWindow
        ├── AIClientWindow
        ├── FileExplorerWindow
        └── RemoteControlWindow
            └── RemoteSessionView
                └── GuestStage
                    ├── GuestDesktop
                    ├── GuestTaskbar
                    └── GuestWindowLayer
```

可复用底层原语：`WindowShell`、`WindowFrame`、`DesktopIcon`、`Taskbar`、`WindowLayer`、`AppRenderer`。

### 2.2 首期只支持一个远程会话

- 数据结构保留 `remoteSessions` 字典，具备多会话扩展能力，但**不提前实现多会话**。
- M2 只做一个 Remote Control App 与一个 Guest；M3 先完成单会话完整输入转发。多会话作为后续扩展。

### 2.3 Theme Token 作用域隔离

- 主题变量按作用域声明，禁止 XP 与 Win11 同名变量互相覆盖：

```css
[data-theme="windows-11"] {
  --window-radius: 12px;
  --window-titlebar-height: 40px;
}
[data-theme="windows-xp"] {
  --window-radius: 7px;
  --window-titlebar-height: 30px;
}
```

- HostStage 根节点声明 Win11 主题，GuestStage 根节点声明 XP 主题；Guest 内部主题不污染 Host。
- 不使用全局 CSS 选择器随意覆盖两套系统；共用控件通过主题变量实现不同外观。

### 2.4 Host / Guest / Remote Viewport 独立分辨率与坐标系

- **Host**：自有逻辑分辨率（设计稿 1920×1080），独立布局与窗口坐标。
- **Guest**：自有逻辑分辨率（1280×720），独立桌面坐标与窗口布局。
- **Remote Session**：自有显示视口；Guest 画面在视口内等比缩放，缩放**不改变** Guest 原始窗口几何。
- 最终渲染再把三个空间组合到输出画布。
- 视口变换集中处理（明确的视口变换结构），不在各窗口组件里零散计算缩放比例（M3 落地坐标换算时遵循）。
- **分辨率澄清**：M1 现有预览舞台 1280×720 是旧单桌面预览画布，不代表 Host 设计分辨率；正式 Host 逻辑画布为 1920×1080，Guest 为 1280×720。

### 2.5 预览 / 回放 / 渲染三态边界

Stage 本地交互状态与 Story Runtime 剧情状态不得混为一谈，后续明确三种状态来源：

| 模式                       | 状态来源           | 是否允许临时交互       |
| -------------------------- | ------------------ | ---------------------- |
| Live Preview（交互预览）   | 本地交互状态       | 允许，临时改变视觉状态 |
| Story Playback（剧情回放） | 剧情帧归约结果     | 按设计限制             |
| Render（正式渲染）         | 指定帧的确定性结果 | 不允许改变剧情状态     |

- M2 可继续使用本地 WM 预览态；M5 必须建立统一剧情状态渲染入口，不得把 Stage 临时交互状态当作最终渲染依据。

### 2.6 素材组织与耦合

- 素材路径不得写死在窗口组件内；后续按 `assets/host/`、`assets/guest/`、`assets/characters/`（壁纸 / 图标 / UI / 头像）分层组织（M2.1 不要求一次性建成）。
- **素材分类**：壁纸、人物照片、头像、场景图用图片素材；图标用 SVG 或图片；窗口边框 / 标题栏 / 按钮 / 菜单 / 输入框 / 任务栏 / 开始菜单 / 聊天气泡 / 文本 / 表格一律 React + CSS 绘制。不把整张桌面或窗口做成一张图片，否则窗口移动、内容变化、按钮点击难以驱动。
- QQ 皮肤、头像、经典表情、系统素材的分发授权必须单独确认，不能因可下载就随工程发布。

### 2.7 多系统状态作用域隔离（未来架构，M3/M4 落地）

- 隔离不只是 WM 与 AppState：鼠标位置 / 光标、键盘焦点、输入法候选条、应用实例状态表、桌面图标交互状态等带桌面归属的状态，都要归入各自桌面上下文；**禁止**把这些单桌面全局状态直接当成双系统共享全局状态。
- 建议桌面上下文聚合（字段为示意）：

```ts
interface DesktopContext {
  desktop: DesktopState;
  apps: Record<instanceId, AppInstanceState>;
  mouse: { x: number; y: number };
  candidate: CandidateState;
}

interface EngineState {
  host: DesktopContext;
  guestSystems: Record<GuestId, DesktopContext>;
  remoteSessions: Record<SessionId, RemoteSessionState>;
  focusSpace: FocusSpace;          // 全局键盘输入所属空间
  pointerCapture: PointerCapture | null;
}
```

- AppInstance ID 在所属运行时上下文唯一（或全局唯一）；AppState 不跨系统共享；Registry 复用实现、实例上下文独立；关窗不销毁所属系统 AppState。
- Story Event 必须带明确系统 / 桌面作用域（示意 `scope: { system, systemId }`），具体字段 M4 Schema 定；避免 Host/Guest 同名窗口或实例被错误寻址。
- **视觉层不承担运行时职责**：组件只负责展示与交互入口，状态变更交对应 Runtime；HostStage 不管 Guest 应用状态，RemoteSessionView 不改 Guest WM，GuestStage 不改 Host 主题。
- Host 逻辑画布与 Electron 预览容器分离：Logical Canvas → Viewport Scaling → Preview Container；预览窗口尺寸变化不重算窗口逻辑坐标。

## 三、阶段与必须交付的实际成果

| 阶段 | 名称                                 | 最终应解决的问题                                                         | 状态                                                |
| ---- | ------------------------------------ | ------------------------------------------------------------------------ | --------------------------------------------------- |
| M0   | 工程基础                             | 工程基线是否就绪                                                         | ✅ 已完成                                           |
| M1   | 核心运行时                           | 剧情能否驱动一台模拟电脑                                                 | ✅ 已完成（D 验收通过）                             |
| M2   | Dual OS Visual Foundation            | 两个时代的电脑能否同时、真实地呈现在一个画面（**视觉闭环，非产品闭环**） | 🔶 M2.1 主体完成；M2.2.0 契约冻结（169 passed）；M2.2.1 AI Client 收口经 GPT 复核通过（186 passed）；M2.2.2 Browser 收口经 GPT 复核通过（209 passed）；M2.2.3 File Explorer 收口经 GPT 复核通过（227 passed）；M2.2.4 Remote Control 收口经 GPT 复核通过（239 passed）；M2.2.5 双系统嵌套综合演示收口（244 passed，GPT 实现复核 round1 通过），**M2.2 正式关闭**，下一步进入 M3 Gate B 方案评审 |
| M3   | Remote Session + App Runtime         | 两台电脑能否真正独立运行和交互（**运行时闭环**）                         | ✅ Gate B round2.4 架构方案经 GPT 复核**通过、允许冻结**；**M3.0 Multi-System Runtime Foundation 正式通过并冻结**（定位 A；18 文件 / 290 passed，基线 244 保留、新增 46）；**M3.1「Remote Session Lifecycle」Gate B 经三轮征询正式冻结（Frozen）**——方向 β 受限聚合协调入口；**M3.1 Gate C 任务书范围复核有条件通过**（补 A–D 四项：事件分流安全边界 / Definition 拒绝契约 / 旧事件拒绝后播放语义 / Guest 完整状态重连测试），定稿 `M3.1-GateC-Taskbook.md`；**定稿复核四项全部落实，Gate C 编码授权正式签发（Authorized）**，M3.0 290 基线全保留、不允许新增依赖，进入 M3.1 编码，下一关 M3.1 Gate D 验收 |
| M4   | Story Project + Timeline             | 剧情能否同时控制两台电脑与远程会话                                       | ⬜ 未开始                                           |
| M5   | Deterministic Video Renderer         | 能否把剧情确定性渲染为完整视频（**视频输出闭环**）                       | ⬜ 未开始                                           |
| M6   | AI-Assisted Story Creation（零 API） | 能否高效创作剧情                                                         | ⬜ 未开始                                           |
| M7   | AI Asset Workflow（零 API）          | 能否高效生产和管理人物素材                                               | ⬜ 未开始                                           |
| M8   | Visual QA + Human Review             | 能否检查成片质量                                                         | ⬜ 未开始                                           |
| M9   | Studio 创作界面                      | 能否通过专业 Studio 编辑整个项目                                         | ⬜ 未开始                                           |
| M10  | 产品发布                             | 能否稳定发布和扩展                                                       | ⬜ 未开始                                           |

路线不再增加其他前置阶段。

## 四、M1 子阶段（已正式关闭）

- M1.1.1 整数帧与 Story Schema ✅
- M1.1.2 App Runtime 架构 ✅
- M1.1.3-A Window Manager ✅
- M1.1.3-B Desktop Runtime ✅
- M1.1.3-C Story Runtime 集成 ✅
- M1.1.3-D Renderer 视觉适配与窗口交互 ✅（验收通过，M1 关闭）

**纪律**：M1 已关闭，**不再追加** M1.1.3-E/F、M1.1.4 等子阶段。M1 已验收的 WM/Desktop/App Runtime 实现将作为 Guest（及未来 Host）复用的基础，不废弃。

## 五、M2 子阶段（Dual OS Visual Foundation）

> 顺序原则：先把现代主机做出来，再逐步把过去的电脑嵌进去；不在视觉阶段提前改造 Runtime。旧版"单纯做 XP 桌面"的 M2.1 任务书已作废。本阶段不做 XP 运行时、不改 Story Runtime。

- **M2.1** Windows 11 Host 桌面视觉与基础交互。目标：Win11 壁纸、桌面图标、居中任务栏、开始菜单、现代窗口外观；窗口拖动 / 最小化 / 最大化 / 切换；多窗口同时显示；并为未来 Remote Control App 预留正常应用窗口位置与嵌套能力。
- **M2.2** Win11 现代应用窗口 + 远程控制软件外观：浏览器/AI 客户端/文件管理器等现代窗；远程软件工具栏（质量/分辨率/颜色/帧率/显示器/快捷键/鼠标/全屏/连接状态）与设备卡片。
- **M2.3** Windows XP Guest 桌面视觉：Bliss 壁纸、Luna Blue 标题栏/任务栏/3D 控件、经典图标、QQ 2005–2006 面板与聊天窗（仅视觉载体，完整功能留 M3）。
- **M2.4** 双系统嵌套综合演示：Win11 多现代应用 → 打开远程软件 → 窗内显示 XP → Host 可切到 AI 再切回；两套任务栏与窗口层级互不干扰。**M2.4 是视觉闭环，不是完整产品闭环。**
- **M2.5** Win11 Host 视觉仿真补强（*Win11 Host Visual Fidelity Sprint*，插队优先执行）：插入式视觉表现层专项补强，优先于 M3.1 后端收尾。P0 补 Host 桌面骨架观感（Bloom 壁纸 / 居中任务栏 / 开始菜单 / 窗口壳 / 桌面图标 / Win11 Token 整理）；P1 限定白名单精修四应用高频共用控件；P2 动画与复杂质感暂缓。**不改**既有 Runtime、WM、AppDefinition、Story Schema 与事件归约契约。阶段编号与执行顺序分离：M2.5 先于 M2.3/M2.4 执行，不意味 M2.3/M2.4 被取消、不改号。Gate B 经 round1–round4 复核于 2026-12-16 正式通过、方案冻结，Gate C 编码授权生效。

### M2 / M3 交互边界（避免 M2 偷偷演变成 M3）

| 能力                          | M2             | M3       |
| ----------------------------- | -------------- | -------- |
| Host 窗口拖动、切换           | 实现           | 保留     |
| 远程窗口内部展示 XP           | 实现           | 保留     |
| Guest 窗口视觉操作演示        | 可有限实现     | 完整实现 |
| Host 点击远程画面转发至 Guest | 不实现         | 实现     |
| Guest 独立状态实例            | 不要求正式接入 | 实现     |
| Guest 鼠标键盘输入隔离        | 不实现         | 实现     |
| 坐标缩放与换算                | 不实现         | 实现     |

- M2.4 可用预设的 Guest 场景展示多个 XP 窗口，但**不能宣称**已完成远程输入路由。
- M2 的 Host 交互可实现视觉预览所需的本地交互状态，但不得包装成正式的双系统 Story Runtime。

### 视觉基准（不可混搭）

- **Host Win11**：深蓝蓝色花壁纸、居中深色任务栏、圆角 Mica/半透明窗口、现代扁平化控件。
- **Remote 外框**：现代远程客户端工具栏，远程画面内嵌其中。
- **Guest XP**：SP2 + Luna Blue + 2005～2006 经典 QQ；禁止混入 Win7/10 原生视觉、现代扁平化、2010 后 QQ、MSN 语言。
- 商标/皮肤/头像/经典表情/音效不可随工程分发；用自创品牌与 AI 生成/自制素材重建年代感。

## 六、状态结构演进示意

> 现有 M1 的 `EngineState { desktop, apps, candidate, mouse }` 是单桌面模型；未来扩展为多系统聚合。字段名为示意，落地时以 Schema 评审为准，不要求现在直接改源码。

```ts
// 以 M3 Gate B round2.4 冻结方案为准（docs/plan/M3-GateB-Proposal.md §4）
interface EngineState {
  host: DesktopContext;
  guestSystems: Record<GuestId, GuestSystemState>;
  remoteSessions: Record<SessionId, RemoteSessionState>;
  focusSpace: FocusSpace;
  pointerCapture: PointerCapture | null;
}

interface DesktopContext {
  desktop: DesktopState;
  apps: Record<instanceId, AppInstanceState>;
  mouse: { x: number; y: number };
  candidate: CandidateState;
}

interface GuestSystemState {
  osType: "windows-xp";
  resolution: { width: number; height: number };
  context: DesktopContext;
}

// Session 只存关联引用；连接状态是关联 Remote App State 的派生投影，Session 不重复保存
// Record key 即为 Session 唯一 ID，对象内不保留 id 字段
interface RemoteSessionState {
  remoteAppInstanceId: string;
  guestSystemId: string | null;
}
```

> 旧版无前缀特殊 target（`candidate` / `cursor`）在 M3 统一映射到 `EngineState.host` 全局状态处理逻辑，不因 `focusSpace=Guest` 改写目标上下文，也不解释为 Guest 特殊 target（见冻结方案 §7.1.1）。

## 七、复用与隔离原则（硬约束）

1. **复用代码、独立实例**：Host 与 Guest 复用同一套 Window Manager / Desktop Runtime / App Runtime 实现，但各自持有独立 `WindowManagerState`、独立 App 状态表、独立注册表上下文。
2. **不复制两套窗口管理**：禁止为 Win11 另写一套互不兼容的 WM；差异通过主题 Token 与控件层表达。
3. **Guest 隔离**：XP 内打开/拖动/关闭窗口、点击 Guest 任务栏，只改 Guest 的 WM 与 App 状态，不向外冒泡到 Host。
4. **Host 隔离**：Host 窗口操作不触碰 Guest 状态。
5. **会话层只做连接与转发**：Remote Session 不持有 Guest 业务状态，只记录连接关系、视口与输入路由。
6. **确定性**：所有系统状态由剧情事件按整数帧归约；不引入真实时间/随机数。

### M1 现有代码映射

| 现有能力                          | 未来归属                                                                   |
| --------------------------------- | -------------------------------------------------------------------------- |
| Window Manager 纯函数状态机       | Guest 与 Host 共用，各持实例                                               |
| Desktop Runtime 聚合（图标 + WM） | 各系统独立一份                                                             |
| App Runtime / AppRegistry         | Guest 先复用；Host 现代应用后续按同契约扩展                                |
| Story Runtime 帧归约              | 扩展为聚合 host/remoteSessions/guestSystems                                |
| theme-runtime 主题 Token          | 扩展为多主题：windows-xp（Guest）、windows-11（Host），按作用域隔离        |
| Studio Stage/WindowShell          | 演进为分层组件（HostStage → RemoteSessionView → GuestStage），复用共同原语 |

## 八、输入路由与坐标换算（M3 落地）

### 8.1 路由判定

- 指针/键盘事件先命中当前所在空间：
  - 落在 Remote 会话画面区内 → 路由到 Guest；
  - 落在 Remote 工具栏/窗外、Host 桌面或 Host 应用 → 留在 Host。
- 键盘快捷键（如 Alt+F4）按当前焦点空间路由，不得跨空间触发。

### 8.2 坐标换算（Guest 画面被等比缩放居中显示时）

设 Host 远程窗口内坐标 `(xh, yh)`，远程画面显示偏移 `(ox, oy)`，缩放比例 `s`，Guest 桌面分辨率 `(Wg, Hg)`：

```
xg = (xh - ox) / s
yg = (yh - oy) / s
```

- `xg, yg` 再夹取到 Guest 桌面边界后，交给 Guest 的 WM/应用。
- 鼠标移动、点击、拖拽、双击、右键、键盘输入都走同一套路由与换算；视口变换集中处理，不零散计算。

### 8.3 必须防止的串扰

- 在 XP 内拖窗口 → 不移动外层远程窗口。
- XP 内 Alt+F4 → 不关闭整个 Electron/Host 窗口。
- Guest 任务栏点击 → 不影响 Host 任务栏。
- Host 鼠标位置与 Guest 鼠标位置不混为一谈（两套光标各自独立）。

> 输入转发、双实例隔离、远程分辨率/缩放属 **M3** 范围；M2 只做视觉与嵌套构图，不实现转发逻辑。

## 九、硬约束与原则

1. **零预算**：零付费订阅、零付费 API、零付费素材；免费网页 AI（ChatGPT/豆包电脑版含生图）、Inkscape/GIMP/Blender/DaVinci 免费版；本地模型 M2 不安装，后续按显卡/RAM 再评估。
2. **先 GitHub 找参考，找不到再自研**：许可/成熟度/契合度三维评估，分"直接引用 / 只读借鉴 / 自研"；不 fork 整套复古 OS，不替换已验收 Runtime。调研见 `REFERENCE_PROJECTS.md`。
3. **剧情内容与视觉表现分离**：AI 只生成结构化 Story JSON，不生成 React 源码；AI 生图只做素材供应链；窗口边框/按钮/菜单/文字/任务栏/输入框一律 React/CSS/SVG 绘制。
4. **复用而非复制**：见第七节；不得复制出两套互不兼容的窗口管理代码。
5. **每阶段独立验收**：交付可运行实际成果，不只交目录/空壳/方案；视觉质量是独立验收条件，测试全绿 ≠ 界面精致。**M2 每个阶段必须同时提供测试报告与真实 Electron 运行截图**。
6. **不推翻已验收模块**：不改 M1.1.1 整数帧/Schema 核心，不推翻 M1.1.2 与 A/B/C/D 已验收代码；增量小步交付。
7. **确定性**：剧情状态不引入真实时间/随机数；渲染按帧可复现。
8. **输入路由正确**：点击远程画面内输入进 Guest，点击远程窗外留在 Host；Guest 内操作不得操控 Host（详见第八节）。
9. **分步交接留档**：每阶段验收通过后，先把固定交付稿 `docs/HANDOFF_FOR_AI.md` 快照到 `docs/handoffs/<里程碑编号>.md` 归档，再更新交付稿到最新。交付稿为纯文字自包含，供手动整段复制给外部 AI；**只写项目现状交接与征询建议，内部规范、实现决策、任务边界、选型约束留在本 ROADMAP，不进对外稿**。
10. **角色与决策分工**：外部 AI（GPT）任策划/经理——出方案、做技术判断、给架构与实现建议（选型、契约设计、遗留排期、参考项目取舍）；本工程执行体负责落地——落档、编码、测试、回归、交付可运行成果；用户为老板/甲方——只在**产品呈现与用户可感知的功能取舍**上拍板（如窗口能否最大化、任务栏布局、面板样式、要不要某项可见交互）。纯技术实现路径、架构调研、方案取舍不抛给甲方；仅当呈现效果存在分歧、需要甲方定夺时才上报。

## 十、阶段边界（避免越界）

- **M2**：只做三套视觉与嵌套构图，不改造双实例 Runtime，不做输入转发，不做完整 QQ 功能。
- **M3**：双实例隔离、输入转发、坐标换算、远程分辨率/缩放、Guest 内应用交互。
- **M4**：双系统剧情 Schema 与三类事件编排。
- **M5**：嵌套确定性渲染与 MP4 导出。

## 十一、当前位置与遗留优先级

- M1 已关闭（107 测试绿，typecheck/lint/test/build 四件套通过）。
- 主计划 V1.1 架构评审通过；外部架构复核结论：现有运行时职责划分合理，不推翻重做；单桌面模型向 Host / Remote / Guest 多空间聚合扩展方向成立。
- **M2.1 已收口（2026-12-16）**：Gate C 编码完成（主题/Tokens、坐标变换与 PreviewState 隔离、Host 分层组件），Gate D 四件套全绿（13 文件 / 135 passed），Electron 生产构建实跑核对桌面/多窗/焦点/最小化恢复/最大化还原/拖动/开始菜单/防穿透/XP 隔离；GPT 复核 round 1 判定**主体验收通过、架构不退回不重构、遗留 3 推迟 M4/M5**。已补三尺寸（1920×1080 / 1280×720 / 1280×760）坐标一致性与 LogTable 实跑验证。**唯一待人工项**：真实鼠标双击启动清单复核（自动化 `clickCount:2` 不合成 `dblclick`，不替代人工）。详见 `docs/plan/M2.1-GateD-acceptance.md`、`M2.1-gpt-gated-review-round1.md`。
- **M2.2 Gate B 已收口（2026-12-16）**：四应用全部建正式 AppDefinition（`aiclient`/`browser`/`file-explorer`/`remote-control`），新建 aiclient 保留旧 chat；GPT 复核「技术方向通过，11 项修订纳入 Gate C 后即可编码」。顺序 AI Client → Browser → File Explorer → Remote Control → M2.2.5 综合演示；不改 M1 契约、不新增大 UI 依赖、不接真实外部功能。方案 `docs/plan/M2.2-GateB-Proposal.md`；边界评审归档 `M2.2-gpt-boundary-review-round1.md`；Gate B 复核归档 `M2.2-gpt-gateb-review-round1.md`。
- **M2.2.0 已 GPT 验收正式关闭（2026-12-16，提交 `dfdefa8`，169 passed）**：四 Definition 纯逻辑（State/Command/归约/事件→Command 映射）落地；协议层追加 25 个事件类型并配明确 Zod payload（未用 `z.unknown()` 兜底新事件）；studio 四只读占位 Renderer + 适配器守卫 + 注册表/图标映射接线；链路测试覆盖四应用 Story JSON→Schema→Runtime→toCommand→reduce→AppState，双实例隔离（browser / file-explorer / aiclient / remote-control）。GPT round1 复核「总体通过、有条件收口」，round2 复核「通过、达视觉开发门槛」，round3 最终验收「正式通过、阶段关闭，不再安排额外架构评审」。**关闭后契约冻结**：除非发现明确正确性/稳定性缺陷，不再修改四应用 State/Command/Event 既定契约；不得以视觉开发为由重构 M1、改 EngineState 或改 AppDefinition 接口。两轮回补：AI 异步事件（message-block/generation/complete）conversationId 必填、complete 后会话 generationStatus 回 idle、契约明确单会话同一时刻仅一个活动生成流程；Browser 导航两阶段，navigate 只换 URL、Reducer 固定 `loading=true`，set-page 提交页面、固定 `loading=false`（外部不得覆盖 loading）；File 拒绝删除当前所在目录；Remote 新增 `remote.set-viewport` 事件/Command/Schema/Reducer 并明确 errorMessage 清理规则。四件套全绿：typecheck / lint / test **15 文件 169 passed**（基线 165 保留）/ studio 生产构建通过。归档：round1 发出稿 `M2.2.0-gpt-impl-review.md`、round1 结论 `M2.2.0-gpt-impl-review-round1.md`、round1 落地稿 `M2.2.0-gpt-impl-review-round1-fix.md`、round2 结论 `M2.2.0-gpt-impl-review-round2.md`、round2 落地稿 `M2.2.0-gpt-impl-review-round2-fix.md`、round3 关闭结论 `M2.2.0-gpt-impl-review-round3-close.md`。
- **M2.2.1 AI Client 视觉 + 本地预览命令通道已收口（2026-12-16，186 passed，GPT 实现复核 round1 通过）**：`AIClientRenderer` Win11 风格重做（侧栏会话列表 / 用户·助手气泡 / 代码块 / 附件 / 本地草稿输入区）；新增 Studio Preview 层本地命令归约通道 `applyPreviewAppCommand`，复用冻结 Definition.reduce，只更新 PreviewState、不触 EngineState；通用 App Command 回调链 HostStage → HostWindowLayer → WindowShell → rendererRegistry → AIClientRenderer，供后续三应用复用；预览消息 ID 本地单调序号生成（禁用 Date.now/Math.random），冲突时 while 循环避让。GPT round1 复核「路线 B 合规、不越 M1 边界」；实现复核 round1「无退回/重构问题，可收口，授权 Browser」。收口核对 4 项：循环查重、查重范围（实例内全部会话，契约单会话唯一性超集）、序号重建重置避让、测试口径（previewState +10 / renderers +6 / demo +1 = +17）均满足；另补序号重置避让、交错多实例隔离、深度冻结入参三条增强用例。隔离测试覆盖会话切换 / 本地发送 / EngineState 不变 / 快照隔离 / 双实例隔离 / 不可变 / 无效实例与命令 / 重建不残留 / 回调链路。Electron 生产构建实跑核对：初始快照完整呈现用户+助手气泡、ts 代码块、附件 demo.ts；本地发送新 user 气泡追加、草稿清空、未自动生成助手回复。验收记录 `docs/plan/M2.2.1-AIClient-acceptance.md`；截图 `docs/screenshots/D-04-aiclient-initial.png`、`D-05-aiclient-sent.png`。本轮未改 M2.2.0 冻结 State/Command/Event 契约。
- **M2.2.2 Browser 视觉 + 本地预览交互已收口（2026-12-16，209 passed，GPT 实现复核 round1 通过）**：`BrowserRenderer` Win11 风格重做（标签栏切换 / 新建 `+`、地址栏本地草稿、navigate 提交、loading 态、home/search-results/article/forum/error 五类页面只读渲染）；复用 M2.2.1 通用 Preview Command 通道与冻结 Browser 契约，rendererRegistry browser 适配器补 `onCommand` 透传。GPT 复核唯一重点项：新建标签 ID 重挂载序号归零冲突——已抽出 `nextPreviewTabId` 纯函数在命令发起侧对照当前实例已有标签查重避让，Reducer 重复 ID 拒绝保留兜底；补重挂载避让专项测试与连续 / 快速连续导航增强用例。测试增量：previewState +12 / renderers +10 / demo +1 = +23（186→209）。隔离覆盖 open-tab 去重、switch-tab 不存在 id 拒绝、navigate/set-page 两阶段 loading、标签隔离、双实例隔离、快照不变、无效实例 / 未知命令拒绝、重建不残留、不可变路径。Electron 实跑 AX 树 + 应用层截图确认标签 / 地址栏 / 文章页 / 任务栏活动态正确；物理归档截图受本地双屏多窗口遮挡（环境限制，非引擎缺陷），干净整窗图待空闲补拍。GPT 裁定通过，授权进入 M2.2.3 File Explorer。验收记录 `docs/plan/M2.2.2-Browser-acceptance.md`；复核归档 `M2.2.2-gpt-impl-review-round1-close.md`；截图 `docs/screenshots/D-06-browser-initial.png`。本轮未改 M2.2.0 冻结 Browser State/Command/Event 契约。
- **M2.2.3 File Explorer 视觉 + 本地预览交互已收口（2026-12-16，227 passed，GPT 实现复核 round1 通过）**：`FileExplorerRenderer` Win11 风格重做（路径条 + 当前目录条目列表 + 选中高亮 + 大小格式化）；复用 M2.2.1 通用 Preview Command 通道与冻结 File Explorer 契约，rendererRegistry file-explorer 适配器补 `onCommand` 透传。交互：单击选中、双击文件夹进入；上一级由当前条目 `parentId` 派生上级（`parentDirectoryIdOf` 纯函数，根目录再上级为 `null`，不维护路径栈）；条目增删由剧情事件驱动，Renderer 不提供本地新建 / 删除入口，不接真实磁盘。契约核对修正：`size` 为字节数（number），展示层 `formatFileSize` 格式化（负数 / NaN / Infinity 兜底占位「—」），State 内仍存数字。GPT round1 复核「主体通过、修正上一级导航并补齐测试后收口，授权 Remote Control，不改冻结契约」；收口落地：上一级改父目录派生、多级导航往返用例、删除行为 Reducer 缺口用例、大小格式化边界用例。测试增量：previewState +9 / renderers +7 / demo +1 / app-runtime +1 = +18（209→227）。隔离覆盖 create 去重与坏父级拒绝、navigate 只进文件夹、select 过滤不可见、多级往返、双实例隔离、快照不变、无效实例 / 未知命令拒绝、重建不残留、不可变路径。Electron 实跑 AX 树 + 应用层截图确认路径 / 条目 / 选中 / 大小正确；物理归档截图受本地双屏多窗口遮挡（环境限制，非引擎缺陷），干净整窗图待空闲补拍。验收记录 `docs/plan/M2.2.3-FileExplorer-acceptance.md`；复核归档 `M2.2.3-gpt-impl-review-round1-close.md`；截图 `docs/screenshots/D-07-fe-initial.png`。本轮未改 M2.2.0 冻结 File Explorer State/Command/Event 契约。
- **M2.2.4 Remote Control 视觉 + 本地预览交互已收口（2026-12-16，提交 `d534e2e`，239 passed，GPT 实现复核 round1 通过）**：`RemoteControlRenderer` Win11 风格重做（设备信息栏 name/id、四态状态徽章、connected/connecting/disconnected/connection-error 占位视口、缩放模式循环切换、连接/断开按钮）；复用 M2.2.1 通用 Preview Command 通道与冻结 Remote 契约，rendererRegistry remote-control 适配器补 `onCommand` 透传。Renderer 只发 `remote:connect` / `remote:disconnect` / `remote:set-viewport`，不自行触发 succeeded/failed；成功失败由剧情事件经冻结 Reducer 归约，本地点连接后停在 connecting 不自动 connected。导出纯函数 `statusLabel` / `nextScaleMode` / `scaleModeLabel`；`app-runtime` 仅补 `RemoteConnectionStatus` / `RemoteScaleMode` 类型再导出别名，不改 State 形状与归约。GPT round1 复核「七条职责边界全部符合，无退回/重构问题，连接状态机/视口占位与 Guest 隔离/缩放模式/隔离不可变多实例测试均通过，本轮不要求回改代码，授权进入 M2.2.5」；类型出口须保持再导出别名、不分叉（当前即 `export type ... from`，符合）。测试增量：previewState +7 / renderers +4 / demo +1 = +12（227→239）。隔离覆盖合法/非法状态转换、失败重连、错误清理、视口不改状态、双实例隔离、快照不变、无效实例/未知命令拒绝、重建不残留、不可变路径、四态视觉。Electron 实跑 AX 树 + 应用层截图确认设备/徽章/占位/缩放按钮/任务栏活动态；本地断开→连接实跑验证 connected→disconnected→connecting；物理归档截图受遮挡/时机偏早（环境限制，非引擎缺陷），干净整窗图待空闲补拍。验收记录 `docs/plan/M2.2.4-RemoteControl-acceptance.md`；复核归档 `M2.2.4-gpt-impl-review-round1-close.md`；截图 `docs/screenshots/D-08-rc-initial.png`。本轮未改 M2.2.0 冻结 Remote State/Command/Event 契约。
- **M2.2.4 Remote Control 开工边界（GPT close 第七节）**：① Remote App 自己拥有 device、connectionStatus、errorMessage、viewport；② 不拥有 Guest DesktopState、Guest WM 或 Guest App State；③ `connected` 只代表剧情中的连接状态，不代表真实远程连接；④ 远程画面只是预设占位场景，不挂载 GuestStage；⑤ 不实现真实 RDP、键鼠转发、坐标换算；⑥ 连接状态转换继续由冻结的 Remote Reducer 管理；⑦ `set-viewport` 不得擅自改变连接状态。
- **M2.2.5 双系统嵌套综合演示已收口（2026-12-16，提交 `b84a6b9`，244 passed）**：新建 Renderer 层纯展示组件 `GuestPlaceholderDesktop`（XP 静态占位桌面：蓝天绿壁纸、我的电脑/回收站/聊天/记事本图标、Luna 蓝任务栏、固定时钟 12:00、场景角标），零 Guest Runtime/WM/Registry/快照依赖；`RemoteControlRenderer` connected 分支挂载占位组件，其余三态保持原表现，并修复视口 className 模板字符串插值缺陷；`styles.css` 追加 `xp-ph-*` 独立作用域样式段（根标记 `data-placeholder="guest-xp"`，选择器带根作用域，不改 :root/body/Host 全局变量，不建正式 windows-xp Theme Tokens，留 M2.3）。综合 Demo 移除旧 chat/notepad/logtable 三窗实例（Definition/注册/测试全部保留），仅留 AI 助手/浏览器/文件资源管理器/远程控制四现代应用，构图按 1920×1080 调整；静态初始快照 + 既有 Host WM 本地交互，未追加帧序剧情。测试增量：previewState +1 / renderers +4 = +5（239→244）。隔离覆盖四态分支（仅 connected 显 XP 占位）、组件源码依赖边界静态 import 检查、无本地态 Hook、双 Remote 实例完整 State 隔离（A connected/B connection-error，A 换视口/换占位/重连/成功后 B 的 device/errorMessage/viewport 全不变，两实例不共享 State 引用）、Preview 重建不残留、视口裁剪。Electron 生产构建实跑核对：四窗共存、Remote 内 XP 视觉而非纯场景文本、最大化/还原/最小化/任务栏恢复链路正常、XP 占位始终裁剪在视口内不溢出 Host 桌面、Win11 与 XP 主题互不污染、任务栏活动态正确。方案裁定归档 `docs/plan/M2.2.5-proposal-round1-close.md`；验收记录 `docs/plan/M2.2.5-Storyboard-acceptance.md`；截图 `D-09-m225-initial.png`、`D-10-m225-rc-maximized.png`、`D-11-m225-restored.png`。本轮未改 M2.2.0 冻结 Remote State/Command/Event 契约，未提前实现 M3 Guest Runtime。**GPT 实现复核 round1 通过**：七项裁定逐条符合、无退回/重构、无契约回改、无追加修复任务；报告级验收结论，授权关闭 M2.2 并进入 M3 Gate B 架构方案评审（仅方案评审，不直接编码）。复核发出稿 `M2.2.5-gpt-impl-review-round1.md`、收口结论 `M2.2.5-gpt-impl-review-round1-close.md`。
- **方向调整 · M3.1 挂起、插入 M2.5（2026-12-16）**：甲方观察到 Host 桌面观感不像真实 Win11，拍板方向 B——暂停 M3.1「Remote Session Lifecycle」后端收尾，先做 Win11 Host 视觉仿真冲刺。M3.1 已落地后端代码原样保留、半成品测试改名 `.pending` 隔离，建立 Git checkpoint：提交 `bf0ceaf6`（tag `checkpoint/m3.1-pending`，8 个后端文件 + blob SHA-1 清单见 `docs/plan/M2.5-Win11Visual-GateB-Proposal-round4.md` §9.2），WIP 挂起半成品，非完成、非 Gate D 通过。基线 18 文件 / **293 passed**（290 M3.0 冻结 + 3 Schema 兼容）全绿；M3.1 pending 测试不计入通过数，M2.5 新增测试单独统计。
- **M2.5 Gate B 正式冻结、Gate C 编码授权签发（2026-12-16，提交 `40bc592` + round4-close）**：round1 征询「有条件通过」→ round2「待三必改」→ round3「待两项文字补充」→ round4 封口复核**正式通过、方案冻结、Gate C 授权生效**。冻结要点：P0 Host 骨架观感全做；P1 白名单控件精修；P2 动画暂缓；独立 `win11Tokens` 不改 ThemeSpec 既有字段形状；`ThemeSpec.fontFamily` 为字体族唯一权威；Host/Guest CSS 双路径隔离（选择器命中 + 属性继承）；自研 SVG、CSS Bloom 优先、原创位图可选增强；不引第三方图标库/大型 UI 库；不复刻真实商标。实施顺序 C0 基线/checkpoint → C1 作用域隔离归位 → C2 tokens 接入 → C3 壁纸/图标/任务栏/开始菜单 → C4 WindowShell 重构（行为契约不变）→ C5 P1 控件精修 → C6 视觉测试与隔离回归 → C7 Gate D 验收准备。**本次授权只代表允许开始实施，不代表 M2.5 已验收通过**；提交阶段性报告或 Gate C 交付报告后再依代码差异/测试/Electron 截图做技术复核。归档 `M2.5-Win11Visual-GateB-Proposal-round1.md` ~ `round4.md` 及各 `-close.md`。阶段状态：M2.1/M2.2 冻结；M2.3/M2.4 待执行（不取消、不改号）；M2.5 Gate C 已授权；M3.1 checkpoint 挂起。
- **M2.2.1 视觉开工约束（GPT round2 第三节）**：不再改 AI Client 数据模型，围绕现有 State 开发 Renderer。会话列表展示 conversations、切换只发对应 Command，不在 Renderer 另维护会话状态；消息按 messages 顺序渲染、按 blocks 类型区分文本/代码/附件；按会话 generationStatus 显示 thinking/generating/idle，按单消息 message.status 显示生成中表现；输入框属本地交互预览态，不得直接写 AppState，真正发送走 Story Runtime 可识别的 Command/现有交互入口；流式效果由 Story 事件按整数帧驱动，禁用 `setTimeout` 模拟打字；代码块/附件用确定性 UI，不依赖真实模型 API 或外部文件系统；完整视觉体验不得包装成已接入 GPT/Claude 等真实 AI 服务。
- 下一步：M2.2 视觉闭环已收口；**M3 Gate B round2.4 架构方案经 GPT 复核通过、允许冻结**（2026-12-16）。经 round1「有条件通过」→ round2「主体通过、12 项必改」→ round2.1「有条件通过、六项必改」→ round2.2「六项一致性缺口」→ round2.3「唯一补充旧版 target 兼容」→ round2.4「通过、允许冻结」六轮征询，最终冻结基线为 `docs/plan/M3-GateB-Proposal.md`（归档 `M3-GateB-Proposal-round1.md` 至 `round2.4-close.md`，现状梳理 `M3-GateA-current-state.md`）。**冻结裁定**：冻结范围 M3 Gate B round2.4 架构方案；Gate C 前置约束——把旧版 `candidate`/`cursor` 无前缀 target 的 Host 上下文兼容落点及测试 Z 断言写入 Gate C 任务书；**下一阶段仅授权 M3.0 Multi-System Runtime Foundation**；本轮不授权任何源码编码、依赖安装、完整双系统交互实现。M3.0 只做聚合 EngineState、DesktopContext、GuestSystemState、Session 引用、统一 Registry、系统级 allowlist、确定性 Fixture 初始化；特别禁止提前实现完整 Remote 连接生命周期、完整 Guest 鼠标/键盘路由、完整 GuestStage 交互、断开重连正式状态机。M3.0 验收报告须单独报告原有 244 测试是否全部保留、新增数量、新增覆盖范围、最终总数，不只报一个通过总数。正式 `windows-xp` Theme Tokens 留 M2.3；事件作用域 Schema 正式改造留 M4。应用文案/命名/图标/示例内容待甲方拍板，骨架内已留占位。
- **M3.0 Gate C 任务书范围复核已收口（2026-12-16）**：任务书草案外发 GPT round1 复核，结论「范围原则通过，不需重开 Gate B 架构讨论、不需重新设计 M3.0」；合入五处歧义澄清（A M1 兼容与内部迁移 / B Session 空引用语义 / C Allowlist 边界 / D 初始化原子性 / E PreviewState 边界 / F Guest 输入状态边界）与测试 Z `cursor` 独立兼容项后定稿为 `docs/plan/M3.0-GateC-Taskbook.md`；复核归档 `M3.0-GateC-Taskbook-round1.md`、`M3.0-GateC-Taskbook-round1-close.md`。补充约束均属 M3.0 范围澄清，不构成 M3.1–M3.5 提前授权；M3.0 验收通过后再单独授权 M3.1。
- **M3.0 地基编码完成（2026-12-16）**：聚合类型 / 确定性初始化与 Fixture / 单份 Registry + 系统级 allowlist / target 命名空间解析骨架与旧版兼容 / PreviewState 聚合适配落地；基线 15 文件 244 全保留，新增 38（aggregate 14、resolveTarget 17、allowlist 4、previewState +3），最终 18 文件 / 282 passed；typecheck / lint / vitest / 生产构建四件套全绿。未提前实现生命周期、输入路由、坐标变换、GuestStage 交互、M4 Schema、M2.3 Token；未改 M1/M2.2.0 冻结契约，无新依赖。验收报告 `docs/plan/M3.0-GateD-acceptance.md`。
- **M3.0 GPT 实现复核收口（2026-12-16，PASS，正式冻结）**：round1「有条件通过、暂不冻结」四项必处理 + 两建议；round2 全部落实——Guest 实例两层存在性校验（`guestAppIdsBySystem`）、旧版 candidate/cursor/mouse.move 实际 Host 归约行为测试 + Guest 隔离测试、状态权威关系落档、Legacy/Fixture 深层引用隔离（structuredClone）。基线 244 全保留，round2 补 8 项（aggregate +2、resolveTarget +2、reducer +4），最终 18 文件 / **290 passed**。**状态权威正式采用定位 A**：M3.0 聚合结构为多系统 Runtime 结构基础，尚未接管正式 Event Reduction，旧单桌面 Reducer 暂保唯一实际归约权威；后续聚合 Reducer 迁移须在对应阶段明确输入/分发/输出/兼容，不得长期保留两套独立正式权威。冻结基线含聚合结构、Host/Guest 独立容器、Session 引用、单一 Registry + allowlist、确定性 Fixture、Resolver 两层校验、旧版 Host 兼容语义、引用隔离、Preview/Engine 隔离。**允许进入 M3.1「Remote Session Lifecycle — 远程会话生命周期」Gate A 方案评审，尚未获得编码授权**；M3.1 禁止越界 M3.2 Viewport、M3.3 Pointer Routing/Capture、M3.4 Guest Keyboard Routing、M3.5 双系统演示、M4 Schema、XP Luna Blue Token、真实 RDP/外部协议、改动 M1 语义与 M3.0 冻结结构。复核归档 `M3.0-GateD-impl-review-round1.md` / `-round1-close.md`、`-round2.md` / `-round2-close.md`。
- **M3.1 Gate A 现状梳理已收口（2026-12-16，提交 `720e4e8`）**：只读核对 Remote 四态状态机 / 聚合地基 / 归约链路 / 解析骨架 / Preview / Schema 现状与缺口，落盘 `M3.1-GateA-current-state.md`，未授权编码。
- **M3.1 Gate B 方案征询三轮收口（2026-12-16，Frozen）**：round1「有条件通过」→ round2「接近冻结，待四项补充」→ round3「Gate B 正式通过、允许冻结、允许进入 Gate C」。冻结方向 β：M3.1 受限的 Remote Session 生命周期事务协调入口；保留 M1 旧 Reducer 作为 Host 旧状态迁移权威，不改其公开契约，不提前完成 M3.3/M3.4 完整多系统事件归约迁移。已冻结要点：Session 预置、succeeded 显式提供 sessionId + guestSystemId、Guest 默认配置确定性常量、succeeded 跨对象原子事务、Guest 完整状态保留（断开不清空、重连不重建/不覆盖/不换 ID）、Remote App State 为连接状态唯一权威、Session 只读派生投影、Preview 与 Story Engine 共享完整聚合协调入口、聚合状态 ↔ 旧 EngineState Host 提取/合并适配契约、Story 逐帧连续归约与 seek 确定性、Remote 六命令统一入口、新旧 succeeded Schema 兼容策略、投影联合结果类型。**暂不授权跳过 Gate C 直接编码**；冻结 ≠ 代码已实现 ≠ 测试已通过，M3.0 290 基线继续有效。归档 `M3.1-GateB-Proposal-round1.md` / `-round1-close.md`、`-round2.md` / `-round2-close.md`、`-round3.md` / `-round3-close.md`；唯一实施依据为 round3 稿与本次冻结裁定。下一步：编制《M3.1 Gate C 实施任务书》。
- **M3.1 Gate C 任务书范围复核收口（2026-12-16，有条件通过，定稿待编码授权）**：任务书草案外发 GPT round1 复核，结论「范围原则通过，不推翻架构方向、不重开 Gate B」；九项复核中 1/2/4/5/6/8/9 通过，3 补 B、7 补 C。合入四项补充后定稿为 `docs/plan/M3.1-GateC-Taskbook.md`：**补充 A** 事件分流安全边界（Host 事件委托旧 Reducer、Remote 六命令进生命周期路径、Guest 目标与未授权多系统事件确定性拒绝、不 fallback Host）；**补充 B** Remote Definition 拒绝契约（拒绝不提交候选、成功也由聚合入口统一提交、非法 target/未知命令确定性拒绝、区分「接受但状态未变」与「拒绝」，错误码以 `reduce` 真实返回契约为准）；**补充 C** 旧事件拒绝后播放语义（兼容解析可加载、缺字段事件事件级拒绝状态不变、后续合法事件继续归约，不等同 Schema 解析失败）；**补充 D** Guest 完整状态重连测试（比较完整聚合状态、深层状态不重置、不得重新初始化后恢复外层 ID 伪造保留）。Schema 定稿采用兼容解析入口 + 协调层关联字段严格校验（现有 `schemaVersion` 为固定字面量、无版本分支，不自行假设版本字段）。复核归档 `M3.1-GateC-Taskbook-round1.md`、`M3.1-GateC-Taskbook-round1-close.md`。**M3.1 编码暂未授权**：四项补充落实核对后才签发 Gate C 编码授权；M3.0 290 基线继续有效。
- **M3.1 Gate C 定稿复核收口（2026-12-16，Authorized，编码授权签发）**：定稿任务书回发 GPT 逐项核对，裁定「四项补充全部落实、Schema 兼容入口符合要求、无版本字段假设」，**Gate C — Authorized / Final Approved**，正式授权开始 M3.1 编码；M3.0 290 项基线全部保留、不允许新增依赖。执行约束：Definition 拒绝以返回原引用的真实源码契约为准，引用相同不等同所有业务失败；新增错误码依实际 Definition 分支确定；Guest 目标事件拒绝不入旧 Host Reducer；Story 与 Preview 走同一完整聚合协调入口；Schema 兼容解析与协调层关联校验分层；冻结契约无法实现先提交变更说明不自行扩范围。交付报告须含 8 项（文件清单与职责、六命令统一入口与原子事务说明、Story 连续归约/Preview 适配说明、Schema 落地、290 保留情况、新增测试数量/分组/总数、四件套结果、未实现项与已知问题）。归档 `M3.1-GateC-Taskbook.md`、`M3.1-GateC-Taskbook-final-close.md`。**本次签发的是编码授权，不是实现验收通过**；下一关 M3.1 Gate D 实现交付与验收复核。
- 外部策划已出 M2.1 任务书（归档 `docs/plan/M2.1_taskbook_raw.md`）；**Gate A 源码调研已完成**（交付 `docs/research/M2.1-Win11-OpenSource-Research.md`，基线 107 passed 未变，未改主工程代码/依赖/主题）；**Gate B 方案经两轮复核收口**：第一轮"有条件通过"（D1–D7/E1/E2），第二轮"架构方向通过、修正 6 处细节后批准 Gate C"，6 条准入修订已纳入 `docs/plan/M2.1-GateB-Proposal.md`（归档 `M2.1-gpt-gateb-review.md`、`M2.1-gpt-gateb-review-round2.md`）；方案经人工最终批准前不进 Gate C 编码。

### M2.1 执行关卡（Gate A–D）

- **Gate A 源码调研（只读）**：只读当前工程真实组件 / 主题 / WM 接口；克隆 Win11React、windows-11-web-ui 到工程目录之外的临时位置研究组件树、状态管理、窗口 / 任务栏 / 开始菜单实现、CSS Token、成熟度与许可证。禁止改主工程代码、装依赖、建业务组件、改 package.json、改 M1 模块或现有主题。交付 `docs/research/M2.1-Win11-OpenSource-Research.md`（含项目对比、源码证据 commit/路径/函数、可借鉴 / 需适配 / 禁迁移三类清单、风险）。
- **Gate B 方案审核**：基于研究报告提交目标组件树、Win11 Token 设计、主题注册方案、现有 WM 复用映射、新增 / 修改文件清单与原因、测试与视觉验收计划、风险。**人工审核通过前不改任何工程代码**；方案不通过只改方案，不边改边编码。
- **Gate C 正式编码**：方案通过后按方案实现。若发现 WM 不满足需求、要改 M1 契约、要新状态模型、要引第三方依赖或扩大阶段范围，暂停并提交变更说明等审核，不自行扩范围。
- **Gate D 验收**：typecheck / lint / test / build 四件套 + 新增测试；Electron 真实运行截图（完整桌面 / 开始菜单 / 多窗叠放 / 任务栏活动态 / 最大化 / 最小化 / 非活动态）+ 交互录屏。视觉验收与工程测试分开评估，测试全绿 ≠ 视觉通过。

**M2.1 范围**：Win11 壁纸、桌面图标与选中态、居中任务栏、开始菜单、系统托盘（仅视觉）、Win11 窗口外观、基础桌面交互（拖动 / 缩放 / 最小化 / 最大化 / 还原 / 关闭 / 任务栏联动 / 图标与开始菜单启动应用）。浏览器、AI 客户端、文件管理器、远程控制软件的完整外观与交互留 M2.2；Snap 吸附、虚拟桌面、真实搜索、真实系统 API、Host/Guest 输入转发不在本阶段。

**审核五项重点**：① 是否真看两个项目源码而非复述 README；② 是否找到当前工程真实 WM 调用接口；③ 是否正确复用 `listTaskbar` 与 `taskbarClickAction`；④ Win11 Token 与 XP 主题是否隔离；⑤ 修改范围是否受控、不碰 M1 核心模块。

**Gate A 核验结论（2026-12-16，clone 深读，commit 证据见研究报告）**：`blueedgetechno/win11React` clone 成功，commit `afb02e79`（2024-08-11），CC0-1.0，React 18 + Redux 4.2 + Sass，命令式窗口状态（`size/hide/max/z/dim`、独立 z 层级），拖动缩放为 DOM 直改；视觉/布局可借鉴，状态机与 Redux 禁迁移。`gbFinch/windows-11-web-ui` clone 成功，commit `3d73c3a`（2026-02-28，**实际仅 1 条提交**，GitHub 旧页面"3 commits"已过时），MIT，React 18 + TS + Vite + @fluentui/react-icons，无状态库，App 本地 useState；独立 `zIndex` 禁迁移，Token 分组/组件拆分可借鉴；任务栏图标与开始菜单点击在源码中**未接线**，9 个测试文件仅回调/渲染级。`Disdero/win11React` 别名未复现（blueedgetechno 直连成功）。Fluent UI 仅读公开 Token 规范，未装包。

**Gate B 收口结论（2026-12-16，两轮复核）**：方案方向正确，不重开 M1、不引新运行时、不加第三方依赖。第二轮准入修订 6 条：① `screenToLogical` 区分浏览器 client 坐标与 Viewport 局部坐标（带 `rect.left/top`）；② 补 `logicalToScreen` 反向转换与往返一致性测试；③ PreviewState 初始化建立深层独立状态（定义可共享、实例状态不可共享）；④ 补 AppState 嵌套对象隔离测试；⑤ OverlayLayer 点击不穿透底层窗口；⑥ WindowShell 不硬编码依赖 Win11 Tokens，保持 Host/Guest 共享兼容。Gate C 范围严格限定：Win11 主题基础定义与 Tokens、HostViewport + 1920×1080 逻辑画布、Host 桌面/图标/任务栏、开始菜单、Host 窗口层、预览状态隔离、对应测试与 Electron 截图。完成标准：可实际操作的 Win11 桌面（开窗/拖动/切焦点/最小化/恢复/开始菜单，交互在确定逻辑坐标体系内运行），非一张壁纸图。

### 遗留优先级（均不阻塞 M2.1，不回头改 M1）

| 遗留   | 内容                                                                                                                         | 优先级 / 处理时机                                                                                            |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 遗留 1 | 动态新建窗口 Schema 校验：target 须出现在 scene.windows 声明                                                                 | 低；M4 设计完整 Story Schema 时统一处理（静态预声明 / 动态创建 / ID 唯一 / AppInstance 对应 / 关闭保留状态） |
| 遗留 2 | 确定性 seek 增强验证：动态窗任意帧一致、反复关开不丢状态、实例间不污染、不同 seek 顺序结果一致；需校验完整引擎状态而非仅画面 | 中；M4/M5 正式回放与渲染验收前设专门用例                                                                     |
| 遗留 3 | 本地 WM 预览态不逐帧跟随剧情 open/close                                                                                      | 中；M2 标明预览边界、M4 明确三态（见 2.5），M5 前统一渲染入口                                                |

### 走向双时代视觉需规避的风险

1. **Host 是真桌面场景，不是固定背景图**：须具备桌面图标、任务栏、开始菜单、多个独立窗口与拖动 / 切换 / 最小化 / 最大化，可在 AI 客户端与远程窗口之间来回切换；Host 窗口管理不能只为远程控制窗口服务。
2. **不做一套 CSS 换皮**：Host/Guest 分层、各自主题作用域；不在单个组件堆砌 `if (isXP)` / `if (isWin11)` 条件判断。
3. **三分辨率不混淆**：Host 1920×1080、Guest 1280×720、Remote 独立视口；现有 1280×720 仅为旧预览画布（见 2.4）。
4. **M2.1 先建 Win11 主题基础**：在 theme-runtime 增加 windows-11 主题与作用域，不让 Host 沿用 XP 主题定义。
5. **M2.1 不提前做完整现代应用**：只做壁纸 / 图标 / 开始菜单 / 居中任务栏 / 窗口外观 / 多窗层级 / 基础交互；浏览器、AI 客户端、文件管理器、远程软件完整视觉与交互放 M2.2。
6. **素材不与窗口结构耦合**：按分层目录组织，版权授权单独确认（见 2.6）。

**待验证（不阻塞 M2.1）**：

- 共用原语（WindowShell/WindowFrame/Taskbar 等）在分层组件中的具体抽取粒度，M2.1 设计时定。
- 主题 Token 清单按 Win11 / XP 各自视觉规范细化，M2.1 / M2.3 分别落。
