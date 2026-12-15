# Desktop Story Studio 交接主计划（M0–M10 路线 + 双 OS 架构）

> 本文件是项目唯一主文档，给接手方（人 / AI）通读，路线、架构、约束、当前位置都在这里。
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

**爽点来源**：现代 AI（GPT/Claude 等）与过去技术水平在同一画面对照；主角在两个时代之间自由切换。所有剧情保留三个视觉空间：现代主机空间、远程连接空间、过去电脑空间。

## 二、阶段与必须交付的实际成果

| 阶段 | 名称 | 必须交付的实际成果 | 状态 |
| --- | --- | --- | --- |
| M0 | 工程基础 | pnpm monorepo、Electron + React + TypeScript、安全隔离、Lint/测试/日志/Git 基线 | ✅ 已完成 |
| M1 | 核心运行时 | 可执行剧情的基础引擎：Story Runtime、App Runtime、Window Manager、Desktop Runtime、确定性状态管理、应用生命周期 | ✅ 已完成（D 验收通过） |
| M2 | Dual OS Visual Foundation（双系统视觉基础） | 三套视觉空间各自成形并能嵌套：Win11 Host 桌面、远程控制软件外观、XP Guest 桌面、双系统嵌套演示 | 🔶 架构边界修订中，未编码 |
| M3 | Remote Session + App Runtime | Host/Guest 双实例隔离；鼠标键盘输入转发；远程分辨率与缩放；XP 内 QQ/记事本/浏览器等应用；连接事件与应用事件 | ⬜ 未开始 |
| M4 | Story Project + Timeline | 双系统剧情 Schema；Host / Remote Session / Guest 三类事件；角色、场景、镜头、剧情时间轴；AI 对话与远程桌面事件统一编排 | ⬜ 未开始 |
| M5 | Deterministic Video Renderer | 双系统嵌套渲染；窗口层级与缩放；鼠标轨迹；音画同步；MP4 导出；批量渲染 | ⬜ 未开始 |
| M6 | AI-Assisted Story Creation（零 API） | 免费网页 AI 辅助创作、结构化剧情导入、校验与修复建议 | ⬜ 未开始 |
| M7 | AI Asset Workflow（零 API） | 人物/头像/场景/AI 素材管理与复用，人物一致性 | ⬜ 未开始 |
| M8 | Visual QA + Human Review | 双桌面视觉检查、剧情连续性、渲染质量、人物一致性、音画同步与人工审核 | ⬜ 未开始 |
| M9 | Studio 创作界面 | 项目管理、剧情编辑、素材管理、时间轴、预览、渲染任务、导出 | ⬜ 未开始 |
| M10 | 产品发布 | 主题/应用扩展、稳定性、安装包与正式发布 | ⬜ 未开始 |

## 三、M1 子阶段（已正式关闭）

- M1.1.1 整数帧与 Story Schema ✅
- M1.1.2 App Runtime 架构 ✅
- M1.1.3-A Window Manager ✅
- M1.1.3-B Desktop Runtime ✅
- M1.1.3-C Story Runtime 集成 ✅
- M1.1.3-D Renderer 视觉适配与窗口交互 ✅（验收通过，M1 关闭）

**纪律**：M1 已关闭，**不再追加** M1.1.3-E/F、M1.1.4 等子阶段。M1 已验收的 WM/Desktop/App Runtime 实现将作为 Guest（及未来 Host）复用的基础，不废弃。

## 四、M2 子阶段（Dual OS Visual Foundation）

> 顺序原则：先定双系统整体构图，再分别细化；不在视觉阶段提前改造 Runtime。旧版"单纯做 XP 桌面"的 M2.1 任务书已作废。

- **M2.1** Windows 11 Host 桌面视觉与基础交互：Win11 壁纸/图标/居中任务栏/Mica 圆角窗口/现代窗口基础交互。
- **M2.2** Win11 现代应用窗口 + 远程控制软件外观：浏览器/AI 客户端/文件管理器等现代窗；远程软件工具栏（质量/分辨率/颜色/帧率/显示器/快捷键/鼠标/全屏/连接状态）与设备卡片。
- **M2.3** Windows XP Guest 桌面视觉：Bliss 壁纸、Luna Blue 标题栏/任务栏/3D 控件、经典图标、QQ 2005–2006 面板与聊天窗（仅视觉载体，完整功能留 M3）。
- **M2.4** 双系统嵌套综合演示：Win11 多现代应用 → 打开远程软件 → 窗内显示 XP → Host 可切到 AI 再切回 → XP 窗口可交互；两套任务栏与窗口层级互不干扰。

### 视觉基准（不可混搭）

- **Host Win11**：深蓝蓝色花壁纸、居中深色任务栏、圆角 Mica/半透明窗口、现代扁平化控件。
- **Remote 外框**：现代远程客户端工具栏，远程画面内嵌其中。
- **Guest XP**：SP2 + Luna Blue + 2005～2006 经典 QQ；禁止混入 Win7/10 原生视觉、现代扁平化、2010 后 QQ、MSN 语言。
- 商标/皮肤/头像/经典表情/音效不可随工程分发；用自创品牌与 AI 生成/自制素材重建年代感。

## 五、状态结构演进示意

> 现有 M1 的 `EngineState { desktop, apps, candidate, mouse }` 是单桌面模型；未来扩展为多系统聚合。字段名为示意，落地时以 Schema 评审为准，不要求现在直接改源码。

```ts
interface EngineState {
  host: HostDesktopState;
  remoteSessions: Record<SessionId, RemoteSessionState>;
  guestSystems: Record<GuestId, GuestSystemState>;
  candidate: CandidateState;
  mouse: MouseState;
}

interface HostDesktopState {
  desktop: DesktopState; // 复用现有 WM + 图标聚合
}

interface GuestSystemState {
  osType: "windows-xp";
  desktop: DesktopState; // 独立 WM 状态实例
}

type SessionStatus = "disconnected" | "connecting" | "connected";

interface RemoteSessionState {
  id: string;
  status: SessionStatus;
  guestSystemId: string;
  deviceName: string;
  deviceId: string;
  viewport: {
    width: number;
    height: number;
    scaleMode: "fit" | "fill" | "actual";
  };
}
```

## 六、复用与隔离原则（硬约束）

1. **复用代码、独立实例**：Host 与 Guest 复用同一套 Window Manager / Desktop Runtime / App Runtime 实现，但各自持有独立 `WindowManagerState`、独立 App 状态表、独立注册表上下文。
2. **不复制两套窗口管理**：禁止为 Win11 另写一套互不兼容的 WM；差异通过主题 Token 与控件层表达。
3. **Guest 隔离**：XP 内打开/拖动/关闭窗口、点击 Guest 任务栏，只改 Guest 的 WM 与 App 状态，不向外冒泡到 Host。
4. **Host 隔离**：Host 窗口操作不触碰 Guest 状态。
5. **会话层只做连接与转发**：Remote Session 不持有 Guest 业务状态，只记录连接关系、视口与输入路由。
6. **确定性**：所有系统状态由剧情事件按整数帧归约；不引入真实时间/随机数。

### M1 现有代码映射

| 现有能力 | 未来归属 |
| --- | --- |
| Window Manager 纯函数状态机 | Guest 与 Host 共用，各持实例 |
| Desktop Runtime 聚合（图标 + WM） | 各系统独立一份 |
| App Runtime / AppRegistry | Guest 先复用；Host 现代应用后续按同契约扩展 |
| Story Runtime 帧归约 | 扩展为聚合 host/remoteSessions/guestSystems |
| theme-runtime 主题 Token | 扩展为多主题：windows-xp（Guest）、windows-11（Host） |
| Studio Stage/WindowShell | 演进为支持嵌套层级的渲染层（Host 窗 → 会话画面 → Guest 窗） |

## 七、输入路由与坐标换算

### 7.1 路由判定

- 指针/键盘事件先命中当前所在空间：
  - 落在 Remote 会话画面区内 → 路由到 Guest；
  - 落在 Remote 工具栏/窗外、Host 桌面或 Host 应用 → 留在 Host。
- 键盘快捷键（如 Alt+F4）按当前焦点空间路由，不得跨空间触发。

### 7.2 坐标换算（Guest 画面被等比缩放居中显示时）

设 Host 远程窗口内坐标 `(xh, yh)`，远程画面显示偏移 `(ox, oy)`，缩放比例 `s`，Guest 桌面分辨率 `(Wg, Hg)`：

```
xg = (xh - ox) / s
yg = (yh - oy) / s
```

- `xg, yg` 再夹取到 Guest 桌面边界后，交给 Guest 的 WM/应用。
- 鼠标移动、点击、拖拽、双击、右键、键盘输入都走同一套路由与换算。

### 7.3 必须防止的串扰

- 在 XP 内拖窗口 → 不移动外层远程窗口。
- XP 内 Alt+F4 → 不关闭整个 Electron/Host 窗口。
- Guest 任务栏点击 → 不影响 Host 任务栏。
- Host 鼠标位置与 Guest 鼠标位置不混为一谈（两套光标各自独立）。

> 输入转发、双实例隔离、远程分辨率/缩放属 **M3** 范围；M2 只做视觉与嵌套构图，不实现转发逻辑。

## 八、硬约束与原则

1. **零预算**：零付费订阅、零付费 API、零付费素材；免费网页 AI（ChatGPT/豆包电脑版含生图）、Inkscape/GIMP/Blender/DaVinci 免费版；本地模型 M2 不安装，后续按显卡/RAM 再评估。
2. **先 GitHub 找参考，找不到再自研**：许可/成熟度/契合度三维评估，分"直接引用 / 只读借鉴 / 自研"；不 fork 整套复古 OS，不替换已验收 Runtime。调研见 `REFERENCE_PROJECTS.md`。
3. **剧情内容与视觉表现分离**：AI 只生成结构化 Story JSON，不生成 React 源码；AI 生图只做素材供应链；窗口边框/按钮/菜单/文字/任务栏/输入框一律 React/CSS/SVG 绘制。
4. **复用而非复制**：见第六节；不得复制出两套互不兼容的窗口管理代码。
5. **每阶段独立验收**：交付可运行实际成果，不只交目录/空壳/方案；视觉质量是独立验收条件，测试全绿 ≠ 界面精致。
6. **不推翻已验收模块**：不改 M1.1.1 整数帧/Schema 核心，不推翻 M1.1.2 与 A/B/C/D 已验收代码；增量小步交付。
7. **确定性**：剧情状态不引入真实时间/随机数；渲染按帧可复现。
8. **输入路由正确**：点击远程画面内输入进 Guest，点击远程窗外留在 Host；Guest 内操作不得操控 Host（详见第七节）。
9. **分步交接留档**：每阶段验收通过后，先把固定交付稿 `docs/HANDOFF_FOR_AI.md` 快照到 `docs/handoffs/<里程碑编号>.md` 归档，再更新交付稿到最新；交接稿为纯文字自包含，供手动整段复制给外部 AI，不引用本地文件或图片。

## 九、阶段边界（避免越界）

- **M2**：只做三套视觉与嵌套构图，不改造双实例 Runtime，不做输入转发，不做完整 QQ 功能。
- **M3**：双实例隔离、输入转发、坐标换算、远程分辨率/缩放、Guest 内应用交互。
- **M4**：双系统剧情 Schema 与三类事件编排。
- **M5**：嵌套确定性渲染与 MP4 导出。

## 十、当前位置与待评审开放点

- M1 已关闭（107 测试绿，typecheck/lint/test/build 四件套通过）。
- 当前：**M2 总体架构与阶段边界修订**，先落档决策，不立即编码双系统 Runtime。
- 下一步：本文件评审通过后，从 **M2.1 Win11 Host 桌面视觉**开始；M2.4 完成即停，不提前进 M3。

**待评审 / 待验证**：

- Host 与 Guest 是否共用同一 Stage 渲染骨架，还是分层组件（HostStage / RemoteSessionView / GuestStage）——M2.1 设计时定。
- 多远程会话是否首期支持（当前示意支持 `remoteSessions` 字典，M2 先单会话演示）。
- 主题 Token 如何同时表达 Win11 与 XP 两套视觉规范，不互相污染。
