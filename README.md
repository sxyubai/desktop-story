# Desktop Story Studio

程序化桌面剧情视频引擎：用代码模拟桌面，由 Story JSON 驱动窗口、聊天、鼠标、输入法与剧情事件，确定性渲染为 MP4；后续由 AI 按自然语言生成剧情 JSON 自动出片。

**当前定位（双时代嵌套）**：现代 Windows 11 主机（Host）经远程控制软件（Remote Session）连入一台过去的 Windows XP 电脑（Guest），现代 AI 与年代差构成剧情爽点。完整路线、架构与约束见 [`docs/plan/ROADMAP.md`](docs/plan/ROADMAP.md)。

## 环境要求

- Node.js >= 20（当前开发机：v22.23.2）
- pnpm 9.x（当前：9.15.9）
- Windows 开发环境

## 技术栈（当前阶段）

- React 18 + TypeScript 5.6 + Vite 5 / Electron 32
- pnpm 9 workspace Monorepo
- 纯函数时间轴 reducer（确定性状态计算，可按帧 seek）
- 质量工具：ESLint 8 + Prettier 3 + Vitest 2
- 统一日志接口（core，区分 main / preload / renderer / runtime）
- 后续里程碑接入：Remotion + FFmpeg（出片）、Playwright（端到端测试）

## 目录结构

```
apps/studio/            React 渲染入口（预览舞台、窗口壳、内置应用、Electron 外壳）
packages/
  core/                 基础类型契约 + 统一日志接口
  app-runtime/          应用插件注册表（AppDefinition / AppRenderer）
  theme-runtime/        主题注册表与主题参数
  story-schema/         Story JSON 与 Zod schema
  window-manager/       窗口层级/焦点/几何纯函数状态机
  desktop-runtime/      桌面状态模型（图标 + WM 聚合）
  story-runtime/        剧情加载、事件调度、纯函数状态计算
  project/              项目读写与版本迁移（占位）
  timeline/             时间轴与帧计算（占位）
  anomaly-engine/       悬疑异常分类事件（占位）
  asset-manager/        资源解析（占位）
  ai-gateway/           模型 API 与结构化输出（占位）
  render-core/          Remotion 组合与渲染适配（占位）
  audio-runtime/        音轨与混音（占位）
plugins/themes|apps|effects/   主题/应用/特效插件包
examples/               示例剧情
schemas/  tests/  docs/
```

## 常用命令

```bash
pnpm install          # 安装全部 workspace 依赖（锁定 lockfile）
pnpm dev              # 启动 studio 预览（默认 5173，占用则自动顺延）
pnpm build            # 类型检查 + 生产构建
pnpm typecheck        # 全仓 tsc 类型检查
pnpm lint             # ESLint 检查（0 警告）
pnpm format:check     # Prettier 格式检查
pnpm format           # Prettier 自动格式化
pnpm test             # Vitest 单元测试（单次运行）
pnpm test:watch       # Vitest 监听模式
```

## 当前里程碑进度

- [x] M0 工程基础：pnpm workspace、Electron + 安全隔离、TS/ESLint/Prettier/Vitest/日志/Git 基线
- [x] M1 核心运行时：Story Runtime、App Runtime、Window Manager、Desktop Runtime、确定性状态与应用生命周期（107 测试绿）
- [ ] M2 Dual OS Visual Foundation：Win11 Host 桌面、远程软件外观、XP Guest 桌面、双系统嵌套演示（架构评审中，未编码）
- [ ] M3 Remote Session + App Runtime：双实例隔离、输入转发、坐标换算、Guest 内应用交互
- [ ] M4 Story Project + Timeline：双系统剧情 Schema 与三类事件编排
- [ ] M5 Deterministic Video Renderer：嵌套确定性渲染与 MP4 导出
- [ ] M6 AI-Assisted Story Creation（零 API）
- [ ] M7 AI Asset Workflow
- [ ] M8 Visual QA + Human Review
- [ ] M9 Studio 创作界面
- [ ] M10 产品发布

## 备注

- `docs/HANDOFF_FOR_AI.md`：固定交付稿，纯文字自包含，每次整段复制给外部 AI；`docs/handoffs/` 按里程碑归档各步交接稿快照。
- M0 / M1 历史过程报告与方案归档在 [`docs/archive/`](docs/archive/)；活跃信息以 `docs/plan/ROADMAP.md` 为准。
- 旧原型目录 `engine/`、`xp_web/`、`render/` 为迁移前的历史产物，已在 `.gitignore` 排除，未接入新 workspace。
- 出片所需 FFmpeg、Remotion 尚未安装，留待 M5。
