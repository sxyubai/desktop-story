# 交接稿（固定复制入口）

> **工程内规则（不需复制给 AI）**：本文件是唯一对外复制入口；每阶段验收通过后，先把当时正文快照到 `docs/handoffs/<里程碑编号>.md` 归档，再更新本文件到最新。历史快照见 `docs/handoffs/`。
>
> **复制方式**：从下方「▼ 给 AI 的正文」起，整段复制到 GPT 即可。正文为纯文字自包含，不依赖本地文件或参考图片。

---

## ▼ 给 AI 的正文

### 一、项目是什么

**Desktop Story Studio**：一个程序化桌面剧情视频引擎。用代码模拟桌面，由 Story JSON 驱动窗口、聊天、鼠标、输入法与剧情事件，确定性渲染为 MP4；后续由 AI 按自然语言生成剧情 JSON 自动出片。**不是**做完整操作系统模拟器，也不使用视频生成模型出片。

**产品定位（已拍板，双时代嵌套）**：现代 Windows 11 主机通过远程控制软件（ToDesk / UU 远程风格）意外连入一台过去的 Windows XP 电脑，现代 AI（GPT / Claude 等）与年代差构成剧情爽点。最终视频同一画面存在三个嵌套空间，且 Host 是**完整可交互**的现代桌面，不是 XP 的静态背景装饰。

### 二、当前进度

- **M0 工程基础**：已完成。pnpm monorepo、Electron + React 18 + TypeScript 5.6 + Vite 5、安全隔离、ESLint / Prettier / Vitest / 日志 / Git 基线。
- **M1 核心运行时**：已完成并关闭，107 个单元测试通过、类型检查通过。已验收模块不废弃，作为 Guest 与未来 Host 的复用基础。
- **M2 Dual OS Visual Foundation**：架构评审已通过（主计划 V1.1），**尚未编码**，准备从 M2.1 开始。旧的"单纯做 XP 桌面"的 M2.1 任务书已作废。

技术环境：Node v22、pnpm 9、Windows；出片所需 FFmpeg、Remotion 尚未安装，留待 M5。

### 三、三层产品形态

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

1. **Host Runtime**：管理现代桌面状态、现代窗口与应用，可开 / 关 / 拖 / 最小化 / 切换窗口。
2. **Remote Session**：Host 上的普通应用窗口，负责连接关系、设备 ID / 名称、远程画面视口、分辨率 / 缩放、全屏 / 窗口化、输入转发与连接异常（黑屏 / 延迟 / 断开）语义；不持有 Guest 业务状态。
3. **Guest Runtime**：管理过去电脑的独立桌面、任务栏、窗口、QQ / 记事本 / 浏览器等应用状态；Guest 窗口操作只影响 Guest，不向外冒泡到 Host。
4. **Story Runtime**：统一按帧调度三类事件（Host / Remote / Guest），保证确定性。

爽点来源：现代 AI 与过去技术水平在同一画面对照，主角在两个时代之间自由切换。剧情始终保留三个视觉空间：现代主机空间、远程连接空间、过去电脑空间。

### 四、M1 已验收的可复用能力（不得推翻）

- **Window Manager 纯函数状态机**：open / close / focus / minimize / maximize / restore / move / resize；窗口层级由顺序数组派生（末尾为栈顶），无独立 zIndex；带状态不变量校验。move / resize 仅 normal 状态生效。
- **Desktop Runtime**：聚合桌面图标 + WM 状态。
- **App Runtime / AppRegistry**：实例化注册表，应用与窗口解耦；关闭窗口不销毁应用状态，重开复用，不重复初始化。
- **Story Runtime**：整数帧、事件调度、纯函数状态归约、可按帧 seek（相同输入相同输出）。
- **三个内置应用契约**：Chat `{ messages }`、Notepad `{ lines }`、LogTable `{ headers, rows }`。
- 依赖方向：window-manager → desktop-runtime → story-runtime；studio 渲染层依赖 core / app-runtime / story-runtime / theme-runtime / window-manager。

### 五、已拍板的架构决策（V1.1 评审确认）

**1. Stage 采用分层组件，不用单一递归 Stage。** Host 与 Guest 拆分层组件，底层复用共同渲染原语；复用组件、不复用视觉表现；复用运行时代码、不共享运行时状态。不把整个 Host/Guest Stage 做成一个组件靠条件判断切主题。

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

**2. 首期只支持一个远程会话。** 数据结构保留 `remoteSessions` 字典，具备多会话扩展能力，但不提前实现多会话；M2 只做一个 Remote Control App 与一个 Guest，M3 先完成单会话完整输入转发。

**3. Theme Token 作用域隔离。** 主题变量按作用域声明，禁止 XP 与 Win11 同名变量互相覆盖：

```css
[data-theme="windows-11"] { --window-radius: 12px; --window-titlebar-height: 40px; }
[data-theme="windows-xp"]  { --window-radius: 7px;  --window-titlebar-height: 30px; }
```

HostStage 根节点声明 Win11 主题，GuestStage 根节点声明 XP 主题；Guest 内部主题不污染 Host；不用全局 CSS 选择器随意覆盖两套系统；共用控件通过主题变量实现不同外观。

**4. Host / Guest / Remote Viewport 独立分辨率与坐标系。**
- Host：自有逻辑分辨率（设计稿 1920×1080），独立布局与窗口坐标。
- Guest：自有逻辑分辨率（1280×720），独立桌面坐标与窗口布局。
- Remote Session：自有显示视口；Guest 画面在视口内等比缩放，缩放不改变 Guest 原始窗口几何。
- 最终渲染再把三个空间组合到输出画布。
- 视口变换集中处理（明确的视口变换结构），不在各窗口组件里零散计算缩放比例。

### 六、架构原则（硬约束）

1. **复用代码、独立实例**：Host 与 Guest 复用同一套 WM / Desktop / App Runtime 实现，但各自持有独立 WM 状态、独立应用状态表、独立注册表上下文。**禁止**为 Win11 另写一套互不兼容的窗口管理；差异通过主题 Token 与控件层表达。
2. **双向隔离**：XP 内打开 / 拖动 / 关闭窗口、点 Guest 任务栏，只改 Guest；Host 窗口操作不触碰 Guest。
3. **会话层只做连接与转发**：Remote Session 不持有 Guest 业务状态。
4. **确定性**：所有系统状态由剧情事件按整数帧归约；不引入真实时间 / 随机数。

**状态结构演进示意（字段名仅示意，落地以 Schema 评审为准）**

```ts
interface EngineState {
  host: HostDesktopState;
  remoteSessions: Record<SessionId, RemoteSessionState>;
  guestSystems: Record<GuestId, GuestSystemState>;
  candidate: CandidateState;
  mouse: MouseState;
}

interface HostDesktopState { desktop: DesktopState; }
interface GuestSystemState { osType: "windows-xp"; desktop: DesktopState; }

type SessionStatus = "disconnected" | "connecting" | "connected";

interface RemoteSessionState {
  id: string;
  status: SessionStatus;
  guestSystemId: string;
  deviceName: string;
  deviceId: string;
  viewport: { width: number; height: number; scaleMode: "fit" | "fill" | "actual" };
}
```

### 七、输入路由与坐标换算（M3 落地）

- **路由判定**：指针 / 键盘先命中当前空间——落在 Remote 会话画面区内 → 路由到 Guest；落在 Remote 工具栏 / 窗外、Host 桌面或 Host 应用 → 留在 Host。快捷键（如 Alt+F4）按当前焦点空间路由，不跨空间触发。
- **坐标换算**（Guest 画面被等比缩放居中显示时）：设 Host 远程窗口内坐标 `(xh, yh)`，画面偏移 `(ox, oy)`，缩放比 `s`：

```
xg = (xh - ox) / s
yg = (yh - oy) / s
```

再把 `xg, yg` 夹取到 Guest 桌面边界后交给 Guest 的 WM / 应用。点击、拖拽、双击、右键、键盘都走同一套路由与换算；视口变换集中处理，不零散计算。

**必须防止的串扰**：XP 内拖窗不带动外层远程窗；XP 内 Alt+F4 不关 Host 窗口；Guest 任务栏点击不影响 Host 任务栏；Host 与 Guest 光标各自独立、不混用。

> 输入转发、双实例隔离、远程分辨率 / 缩放属 **M3**；M2 只做视觉与嵌套构图，不实现转发逻辑。

### 八、M2 子阶段、交互边界与视觉基准

**子阶段**
- **M2.1** Windows 11 Host 桌面视觉与基础交互：Win11 壁纸、桌面图标、居中任务栏、开始菜单、现代窗口外观；窗口拖动 / 最小化 / 最大化 / 切换；多窗口同时显示；为未来 Remote Control App 预留正常应用窗口位置与嵌套能力。
- **M2.2** Win11 现代应用窗口 + 远程控制软件外观：浏览器 / AI 客户端 / 文件管理器等现代窗；远程软件工具栏（质量 / 分辨率 / 颜色 / 帧率 / 显示器 / 快捷键 / 鼠标 / 全屏 / 连接状态）与设备卡片。
- **M2.3** Windows XP Guest 桌面视觉：Bliss 风壁纸、Luna Blue 标题栏 / 任务栏 / 3D 控件、经典图标、QQ 2005–2006 面板与聊天窗（仅视觉载体，完整功能留 M3）。
- **M2.4** 双系统嵌套综合演示：Win11 多现代应用 → 打开远程软件 → 窗内显示 XP → Host 可切到 AI 再切回；两套任务栏与窗口层级互不干扰。**M2.4 是视觉闭环，不是完整产品闭环。**

**M2 / M3 交互边界（避免 M2 偷偷演变成 M3）**

| 能力 | M2 | M3 |
| --- | --- | --- |
| Host 窗口拖动、切换 | 实现 | 保留 |
| 远程窗口内部展示 XP | 实现 | 保留 |
| Guest 窗口视觉操作演示 | 可有限实现 | 完整实现 |
| Host 点击远程画面转发至 Guest | 不实现 | 实现 |
| Guest 独立状态实例 | 不要求正式接入 | 实现 |
| Guest 鼠标键盘输入隔离 | 不实现 | 实现 |
| 坐标缩放与换算 | 不实现 | 实现 |

M2.4 可用预设 Guest 场景展示多个 XP 窗口，但不能宣称已完成远程输入路由；M2 的 Host 交互可实现视觉预览所需本地交互状态，但不得包装成正式双系统 Story Runtime。

**视觉基准（不可混搭）**
- Host Win11：深蓝蓝色花壁纸、居中深色任务栏、圆角 Mica / 半透明窗口、现代扁平化控件。
- Remote 外框：现代远程客户端工具栏，远程画面内嵌其中。
- Guest XP：SP2 + Luna Blue + 2005～2006 经典 QQ；禁止混入 Win7/10 原生视觉、现代扁平化、2010 后 QQ、MSN 语言。

### 九、硬约束与选型原则

1. **零预算**：零付费订阅、零付费 API、零付费素材；用免费网页 AI（含生图）、Inkscape / GIMP / Blender / DaVinci 免费版；本地模型 M2 不安装，后续按显卡显存 / RAM 再评估。
2. **先 GitHub 找参考，找不到再自研**：每个需求先检索成熟开源，再按三维评估——许可证（MIT / Apache-2.0 / BSD 宽松可引；GPL / 自定义单独评估；商业许可不贸然引入）、成熟度（星标 / 提交活跃度 / 测试覆盖 / 是否一次性项目）、契合度（React/TS/ESM、确定性纯函数方向、不带入重型依赖）。结论三选一：直接引用依赖 / 只读借鉴设计 / 自研。
3. **剧情内容与视觉表现分离**：AI 只生成结构化 Story JSON，不生成 React 源码；AI 生图只做素材供应链；边框 / 按钮 / 菜单 / 文字 / 任务栏 / 输入框一律 React / CSS / SVG 绘制。
4. **每阶段独立验收**：交付可运行实际成果，不只交目录 / 空壳 / 方案；视觉质量是独立验收条件，测试全绿 ≠ 界面精致。
5. **不推翻已验收模块**：不改整数帧 / Schema 核心，不推翻 M1 已验收代码；增量小步交付。
6. **确定性**：剧情状态不引入真实时间 / 随机数，渲染按帧可复现。

**已核验的选型要点（M2 / M5 用）**
- **M2 XP 控件首选参考**：XP.css（MIT，纯 CSS 无 JS，框架无关），用于标题栏、按钮、输入框、边框、阴影、配色规范。React95 仅作组件化与控件状态参考；其美术素材归 Microsoft，不直接搬。
- **M5 渲染候选**：Remotion（React 程序化视频框架）。免费资格：个人、≤3 人营利组织、非营利、评估阶段；当前个人 / 学生 / 本地离线渲染落在免费范围。Remotion 5.0 许可将调整，正式采用前必须再核对一次条款。
- **桌面 OS 模拟类项目**：只读思路借鉴（模块化组织、应用注册、资产清单做法），不 fork、不引整套依赖。
- **素材红线**：图标、系统字体、系统界面美术、商标 / 皮肤 / 头像 / 经典表情 / 音效不可随工程分发；走自制（React/CSS/SVG）、合法授权免费资源，或 AI 生成后人工确认。

### 十、下一步

从 **M2.1 Win11 Host 桌面视觉**开始；M2.4 完成即停，不提前进 M3。当前不编码双系统 Runtime，不做输入转发，不做完整 QQ 功能。

**待验证（不阻塞 M2.1）**：共用原语在分层组件中的抽取粒度；主题 Token 清单按 Win11 / XP 各自视觉规范细化。
