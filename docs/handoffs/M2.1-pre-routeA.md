# Desktop Story Studio 交接现状（供审查）

## 1. 一句话现状

底层确定性引擎（整数帧模型、窗口管理、桌面状态、应用注册表、剧情运行时）已跑通并通过测试，M1 已正式关闭；当前界面仍是骨架占位样式，视觉精修尚未开始。项目方向已调整为"现代电脑远程连接过去电脑"的双时代桌面剧情，双系统部分尚未编码。

## 2. 项目概述与产品设想

**Desktop Story Studio** 是一个程序化桌面剧情视频引擎：用代码模拟桌面环境，由结构化剧情数据（Story JSON）驱动窗口、聊天、鼠标等事件，确定性地渲染成视频；后续希望 AI 按自然语言生成剧情数据、自动出片。它不是完整的操作系统模拟器，也不依赖视频生成模型出片。

设想中的故事发生在两台电脑之间：一台现代 Windows 11 主机，通过远程控制软件（ToDesk / UU 远程这类风格）连入一台过去的 Windows XP 电脑；现代 AI 与当年技术水平的对照是主要剧情爽点。最终画面会同时呈现三层空间：现代主机桌面、远程连接窗口、过去的 XP 桌面。**目前底层实现还是单桌面模型，两台电脑各自独立运行、操作联动的部分都还没开始做。**

## 3. 技术栈与工程结构

- 语言 / 框架：React 18 + TypeScript 5.6，pnpm 9 monorepo，Electron 32（桌面壳），Vite / electron-vite，Vitest 2 测试，ESLint 8 + Prettier 3。
- 运行环境：Node 22，pnpm 9，Windows；机器上只有 Edge 没有 Chrome。出片所需 FFmpeg、Remotion 尚未安装，留到后续渲染阶段。
- 已实现的 workspace 包：
  - **core**：共享类型契约与统一日志接口（主题、窗口布局、Story 事件 / 场景 / 文件、桌面图标等类型）。
  - **app-runtime**：应用定义契约与注册表（AppDefinition / AppRegistry / AppCommand），内置聊天、记事本、日志表格三个应用定义。
  - **theme-runtime**：主题包注册（当前仅注册一个 windows-xp 主题；后续视觉阶段会补 Win11 主题基础）。
  - **story-schema**：Zod 剧情 Schema 校验与样例迁移。
  - **window-manager**：窗口管理纯函数状态机（WM）。
  - **desktop-runtime**：桌面运行时聚合（桌面图标 + WM 状态）。
  - **story-runtime**：剧情运行时，按帧归约出 EngineState。
  - **apps/studio**：Electron + React 预览应用（Stage / WindowShell / 渲染器 / 桌面预览）。
- 占位未实现包：project、timeline、anomaly-engine、asset-manager、ai-gateway、render-core、audio-runtime（当前仅有空索引）。

## 4. 已完成里程碑

| 里程碑 | 内容 | 状态 |
| --- | --- | --- |
| M0 | pnpm monorepo、Electron 安全隔离、ESLint / Prettier / Vitest、统一日志、Git 基线 | 已完成 |
| M1.1.1 | 秒级模型改为整数帧；Zod Story Schema；事件按 frame → priority → id 稳定排序；确定性 seek；帧越界修补 | 已完成 |
| M1.1.2 | AppRegistry 实例化；纯逻辑 AppDefinition；独立 AppRenderer；显式传入 Registry；多实例 / 多 Registry 隔离 | 已完成 |
| M1.1.3-A | WM 纯函数状态机：类型、open / close / focus / minimize / maximize / restore / move / resize、状态不变量、不可变性 | 已完成 |
| M1.1.3-B | Desktop Runtime 聚合：静态窗口布局迁移为 WM 状态，桌面图标挂载 | 已完成 |
| M1.1.3-C | Story Runtime 集成：EngineState 接入 DesktopState；六类窗口事件接入 WM；应用事件路径保留；关闭保留 AppState、重开不重复初始化；确定性 seek | 已完成 |
| M1.1.3-D | Studio 渲染层视觉适配与窗口交互：WM 状态映射到渲染层；任务栏联动；最大化几何；标题栏拖拽 / 缩放；标题栏按钮；点击激活置顶；激活 / 非激活视觉区分 | 已完成并验收 |

当前全量测试：**107 passed**（7 个测试文件：window-manager 29、story-runtime 33、app-runtime 11、story-schema 9、desktop-runtime 9、studio renderers 8、desktopPreview 8）；typecheck / lint / test / build 四件套全绿。M1 已正式关闭，不再追加 M1 子阶段。

## 5. 已验收的运行时架构事实（供审查）

### 5.1 职责三分

- **WM 只管窗口**：层级、焦点、最小化 / 最大化 / 关闭、几何。
- **App Runtime 只管应用状态**：聊天记录、记事本文本、日志表内容。
- **Story Runtime 负责协调**：按剧情事件归约两者。
- 窗口操作不回写应用状态；应用归约不改窗口层级 / 焦点 / 几何。

### 5.2 生命周期

- 关闭窗口不销毁应用状态；重开复用原 AppState，聊天记录等不丢失，也不重复初始化。
- 窗口状态与应用状态相互独立。

### 5.3 层级与确定性

- 窗口层级由 WM 的 `order` 数组派生（末尾为栈顶），实例上不保留独立 zIndex 字段。
- 活动窗口统一由 `activeId` 表示。
- 运行期状态不引入真实时间或随机数；相同帧重复计算结果一致，可从任意帧 seek。
- `restoreBounds` 保存最大化前几何，`restoreStatus` 保存最小化前状态，用于处理最大化 → 最小化 → 恢复这类组合状态。

### 5.4 依赖方向

window-manager → desktop-runtime → story-runtime；studio 渲染层依赖 core / app-runtime / story-runtime / theme-runtime / window-manager。

### 5.5 状态实例隔离（未来方向）

走向双系统后，主机与过去电脑各自持有独立的 WM 状态、独立应用状态表与独立注册表上下文；两边复用同一套运行时实现，但不共享运行时状态。远程会话层只负责连接关系、视口与输入转发，不持有过去电脑的业务状态。

### 5.6 多系统状态作用域（未来架构）

除 WM 状态与应用状态表外，未来还需把所有带桌面归属的交互状态隔离到各自桌面上下文：鼠标位置与光标、键盘焦点、输入法候选条、应用实例状态表、桌面图标交互状态等。复用运行时实现，但各自拥有独立运行时上下文；不把鼠标、候选条、键盘焦点作为双系统共享的全局状态。应用实例 ID 在所属上下文内唯一，应用状态不跨系统共享；剧情事件需带明确的系统 / 桌面作用域，避免同名窗口或实例被错误寻址。具体字段与 Schema 在后续运行时与剧情 Schema 阶段确定。

### 5.7 引擎状态结构（当前单桌面模型）

```ts
interface EngineState {
  desktop: DesktopState;                    // WM 实例 / 层级栈 / 焦点 / 图标
  apps: Record<instanceId, AppInstanceState>; // 实例状态表，关窗不删除
  candidate: CandidateState;                // 输入法候选条（全局元素，不进应用注册表）
  mouse: { x: number; y: number };
}
```

## 6. 内置应用契约

| 应用类型 | 状态形状 |
| --- | --- |
| chat（聊天） | `{ messages: ChatMessage[] }` |
| notepad（记事本） | `{ lines: string[] }` |
| logtable（日志表格） | `{ headers: string[]; rows: string[][] }` |

应用通过 `AppDefinition` 提供 `createInitialState(instanceId)`、`reduce(state, command)`、`toCommand(event)`；Story 事件先由应用定义内部适配为 Command，Runtime 不感知应用内部 State 结构。

## 7. 已交付的渲染层能力（M1.1.3-D）

- 渲染层纯函数（可单测）：
  - `listTaskbar`：生成任务栏项，关闭窗口排除，最小化 / 最大化 / 普通态保留，标记活动窗口，按 id 字典序排序。
  - `maximizedBounds`：最大化几何 = 舞台宽 ×（舞台高 − 任务栏高）。
  - `taskbarClickAction`：任务栏点击行为，最小化 → 恢复，活动 → 最小化，其他 → 激活。
- Stage 持有一份本地 WM 状态（初始来自帧快照），所有变更调用 WM 纯函数；应用内容 / 候选条 / 鼠标位置仍只读自帧快照。
- WindowShell：标题栏拖拽（仅 normal 态）、右下角缩放手柄（仅 normal 态）、最小化 / 最大化还原 / 关闭按钮、点击激活置顶；激活态与非激活态标题栏样式区分。
- 任务栏按钮：活动项高亮、最小化项置灰、关闭后项消失。

## 8. 当前界面现状（文字描述）

- 现有预览舞台 1280×720（M1 旧单桌面预览画布，不代表未来主机的设计分辨率），任务栏高 40，位于底部。
- 壁纸是 CSS 三段线性渐变（上蓝、中浅蓝、下绿），不是照片。
- 桌面图标用 emoji 字符（企鹅、文档、播放、便签），下方文字标签。
- 窗口标题栏：活动窗口为蓝色简单渐变，非活动为灰色纯色；标题文字白色 / 淡色。
- 窗口按钮为小方块样式（—、□/❐、×），无 3D 凸起、无高光描边细节。
- 窗口边框为单灰线，阴影为简单投影；右下角有一个三角缩放手柄。
- 聊天窗为白底气泡；记事本为纯文本行；日志表为简单表格。
- 样例剧情含 4 个窗口：QQ（聊天）、Claude（聊天）、记事本、输入法日志（初始 closed，剧情后段打开）。
- 目前仅注册了一个 windows-xp 主题；工程根目录已有壁纸、图标精灵表、QQ 皮肤、AI 面板等图片素材，但尚未接入渲染层。

## 9. 当前阶段与已知遗留

- **当前阶段**：准备进入视觉阶段，先做现代 Win11 桌面，再逐步把 XP 桌面嵌进远程窗口；双系统的独立运行、操作联动、输入转发尚未开始。
- **遗留 1**：动态新建窗口的 Schema 语义校验仍要求事件 target 出现在场景 windows 声明中，未声明的新建窗口放行留待后续。
- **遗留 2**：确定性 seek 的增强验证——动态窗口任意帧回放一致、反复关闭重开不丢状态、实例间不污染——留作质量增强。
- **遗留 3**：本地 WM 预览态不逐帧跟随剧情 open / close。后续需区分三种状态来源——交互预览（本地交互态，可临时改动）、剧情回放（按帧归约结果）、正式渲染（指定帧确定性结果，不可改动剧情状态）；正式剧情回放与确定性渲染留到渲染阶段。

以上三项遗留均不阻塞下一视觉阶段，不计划回头修改已验收的 M1 核心契约。

## 10. 想请对方审查 / 给建议的点

1. 现有 WM / Desktop / App / Story 运行时的职责划分、不变量与状态生命周期是否合理，有无可复用或需要调整之处。
2. 当前单桌面 EngineState 未来扩展为多系统聚合（主机 / 远程会话 / 过去电脑各自独立状态），方向是否稳妥，有哪些需要提前考虑的约束。
3. 上面三项遗留与已知风险，处理优先级和切入方式有什么建议。
4. 从现有骨架走向双时代桌面视觉，有没有值得提前规避的架构或实现风险。
