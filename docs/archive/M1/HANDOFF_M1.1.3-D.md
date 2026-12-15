# 交接文档：Desktop Story Studio 当前状态（供文字评审，无图片依赖）

> 说明：本文档为纯文字自包含版本，评审方无法查看截图，所有界面现状与目标差距均用文字描述。
> 项目：Desktop Story Studio（程序化桌面剧情视频引擎）。定位：用代码模拟 Windows XP 桌面，由 Story JSON 驱动窗口/聊天/鼠标/悬疑效果，按整数帧确定性渲染成 MP4；不使用视频生成模型。

## 1. 一句话现状

底层确定性引擎（帧模型、状态机、应用运行时、窗口管理、桌面运行时、剧情运行时）已跑通并通过测试；当前界面仍是**骨架占位样式**，视觉精修尚未开始。当前阶段 M1.1.3-D 刚完成代码与测试，等待验收。

## 2. 技术栈与工程结构

- 语言/框架：React 18 + TypeScript，pnpm monorepo，Electron 32（桌面壳），Vite/electron-vite，Vitest 测试，ESLint + Prettier。
- 运行时：Node 22，pnpm 9；无 Chrome 只有 Edge；FFmpeg / Remotion 未安装（留到 M5）。
- workspace 包（apps/* 与 packages/*）：
  - core：共享类型与主题规范。
  - app-runtime：应用定义契约与注册表（AppRegistry）。
  - theme-runtime：主题包注册（当前仅 windows-XP 一个主题）。
  - story-schema：Zod 剧情 Schema 校验。
  - window-manager：窗口管理纯函数状态机（WM）。
  - desktop-runtime：桌面运行时聚合（图标 + WM 状态）。
  - story-runtime：剧情运行时，按帧归约出 EngineState。
  - studio：Electron + React 预览应用（Stage / WindowShell / 渲染器）。
- 占位未实现包：project、timeline、anomaly-engine、asset-manager、ai-gateway、render-core、audio-runtime。

## 3. 已完成里程碑

| 里程碑 | 内容 | 状态 |
| --- | --- | --- |
| M0 | monorepo、Electron 安全隔离、Lint/测试/日志/Git 基线 | 已完成 |
| M1.1.1 | 秒级模型改为整数帧；Zod Story Schema；事件按 frame→priority→id 排序；确定性 seek；帧越界修补 | 已完成 |
| M1.1.2 | AppRegistry 实例化；纯逻辑 AppDefinition；独立 AppRenderer；显式传 Registry；多实例/多 Registry 隔离 | 已完成 |
| M1.1.3-A | WM 纯函数状态机：类型、open/close/focus/minimize/maximize/restore/move/resize、六条不变量、不可变性 | 已完成 |
| M1.1.3-B | Desktop Runtime 聚合：静态 WindowLayout 迁移为 WM 状态，图标挂载 | 已完成 |
| M1.1.3-C | Story Runtime 集成：EngineState 接入 DesktopState；六类窗口事件接入 WM；应用事件路径保留；关闭保留 AppState、重开不重复初始化；确定性 seek | 已完成 |
| M1.1.3-D | Studio Renderer 视觉适配与窗口交互：WM 状态映射到渲染层；任务栏联动；最大化几何；拖拽/缩放；标题栏按钮；激活/非激活视觉 | 代码已提交，待验收 |

当前全量测试：**107 passed**（7 个测试文件）；typecheck / lint / test / build 四件套全绿。

## 4. 关键架构决策（已验收，不要推翻）

### 4.1 职责三分
- WM 只管窗口：层级、焦点、最小化/最大化/关闭、几何。
- App Runtime 只管应用状态：聊天记录、记事本文本、日志表内容。
- Story Runtime 负责协调：按剧情事件归约两者。
- 窗口操作不回写应用状态；应用归约不改窗口层级/焦点/几何。

### 4.2 生命周期
- 关闭窗口不销毁应用状态；重开复用原 AppState，聊天记录等不丢失，也不重复初始化。
- 窗口状态与应用状态相互独立。

### 4.3 层级与确定性
- 窗口层级由 WM 的 `order` 数组派生（末尾为栈顶），不保留独立 zIndex 字段。
- 活动窗口统一由 `activeId` 表示。
- 运行期状态不引入真实时间或随机数；相同帧重复计算结果一致（确定性 seek）。
- `restoreBounds` 保存最大化前几何，`restoreStatus` 保存最小化前态，解决组合状态（最大化→最小化→恢复）。

### 4.4 依赖方向
window-manager → desktop-runtime → story-runtime；studio 依赖 core / app-runtime / story-runtime / theme-runtime / window-manager。

## 5. M1.1.3-D 具体交付了什么

- 新增渲染层纯函数（可单测）：
  - `listTaskbar`：生成任务栏项，closed 窗口排除，minimized/maximized/normal 保留，标记活动窗口，按 id 字典序排序。
  - `maximizedBounds`：最大化几何 = 舞台宽 ×（舞台高 − 任务栏高）。
  - `taskbarClickAction`：任务栏点击行为，minimized→恢复，活动→最小化，其他→激活。
- Stage 持有一份本地 WM 状态（初始自帧快照），所有变更调用 WM 纯函数；应用内容/候选条/鼠标位置仍只读自帧快照。
- WindowShell：标题栏拖拽（仅 normal）、右下角缩放手柄（仅 normal）、最小化/最大化还原/关闭按钮、点击激活置顶；激活态与非激活态标题栏样式区分。
- 任务栏按钮：活动项高亮、最小化项置灰、关闭后项消失。

## 6. 当前界面文字描述（现状，对应 D 阶段截图）

- 舞台尺寸 1280×720，任务栏高 40，位于底部。
- 壁纸是 CSS 三段线性渐变（上蓝、中浅蓝、下绿），不是照片。
- 桌面图标用 emoji 字符（企鹅、文档、播放、便签），下方文字标签。
- 窗口标题栏：活动窗口为蓝色简单渐变，非活动为灰色纯色；标题文字白色/淡色。
- 窗口按钮为小方块样式（—、□/❐、×），无 3D 凸起、无高光描边细节。
- 窗口边框为单灰线，阴影为简单投影；右下角有一个三角缩放手柄。
- 聊天窗为白底气泡；记事本为纯文本行；日志表为简单表格。
- 样例剧情含 4 个窗口：QQ（房东，聊天）、Claude（聊天）、记事本、输入法日志（初始 closed，剧情后段打开）。
- 任务栏左侧“开始”按钮，中间窗口按钮，右侧时间“2004/10/11 22:47”，底部有字幕条。

## 7. 目标视觉（参考帧文字描述）与差距清单

### 7.1 目标参考（一张 2004 年前后 XP + 经典 QQ 画面）
- 壁纸：真实 Windows XP 蓝天白云绿草照片。
- 右侧 QQ 经典蓝色皮肤面板：分组列表（如“我的好友”“我的群”“陌生人”），每组带头像、昵称/签名，底部有蓝色按钮（手机好友、群/校友录、最近联系人）。
- 左侧为对话窗口，消息以气泡形式呈现。
- XP 窗口标题栏为蓝色发光渐变、圆角、3D 质感按钮；任务栏为蓝色渐变；整体有皮肤高光、投影与控件层次。

### 7.2 现状与目标的差距（按维度）
1. 壁纸：渐变占位 vs 真实照片。
2. QQ 皮肤：白底气泡窗 vs 蓝色渐变皮肤面板 + 头像分组 + 按钮。
3. 标题栏：简单纯色/渐变 vs XP 蓝色发光渐变 + 圆角 + 3D 按钮。
4. 图标/头像：emoji vs 定制头像与图标素材。
5. 控件细节：缺少 3D 凸起按钮、分组折叠、滚动条、皮肤高光与阴影层次。
6. 素材未接入：`assets/` 目录已有 wallpaper / qq_skin / icons / ai_panel 等图片，但当前工程尚未使用。

### 7.3 版权注意
QQ 皮肤、经典头像、经典表情、音效涉及商标/版权，不可随工程直接分发；M2 需先确定素材路径（自制、AI 生成替换或授权），不能照搬参考素材。

## 8. 硬约束（不可违反）

- 零预算：零付费订阅、零付费 API、零付费素材。可用免费网页 AI（ChatGPT/豆包电脑版含生图）、Inkscape/GIMP/Blender/DaVinci 免费版。
- 先在 GitHub 找开源参考，找不到再自研；按许可/成熟度/契合度评估，分“直接引用 / 只读借鉴 / 自研”；不 fork 整套复古 OS，不替换已验收的 WM/Runtime。
- 剧情内容与视觉表现分离：AI 只生成结构化 Story JSON，不生成 React 源码；AI 生图只做素材供应链（头像/通话画面/背景/故障纹理）；窗口边框、按钮、菜单、文字、任务栏、输入框一律 React/CSS/SVG 绘制。
- 不推翻已验收模块：不改 M1.1.1 整数帧/Schema 核心，不改 M1.1.2 App Runtime，不改 A/B/C/D 已验收代码。
- 确定性：剧情状态不用真实时间/随机数。
- 每阶段必须交付可运行的实际成果，不能只交目录、空壳模块或技术方案；视觉质量是独立验收条件，测试全绿不等于界面精致。

## 9. 下一步：M2（XP Theme + Visual Foundation）

M1 关闭后进入 M2，首个交付物必须是一个能运行、接近参考帧质感的 XP 桌面场景，而不是架构文档。建议验收点（文字版）：
1. 接入真实 XP 壁纸（照片或自制等效），替换渐变占位。
2. 窗口标题栏：XP 蓝色发光渐变、圆角、标题文字层级、活动/非激活态区分到位。
3. 标题栏按钮：3D 凸起/凹陷质感，最小化、最大化/还原、关闭三态正确。
4. 任务栏：XP 蓝色渐变、开始按钮、窗口按钮凸起/按下/激活态、托盘区。
5. 图标与桌面图标：替换 emoji，使用自制/授权图标。
6. 基础控件：滚动条、按钮、输入框、菜单的 XP 样式规范。
7. 阴影、边框、高光等层次达到可信的 XP 桌面观感。
8. 素材版权路径先定：哪些自制、哪些 AI 生成、哪些需替换。

## 10. 待评审/决策的问题

1. D 阶段底层交互与状态映射是否验收通过？通过后正式关闭 M1，不再追加 M1 子阶段。
2. M2 视觉还原的基准 XP 版本与 QQ 版本（现有参考混有 2006/2008/2010/MSN 风格，不可混搭，需先定一个基准版本）。
3. 素材版权与制作路径：自制 vs AI 生图 vs 替换；本地模型是否安装（取决于显卡显存）。
4. 预览态与剧情窗口同步：当前本地 WM 预览态不逐帧跟随剧情 open/close；确定性剧情回放留 M5 渲染阶段，是否认可该边界。
5. 已知遗留：动态新建窗口的 Schema 校验仍要求事件 target 出现在场景窗口声明中；seek 增强验证（动态窗口任意帧一致、反复关闭重开不丢状态、实例间不污染）留后续质量增强。

## 11. 工程产物位置（供查阅）

- 主计划：`docs/ROADMAP.md`（M0–M10 路线）。
- D 阶段报告：`docs/M1.1.3-D_DELIVERY_REPORT.md`（含截图引用，本文档为其文字版）。
- 开源参考调研：`docs/REFERENCE_PROJECTS.md`。
- 主题定义：`packages/theme-runtime/src/registry.ts`。
- 窗口交互实现：`apps/studio/src/core/Stage.tsx`、`WindowShell.tsx`、`desktopPreview.ts`。
