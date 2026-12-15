# Desktop Story Studio — 当前实现状态（供架构评估）

- 文档时间：2026-12-15
- 基线方案：《Desktop_Story_Studio_总体技术架构与开发计划_V1.0.md》（下称"基线文档"）
- 当前进度：**仅完成 M0 工程骨架 + 少量内核雏形**；M1–M10 未实现
- 评估目的：请对照基线文档，评估现有分层、类型契约、时间轴设计是否合理，以及下一步 M1 的落地方式与风险

---

## 1. 运行环境

| 项                                              | 版本 / 状态                                           |
| ----------------------------------------------- | ----------------------------------------------------- |
| Node                                            | v22.23.2                                              |
| npm                                             | 10.9.8                                                |
| 包管理器                                        | pnpm 9.15.9（全局安装，workspace 协议）               |
| TypeScript                                      | 5.6.3（strict + noUnusedLocals + noUnusedParameters） |
| React / ReactDOM                                | 18.3.1                                                |
| Vite                                            | 5.4.11（@vitejs/plugin-react 4.3.4）                  |
| 操作系统                                        | Windows（本地开发机）                                 |
| FFmpeg                                          | **未安装**（未接入渲染）                              |
| Electron / Remotion / Zod / Vitest / Playwright | **均未安装、未接入**                                  |

## 2. 工程结构（实际落盘）

Monorepo，pnpm workspace。目录与基线文档第 4 节对齐，但除下列 4 个包外，其余包均为占位（每个 `src/index.ts` 仅一行注释，46–54 字节）。

```
桌面故事/
├── package.json                 # 根：dev / build / typecheck / test 脚本
├── pnpm-workspace.yaml          # apps/*, packages/*
├── tsconfig.base.json           # 严格 TS 基线
├── README.md
├── apps/
│   └── studio/                  # @dss/studio：React 渲染入口
│       ├── index.html
│       ├── vite.config.ts       # 端口 5173，host 127.0.0.1
│       ├── tsconfig.json
│       └── src/
│           ├── main.tsx         # 注册应用、加载样例 JSON、rAF 播放循环、挂载 Stage
│           ├── styles.css       # XP 桌面/窗口/气泡/表格/候选条/鼠标/任务栏样式
│           ├── core/
│           │   ├── Stage.tsx    # 舞台：图标/窗口层/候选条/鼠标/任务栏/字幕
│           │   └── WindowShell.tsx  # 窗口壳：标题栏 + 应用本体
│           ├── apps/
│           │   └── builtinApps.tsx  # chat / notepad / logtable 三个内置应用
│           └── story/
│               └── sample.story.json  # 60 秒样例剧情（秒级时间单位）
├── packages/
│   ├── core/                    # @dss/core：类型契约
│   │   └── src/types.ts         # ThemeSpec / WindowLayout / AppPlugin / StoryEvent / StoryFile 等
│   ├── app-runtime/              # @dss/app-runtime：应用插件注册表
│   │   └── src/appRegistry.ts   # registerApp / getApp / hasApp（Map 实现）
│   ├── theme-runtime/            # @dss/theme-runtime：主题注册表
│   │   └── src/registry.ts      # windowsXP 内联参数 + themes 表 + getTheme
│   ├── story-runtime/             # @dss/story-runtime：剧情时间轴纯函数
│   │   └── src/reducer.ts       # validateStory / initialState / computeState / applyEvent
│   ├── project/                 # 占位
│   ├── story-schema/            # 占位
│   ├── timeline/                 # 占位
│   ├── desktop-runtime/         # 占位
│   ├── window-manager/           # 占位
│   ├── anomaly-engine/           # 占位
│   ├── asset-manager/            # 占位
│   ├── ai-gateway/               # 占位
│   ├── render-core/              # 占位
│   └── audio-runtime/            # 占位
├── plugins/                     # themes / apps / effects 目录已建，无内容
├── examples/  schemas/  tests/  docs/
└── 历史目录（未接入新 workspace，待清理）：engine/、xp_web/、render/
```

## 3. 已实现的能力（事实清单）

### 3.1 类型契约（packages/core/src/types.ts）

- `ThemeSpec`：舞台尺寸、壁纸（渐变 stops / 位图 src）、窗口装饰、任务栏、配色板、字体、图标映射。
- `WindowLayout`：窗口 id / app / title / x / y / w / h / visible / z。
- `AppPlugin<State, Payload>`：`type`、`initState(windowId, initial?)`、`reduce(state, event)`、`render(props): ReactNode`；`AppRenderProps` 含 `state / theme / windowId`。
- `StoryEvent<Payload>`：`time`（**秒**，非整数帧）、`type`、`target`、`payload`。
- `StoryEventType` 枚举：`window.open / window.close / chat.receive / chat.send / text.type / candidate.show / candidate.update / notepad.set / logtable.set / mouse.move / mouse.click / anomaly.flag`。
- `ChatMessage`：`who(me|ai|other) / text / thinking? / tool?`。
- `StoryScene`：`id / duration(秒) / windows[] / events[]`；`StoryFile`：`version / theme / meta / desktop.icons[] / scene`。

### 3.2 应用注册表（app-runtime）

- 模块级 `Map<string, AppPlugin<any,any>>`；`registerApp / getApp / hasApp`。
- **注意**：注册表是全局单例 Map，未做实例隔离；`AppPlugin<any,any>` 消解了泛型，类型安全在注册边界放宽。

### 3.3 主题注册表（theme-runtime）

- 仅一套内联 `windowsXP` 参数（1280×720，渐变壁纸，标题栏/任务栏/配色/字体/emoji 图标）。
- `getTheme(id)` 未注册时抛错。**无 manifest 文件、无资源目录、无主题资源校验、无 variant 概念。**

### 3.4 时间轴纯函数（story-runtime/reducer.ts）

- `validateStory(story)`：手写校验，返回错误字符串数组；检查 version、theme、scene.events、duration、事件目标是否在 windows 声明内（全局目标白名单 `candidate`、`cursor`）。
- `initialState(story)`：按窗口类型调用 `getApp(app).initState(w.id)` 填充应用初始状态；窗口布局拷贝；候选条与鼠标初始值。
- `computeState(story, t)`：**纯函数**，从初始状态逐条应用 `time <= t` 的事件；鼠标 `mouse.move` 关键点之间做三次缓动插值（ease-out cubic）。不依赖 DOM、定时器、随机数、网络。
- `applyEvent` 已处理的事件：`window.open/close`（改 visible）、`chat.receive/send`（追加消息）、`notepad.set`、`logtable.set`、`candidate.show/update`；`anomaly.flag` 仅留空注释。
- 内部状态形状：`EngineState { windows, apps: Record<string,unknown>, candidate, mouse }`；`ChatState / NotepadState / LogTableState / CandidateState` 已导出。

### 3.5 React 渲染层（apps/studio）

- `main.tsx`：`registerApp` 注册 chat/notepad/logtable；`useState(t)` 由 `requestAnimationFrame` 按真实经过秒数推进（**预览用，非确定性帧驱动**）；校验失败显示红字；否则渲染 `<Stage story t />`；外层 `React.StrictMode`。
- `Stage.tsx`：读取主题、`computeState(story, t)`，渲染桌面图标、窗口层、候选条、鼠标箭头、任务栏（含开始按钮占位、系统时间）、底部字幕。
- `WindowShell.tsx`：按布局绝对定位，标题栏渐变、三按钮占位；调用 `plugin.render({ state, theme, windowId })` 挂载应用本体。
- 内置应用：
  - `chat`：气泡列表，按 who 对齐与配色，支持 thinking / tool 卡片；空状态兜底为 `messages ?? []`。
  - `notepad`：逐行文本；空状态兜底。
  - `logtable`：表头 + 行，首行高亮、警告列；空表头返回 null。

### 3.6 样例剧情（sample.story.json）

- 60 秒、24fps（meta.fps，未参与计算）；XP 主题；4 个桌面图标；4 个窗口（房东聊天、Claude 聊天、记事本、隐藏的日志表）；事件含聊天收发、窗口开关、记事本赋值、日志表赋值、候选条显示、6 个鼠标关键点。
- 时间字段为**秒**；未使用整数帧；事件未做 frame/priority/id 排序。

## 4. 已验证 / 未验证（测试与运行结果）

### 已验证（命令行实测通过）

- `pnpm install`：16 个 workspace 项目、68 包，安装成功。
- `pnpm typecheck`（`tsc -b`）：core / app-runtime / theme-runtime / story-runtime / studio 全部通过，无类型错误。
- `pnpm build`（tsc + vite build）：40 模块，产物 `dist/index.html` 0.41 kB、CSS 2.79 kB、JS 151.81 kB（gzip 50.02 kB），构建成功。
- dev 预览：浏览器打开 `http://127.0.0.1:5173/`（端口占用时顺延 5174），首帧正常渲染 XP 桌面：图标、房东/Claude/记事本三窗口、任务栏、字幕。
- 曾修复一个黑屏问题：`initialState` 未调用各应用 `initState()`，导致未收事件的窗口 `state` 为 undefined、render 读 `.messages` 抛错；已改为按窗口类型填充初始状态，并在应用 render 加空值兜底。

### 未验证 / 已知缺口

- **未做逐帧 seek 核对**：只验证了 t≈0 首帧；消息/候选条/鼠标随时间推进的逐帧表现尚未按帧检查。
- **未跑任何单元/集成/端到端测试**：`tests/` 为空，无 Vitest/Playwright 配置。
- **生产产物未在浏览器逐帧验片**：`dist/` 仅构建层面通过。
- **无出片链路**：未接入 Remotion，未接 FFmpeg，当前只能浏览器预览，导不出 MP4。
- 样例 JSON 未做 Zod 校验；错误定位仅到事件类型/目标字符串。

## 5. 对照基线文档的差距（M0–M10）

| 里程碑                  | 基线目标                                                                                                                   | 现状                                                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| M0 工程初始化           | pnpm workspace、Electron+electron-vite、React/TS、ESLint/Prettier、Vitest、基础日志、Git、安全配置、Windows 启动打包       | 🟡 仅 pnpm workspace + React/TS/Vite 骨架；**未接 Electron、无 ESLint/Prettier、无 Vitest、无日志方案、未初始化 Git、未验证打包** |
| M1 桌面运行时与窗口管理 | Desktop Core、壁纸/图标/任务栏/开始菜单、Window Manager（open/close/focus/move/resize/minimize/maximize/层级）、固定帧状态 | ❌ 窗口为静态布局；无 focus/minimize/maximize/move/resize/层级管理；开始菜单未实现                                                |
| M2 XP 主题系统          | Theme Manifest、Tokens、壁纸/图标/字体/装饰/任务栏/开始菜单/系统提示、资源校验                                             | 🟡 仅内联颜色与 emoji 图标；无 manifest/tokens 文件、无真实资源、无校验、无开始菜单与系统提示样式                                 |
| M3 应用插件体系         | Chat/Notepad/Browser/Input Method/System Log 五个应用，manifest、初始状态、reduce、命令 Schema、render、测试、XP 变体      | 🟡 3 个雏形（chat/notepad/logtable）；无 Browser、无独立输入法应用；无 manifest、命令 Schema、测试；无主题变体分离                |
| M4 Story JSON 与时间轴  | Schema、Scene/Event Schema、Scheduler、帧状态计算、事件优先级、seek、迁移、样例；整数帧                                    | ❌ 秒级时间；无整数帧；无事件排序；手写校验；无 Zod；无多场景；无迁移                                                             |
| M5 确定性 Remotion 渲染 | Composition、帧绑定、1080p/30fps、音频轨、FFmpeg 编码、进度/取消、导出报告、回归测试                                       | ❌ 完全未做；FFmpeg 未安装                                                                                                        |
| M6 悬疑异常引擎         | visual/text/input/network/file/system/reveal 七类，起止帧可控、参数化、可跨应用复用                                        | ❌ 仅 `anomaly.flag` 空事件占位                                                                                                   |
| M7 AI Gateway           | API 配置、Key 安全存储、提示词模板、大纲/场景/JSON 生成、Schema 校验修复、用量日志                                         | ❌ 占位                                                                                                                           |
| M8 Win7/10/11 主题      | 三套视觉，同剧情切主题，应用逻辑不改                                                                                       | ❌ 占位                                                                                                                           |
| M9 创作编辑器           | 项目/场景管理、剧情编辑、时间轴、布局编辑、素材管理、AI 面板、渲染队列、配置                                               | ❌ 占位                                                                                                                           |
| M10 发布与稳定性        | 安装包、图标、版本信息、示例项目、资源检查、崩溃日志、性能优化、文档、版权核查                                             | ❌ 占位                                                                                                                           |

## 6. 关键设计决策与待评估点

### 6.1 已做的决策

1. **M0 未接 Electron 外壳**：按基线"先引擎后编辑器"，外壳留到 M9；当前为 Vite 渲染内核。
2. **包拆分**：类型契约 → `core`；纯函数时间轴 → `story-runtime`；注册表 → `app-runtime` / `theme-runtime`；React 组件与内置应用留在 `apps/studio`。
3. **时间单位暂用秒**：样例与 reducer 内部均为秒；基线要求内部统一整数帧，计划在 M4 迁移。
4. **校验先手写**：`validateStory` 返回错误字符串数组；Zod 留到 M4。

### 6.2 请重点评估的疑问

1. **分层是否合理**：`core` 只放类型、`story-runtime` 依赖 `app-runtime`（取注册表）、`theme-runtime` 独立；是否存在循环依赖风险或边界划分错误？基线要求"Story Runtime 不依赖 React、Desktop Runtime 不依赖 Electron 主进程 API"，当前是否满足？
2. **插件契约是否够用**：`AppPlugin` 的 `initState / reduce / render` 三方法 + 注册表 Map，能否支撑基线 5.6 节要求的 manifest、命令白名单、生命周期、多实例？当前全局单例 Map 是否需要改为按桌面实例隔离？
3. **确定性边界**：`computeState(story, t)` 是纯函数，可重复调用；但预览层 `main.tsx` 用真实 `rAF` 推进。正式渲染时改为"帧号 → getStateAtFrame"后，现有 `computeState` 需要做哪些接口改造？秒 → 整数帧迁移应放在哪一层？
4. **窗口状态模型**：基线 M1 的 Window Manager 要求 open/close/focus/move/resize/minimize/maximize 且可由帧状态恢复；现有 `WindowLayout` 字段是否缺焦点态、最小化态、最大化态、归一化位置？应放进 `desktop-runtime` / `window-manager` 哪个包？
5. **主题与应用解耦**：当前应用 render 直接读 `theme.palette` 等 token；基线要求"应用内部逻辑与视觉变体分离"，现有契约是否需要进一步抽离？
6. **事件协议**：现有 12 个事件类型与基线 6.3 节第一批事件清单（window.focus/minimize/maximize/move/resize、keyboard.press、chat.recall/typing、browser._、file._、system._、camera._、audio._、anomaly._）差距较大，应按什么顺序补？
7. **出片路线**：基线指定 Remotion + FFmpeg；当前 Stage 是自绘 React 组件。直接包进 Remotion Composition 的改造点有哪些？是否需要先做 CDP 逐帧截图过渡方案？
8. **M0 遗漏项**：基线 M0 要求的 ESLint/Prettier、Vitest、日志、Git、安全配置，当前均缺；应在哪个阶段补齐，是否阻塞 M1？

## 7. 复现命令

```bash
# 环境：Node 22、pnpm 9
pnpm install
pnpm typecheck     # 全仓 tsc -b
pnpm build         # tsc -b && vite build（studio）
pnpm dev           # 启动 studio 预览，默认 5173
```

## 8. 历史遗留

- `engine/`：迁移前的单包 React 雏形（已被新 workspace 取代，保留对照）。
- `xp_web/`：更早的原生 HTML/CSS/JS + CDP 录制原型（已废弃）。
- `render/`：最早 Pillow/numpy/cv2 逐帧 Python 方案（已废弃）。
- 以上目录未接入新 workspace，待确认新骨架稳定后清理。
