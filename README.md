# Desktop Story Studio

程序化桌面剧情视频引擎：用代码模拟 Windows 桌面，由 Story JSON 驱动窗口、聊天、鼠标、输入法与悬疑异常，确定性渲染为 MP4；后续由 AI 按自然语言生成剧情 JSON 自动出片。

> 基线方案：《Desktop_Story_Studio_总体技术架构与开发计划_V1.0.md》。本仓库按该文档的分层与里程碑推进。

## 环境要求

- Node.js >= 20（当前开发机：v22.23.2）
- pnpm 9.x（当前：9.15.9）
- Windows 开发环境

## 技术栈（当前阶段）

- React 18 + TypeScript 5.6 + Vite 5
- pnpm 9 workspace Monorepo
- 纯函数时间轴 reducer（确定性状态计算，可按帧 seek）
- 质量工具：ESLint 8 + Prettier 3 + Vitest 2
- 统一日志接口（core，区分 main / preload / renderer / runtime）
- 后续里程碑接入：Electron（外壳）、Remotion + FFmpeg（出片）、Zod（校验）、Playwright（端到端测试）

## 目录结构

```
apps/studio/            React 渲染入口（预览舞台、窗口壳、内置应用）
packages/
  core/                 基础类型契约 + 统一日志接口
  story-runtime/        剧情加载、事件调度、纯函数状态计算
  app-runtime/          应用插件注册表
  theme-runtime/        主题注册表与 XP 主题参数
  project/              项目读写与版本迁移（占位）
  story-schema/         Story JSON 与 Zod schema（占位）
  timeline/             时间轴与帧计算（占位）
  desktop-runtime/      桌面状态模型（占位）
  window-manager/       窗口层级/焦点/状态（占位）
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

- [x] M0 工程原型骨架：pnpm workspace、TS 基线、内核迁移、类型检查与构建通过
- [x] M0.1 工程基线补齐：ESLint / Prettier / Vitest、基础测试、日志接口、Git 基线
- [ ] M1.1 核心契约修正：整数帧、事件 Schema、注册表实例化、纯逻辑/React Renderer 分离
- [ ] M1.2 桌面状态模型（DesktopState / WindowState / 焦点 / 层级）
- [ ] M1.3 窗口管理器（open/close/focus/move/resize/minimize/maximize）
- [ ] M1.4 XP 桌面基础（壁纸/图标/任务栏/开始菜单/多窗口）
- [ ] M1.5 帧定位与回归测试
- [ ] M2 XP 主题系统
- [ ] M3 应用插件体系
- [ ] M4 Story JSON 与时间轴（整数帧、事件排序、Zod 校验）
- [ ] M5 确定性渲染（Remotion + FFmpeg）
- [ ] M6 悬疑异常引擎
- [ ] M7 AI Gateway 与剧情生成
- [ ] M8 Win7/10/11 主题
- [ ] M9 创作编辑器
- [ ] M10 发布与稳定性

## 备注

- 旧原型目录 `engine/`、`xp_web/`、`render/` 为迁移前的历史产物，已在 `.gitignore` 排除，未接入新 workspace，确认后清理。
- 出片所需 FFmpeg、Remotion 尚未安装，留待 M5。
- Electron 外壳接入在 M0.1 工程基线内完成（主进程 / preload / 安全隔离）。
