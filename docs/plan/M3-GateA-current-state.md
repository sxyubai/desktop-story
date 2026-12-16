# M3 Gate A — Remote Session + App Runtime 现状梳理（只读）

> 日期：2026-12-16。范围：M3「Remote Session + App Runtime」进入 Gate B 方案评审前的只读现状盘点。**本轮不改任何工程代码、依赖、主题与测试**；本梳理仅作为 Gate B 方案征询稿的事实依据。
> 授权边界：M3 当前只授权 **Gate B 架构方案设计与评审**，不是直接编码。GPT 实现复核 round1 已裁定 M2.2 正式关闭，结论归档 `M2.2.5-gpt-impl-review-round1-close.md`。
> 梳理方式：直接读取 monorepo 源码与 Studio 渲染层，对照 GPT 划定的五个核心问题逐条记录「现状 → 缺口 → 待裁定」。

## 1. M3 必须独立解决的五个核心问题（GPT 划定）

1. Guest DesktopState 的正式实例化与生命周期。
2. Guest WindowManager / App Runtime 的独立状态和 Registry 上下文。
3. Remote Session 与 Guest System 的引用关系及所有权边界。
4. Host→Guest 鼠标、键盘、双击、右键等输入路由。
5. Host 视口坐标到 Guest 逻辑坐标的转换，以及缩放、裁剪、分辨率变化。

架构原则（不可突破）：**Remote Session 负责连接、视口和输入路由；Guest System 拥有 Guest Desktop、WindowManager 和 App 状态。** 不让 Remote App 变成 Guest Runtime 父级，也不复制一套与现有 WM 不兼容的窗口管理器。

## 2. 现有代码可复用基础（已逐文件核对）

### 2.1 Window Manager（`packages/window-manager`）— 可直接复用
- 纯函数状态机，无 React / Electron / DOM / 真实时间 / 随机数依赖。
- 状态：`WindowManagerState { windows: Record<id, WindowInstance>, order: string[], activeId: string|null }`。
- 操作：`open / close / focus / minimize / maximize / restore / move / resize`；`validateWindowManagerState` 校验六条不变量（order 唯一、存在性、可见状态与 order 一一对应、activeId 有效）。
- 不可变更新：归约不改传入状态；实例几何深拷贝。
- 结论：**Host 与 Guest 可各持一份独立 `WindowManagerState` 复用同一套纯函数**，无需为 Guest 另写 WM。

### 2.2 Desktop Runtime（`packages/desktop-runtime`）— 可直接复用
- 状态：`DesktopState { windows: WindowManagerState, desktop: { icons: DesktopIcon[] } }`。
- `initDesktopState({ windows: WindowLayout[], icons })` 从静态场景布局迁移到运行期窗口实例（visible→normal，不可见→closed；z 升序入 order；初始 activeId 为栈顶）。
- 纯函数，不创建/删除应用状态（AppState 归 App Runtime + Story Runtime）。

### 2.3 App Runtime（`packages/app-runtime`）— 可直接复用
- `AppDefinition<State, Command> { appType, createInitialState(instanceId), reduce(state, command), toCommand(event)→Command|null }`。
- `AppRegistry`：类实例，内部 `Map`，**非模块级全局单例**；`register / get / has / list`；重复注册同名 appType 直接报错。不同注册表可注册同名类型、彼此隔离。
- `AppInstanceState { appType, instanceId, state }`。
- 既有内置定义：chat / notepad / logtable（M1 旧，定义与注册与测试保留）、aiclient / browser / file-explorer / remote-control（M2.2 现代应用）。
- 结论：**定义可共享、实例状态必须独立**；Registry 上下文隔离能力已具备。

### 2.4 Story Runtime（`packages/story-runtime/reducer.ts`）— 现状为单桌面模型
- `EngineState { desktop: DesktopState, apps: Record<instanceId, AppInstanceState>, candidate: CandidateState, mouse: {x,y} }`。
- `initialState(story, registry)`：由单份 `story.scene.windows` 构建 DesktopState，并按实例初始化 AppState。
- `getStateAtFrame(story, frame, registry)`：排序事件后逐帧归约；`applyEvent` 分流——窗口事件走 WM，候选条/鼠标走全局，其余事件经 `Definition.toCommand` 适配后 `reduce` 写回 `apps`。
- `validateStory`：事件 id 唯一、帧号合法、target 已在 windows 声明、应用已注册。
- 现状约束：事件 `target` 为单维字符串，**无 system / session / guest 作用域字段**；`mouse`、`candidate` 为全局单份。

### 2.5 坐标变换（`apps/studio/src/core/canvasTransform.ts`）— 仅第一层
- 逻辑画布固定 1920×1080（Host Win11）。
- `getCanvasTransform(containerW, containerH)` 算等比缩放与居中偏移；`screenToLogical`（client 坐标 + 容器 rect + 变换 → 逻辑坐标）；`logicalToScreen` 为严格配对反向；往返一致性已有测试。
- 现状：**只有 Host 逻辑画布 ↔ 浏览器容器这一层变换**；无「Remote 视口内画面 → Guest 逻辑坐标」的第二层。

### 2.6 Remote Control 状态（`packages/app-runtime/.../remote-control`）— 连接/视口模型
- `RemoteControlState { device: {name,id}, connectionStatus: "disconnected"|"connecting"|"connected"|"connection-error", errorMessage, viewport: { scaleMode: "fit"|"fill"|"actual", placeholderSceneId: string|null } }`。
- 归约：connect 仅 disconnected/connection-error→connecting；succeeded 仅 connecting→connected；failed 仅 connecting→connection-error；disconnect 仅 connected/connection-error→disconnected；connecting 不可断开；update-device 任意态换设备；set-viewport 任意态更新视口不改连接状态。
- 归约明确注释：**只拥有自身连接状态，不拥有 Guest DesktopState；成功/失败/断开全由事件确定，不触发网络**。
- 现状缺口：无 `guestSystemId` / `sessionId` 关联字段；`scaleMode` 目前只存配置，未参与任何坐标换算。

### 2.7 主题（`packages/theme-runtime`）
- `themes` 注册表登记 `windows-11`（正式 Token）与 `windows-xp`（M1 旧基础 ThemeSpec：1280×720、渐变壁纸、Luna 近似配色）。
- 正式 XP Luna Blue 视觉 Token 属 **M2.3** 范围；M3 Guest 先用现有基础 ThemeSpec / 占位结构，不等待主题精修。

### 2.8 Studio 渲染层现状（`apps/studio/src`）
- `main.tsx`：构造**单份** `AppRegistry` 实例，注册全部内置定义；`Stage` 按 `story.theme` 二选一：`windows-11` → `HostViewport`，否则 → `XpStage`（M1 旧单桌面正式舞台，禁区，不接入 Remote 视口）。
- `HostStage`：持有一份 `PreviewState { desktop, apps, ui }`；`actWm` 直接写 `preview.desktop.windows`；`handleAppCommand` 经 `applyPreviewAppCommand` 写 `preview.apps`；所有 WM / 应用命令默认落 Host 桌面。
- 预览态与 Story Runtime EngineState 严格隔离：`createPreviewState` 用 `structuredClone` 深拷贝，预览操作不回写快照。
- `RemoteControlRenderer`：connected 分支挂载静态纯展示组件 `GuestPlaceholderDesktop`；其余三态为占位文本；**视口内无事件监听、无坐标换算、无 Guest 状态**。

## 3. 缺口对照（五个核心问题）

### 问题 1：Guest DesktopState 正式实例化与生命周期
- 现状：EngineState / PreviewState 各只有一份 `desktop`；`initialState` 由单份 `story.scene.windows` 构建；无 GuestSystem 容器；无 connect→创建 Guest 上下文、disconnect→保留或销毁的策略。
- 缺口：需定义 GuestSystemState 容器（Guest WM 状态 + 图标 + Guest App 状态表 + 独立鼠标/键盘焦点/候选条）；定义会话生命周期：绑定、回收、重连后状态保留与否。
- 待裁定：Guest 上下文由谁创建、何时创建；断开后 Guest 状态保留还是重置；connecting / failed 态 Guest 上下文如何呈现。

### 问题 2：Guest WM / App Runtime 独立状态与 Registry 上下文
- 现状：WM / Desktop 纯函数具备多份复用条件；但 HostStage 把单份 `preview.desktop.windows`、单份 `preview.apps` 直接交给 WM 与命令通道；`Stage` 按主题二选一，无嵌套 Guest Stage；Registry 在 main.tsx 单份。
- 缺口：Guest 需独立 `WindowManagerState`、独立 App 状态表；明确 Registry 上下文边界（定义共享 vs 注册/实例上下文独立）；渲染层需分层组件（HostStage → RemoteSessionView → GuestStage）。
- 待裁定：Host 与 Guest 共用同一 Registry 实例还是各持一份；Guest 内置应用（XP 风格聊天/记事本等）注册方式；Guest 侧 PreviewState / 运行时状态如何参数化复用既有纯函数。

### 问题 3：Remote Session 与 Guest System 引用关系及所有权
- 现状：RemoteControlState 无会话/Guest 关联字段；架构原则已定（Session 不持 Guest 业务状态）。
- 缺口：Session↔Guest 关联模型（sessionId / guestSystemId）；所有权边界（谁创建/销毁 Guest 上下文、断开后归属）；多会话扩展预留（ROADMAP 已定 M3 先完成单会话完整输入转发，多会话后续扩展）。
- 待裁定：关联字段命名与归属；销毁时序；单会话落地的明确边界。

### 问题 4：Host→Guest 输入路由
- 现状：HostStage 所有命令默认落 Host 桌面；Remote 视口只渲染静态占位，无事件监听；无焦点空间概念；mouse / candidate 全局单份；键盘事件未接入归约。
- 缺口：命中判定（落在 Remote 画面区 → 路由 Guest；落在 Remote 工具栏 / 窗外 / Host 桌面 / Host 应用 → 留 Host）；按当前焦点空间路由键盘快捷键；鼠标移动 / 点击 / 双击 / 右键 / 拖拽 / 键盘输入统一走同一套路由；两套光标与键盘焦点各自独立、互不冒泡。
- 待裁定：命中判定放哪一层（Stage / 视口 / Renderer）；焦点空间状态存哪；键盘事件如何进入纯逻辑归约（不依赖真实 DOM 事件时序）。

### 问题 5：视口坐标 → Guest 逻辑坐标换算
- 现状：仅第一层 Host 画布变换；无第二层「视口内偏移 + 缩放 + 夹取到 Guest 分辨率」；`scaleMode` 未参与换算。
- 缺口：第二层变换结构（视口内 offset、scale、Guest W/H）；`hostViewport → guestLogical` 换算；边界夹取；fit / fill / actual 三种缩放语义；变换集中处理，不在各窗口组件零散计算；与第一层 Host 变换的组合关系。
- 待裁定：变换字段结构；三种 scaleMode 的几何语义；夹取策略；Guest 桌面分辨率取值。

## 4. 硬约束与边界（M3 方案不可突破）

1. **复用代码、独立实例**：Host 与 Guest 复用同一套 WM / Desktop Runtime / App Runtime，各自持独立 `WindowManagerState`、独立 App 状态表、独立上下文；**禁止为 Win11 或 XP 复制一套互不兼容的 WM**。
2. **会话层只做连接与转发**：Remote Session 不持有 Guest 业务状态，只记录连接关系、视口与输入路由；Remote App 不得成为 Guest Runtime 父级。
3. **Guest / Host 双向隔离**：XP 内开窗/拖动/关窗/点任务栏只改 Guest 状态，不向外冒泡；Host 操作不触碰 Guest 状态；两套光标、两套焦点独立。
4. **确定性**：所有系统状态由剧情事件按整数帧归约；不引入真实时间 / 随机数 / 异步网络；ID 由事件或单调序号提供。
5. **状态纯净**：AppState 只含可序列化数据；Renderer 只读 State；预览与 EngineState 不共享可变引用；Definition 可共享、实例状态不共享。
6. **零外部依赖**：不引第三方运行时 / 框架；不接真实互联网 / AI API / 磁盘 / 远程协议；本地模型是否安装取决于显存，M3 不依赖。
7. **不提前扩范围**：事件作用域（system / session / guest）Schema 扩展属 M4；M3 方案可提结构预留，但不改 M1 / M2.2.0 已冻结契约。正式 XP 视觉 Token 留 M2.3。
8. **测试范式不变**：当前无 `@testing-library/react` / jsdom / happy-dom；渲染层测试走 `react-dom/server` 的 `renderToString` 纯字符串断言；可测交互逻辑抽成模块内纯函数导出后在 SSR 测试直接调用；不引入新测试依赖。

## 5. 待 Gate B 交 GPT 裁定的架构问题清单（草拟）

1. 多系统聚合的目标状态结构：`HostDesktopState` / `GuestSystemState` / `RemoteSessionState` / 聚合 `EngineState` 的字段、命名与作用域归属。
2. Registry 上下文模型：Host / Guest 共用同一 `AppRegistry` 实例还是各持一份；Guest 内置应用注册方式。
3. 会话生命周期：connect 何时创建 Guest 上下文；disconnect 后 Guest 状态保留或重置；failed / connecting 态上下文呈现。
4. Session↔Guest 关联模型：字段命名、所有权、销毁时序；单会话先落地的边界。
5. 输入路由分层：命中判定层级、焦点空间状态存放位置、键盘事件进入纯逻辑归约的通道。
6. 第二层坐标换算：变换字段、fit/fill/actual 几何语义、边界夹取、与第一层 Host 变换的组合。
7. 渲染层分层组件树：HostStage → RemoteSessionView → GuestStage；状态下发与命令回传通道；Renderer 复用范围。
8. 测试策略：Host/Guest 状态互不串扰隔离测试、路由与换算往返一致性测试、SSR 断言范式、不动既有 244 基线测试。

## 6. 留甲方拍板的呈现取舍（编码不代决，沿用既有清单并新增 Guest 侧）

- 沿用 M2.2.5 清单：会话名 / 示例提问 / 助手回答 / 代码片段 / 附件文件名；输入框与按钮文案；窗口圆角/透明度/阴影/亚克力强度；图标风格；品牌色与商标规避；状态文案；侧栏宽度与条目密度；壁纸素材路径；Browser 标签/URL/页面文案/搜索条目；File Explorer 条目名/层级/文件名/扩展名/大小/日期/列头/布局；Remote 设备名/设备 ID/占位标识/状态与按钮文案/缩放模式文案/工具栏布局/错误措辞；XP 占位图标名/壁纸/任务栏条目/IM 名称/托盘时钟文案。
- M3 新增待拍板：Guest XP 内应用种类与示例内容；Guest 桌面分辨率；Remote 视口默认缩放模式；会话与设备命名文案。

## 7. 基线与归档指针

- 当前测试基线：15 文件 / 244 passed（previewState 46、renderers 44、win11.demo 6、m22-apps 20，其余基线不变）。M3 方案评审不跑测试、不动基线。
- 冻结契约参照：`packages/app-runtime/src/apps/remote-control/types.ts`、`definition.ts`；Story 事件 Schema：`packages/story-schema/src/schema.ts`；事件类型枚举：`packages/core/src/types.ts`。
- 纯函数参照：`packages/window-manager/src/state.ts`、`packages/desktop-runtime/src/init.ts`、`packages/app-runtime/src/registry.ts`、`packages/story-runtime/src/reducer.ts`、`apps/studio/src/core/canvasTransform.ts`。
- 渲染层参照：`apps/studio/src/main.tsx`、`apps/studio/src/core/Stage.tsx`、`apps/studio/src/core/host/HostStage.tsx`、`apps/studio/src/core/previewState.ts`、`apps/studio/src/renderers/RemoteControlRenderer.tsx`、`apps/studio/src/renderers/GuestPlaceholderDesktop.tsx`。
