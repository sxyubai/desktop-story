# 开源参考项目调研与选型原则（Desktop Story Studio）

> 状态：2026-12-16 M2.1 Gate A 已 clone 深读 win11React / windows-11-web-ui（commit 证据、组件树、状态、Token、测试见 `docs/research/M2.1-Win11-OpenSource-Research.md`）；fluentui / fluent-windows / chrishtu 三项仍为表层页面核验，深读留待对应里程碑。

## 一、定位与选型原则

### 1.1 目标：独立引擎，不是套用某个开源项目

Desktop Story Studio 是一个**帧驱动、确定性可回放**的桌面剧情视频引擎。自研核心边界：

- Story Schema 与事件契约（Zod 校验、整数帧、事件排序）。
- 确定性 Runtime：纯函数状态机、可任意帧 seek、相同输入相同输出。
- Window Manager / Desktop Runtime：窗口实例、层级栈、焦点、状态不变量。
- 应用契约：AppRegistry / AppDefinition / 状态归约，应用与窗口解耦。
- 渲染编排：把剧情状态映射到帧，输出可复现视频。

外围（控件样式、渲染框架、音频/字体/工具链）**优先复用成熟开源**，不重复造轮子。

### 1.2 先找后造的决策顺序

每个技术需求先按以下顺序处理，禁止上来就自研：

1. **GitHub 检索**：是否已有成熟开源实现覆盖该需求。
2. **三维评估**：
   - 许可证：MIT / Apache-2.0 / BSD 等宽松许可可直接引用；GPL/自定义许可需单独评估；商业许可不可贸然引入。
   - 成熟度：星标、最近提交、issue 活跃度、是否个人一次性项目、测试覆盖。
   - 契合度：技术栈（React/TS/ESM）、架构方向（确定性/纯函数 vs 交互式网页）、是否带入我们不需要的重型依赖。
3. **选型结论三选一**：
   - **直接引用依赖**：宽松许可 + 成熟 + 契合，纳入 package.json。
   - **只读借鉴设计**：许可可参考但成熟度/契合度不足，学其结构与交互，不拷代码。
   - **自研**：找不到合适开源，或需求属于自研核心边界。

### 1.3 红线

- 不 fork 整套复古 OS / 网页桌面项目作为底座。
- 不替换已验收的 Window Manager / Runtime（它们与交互式网页桌面目标不同）。
- 代码/样式可参考，**系统美术素材（图标、字体、系统界面、商标）不直接搬**，走自制或授权。
- 引入依赖前登记许可证与来源；GPL 类依赖必须评估传染性。

## 二、已核验项目清单

### 2.1 视频渲染引擎

| 项目 | 成熟度 | 许可证 | 定位 | 结论 |
| --- | --- | --- | --- | --- |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | 79.7k star，活跃 | **Remotion 自定义许可**（非传统 OSI 开源） | React 程序化视频框架，按帧渲染 MP4 | M5 渲染核心候选；采用前核对 5.0 新许可与免费资格 |
| [jsongo/open-motion](https://github.com/jsongo/open-motion) | 11 star，新项目 | MIT | Remotion 替代，React 程序化视频 | 暂不引入，仅跟踪；太新未验证，不替换 Remotion |
| [givemotion/givemotion](https://github.com/givemotion/givemotion) | 新项目 | MIT | AI agent 写 HTML/CSS→自审帧→FFmpeg 渲染 MP4 | 借鉴"结构化片段 + 逐帧确定性渲染 + 自审"思路；其每次生成代码的路线与我们组件复用不同，不引依赖 |

### 2.2 复古 UI 组件与样式

| 项目 | 成熟度 | 许可证 | 定位 | 结论 |
| --- | --- | --- | --- | --- |
| [botoxparty/XP.css](https://github.com/botoxparty/XP.css) | 3.2k star，活跃 | **MIT**，纯 CSS 无 JS，框架无关 | XP/98 控件样式框架 | **M2 首选参考**：标题栏、按钮、输入框、边框、阴影、配色规范 |
| [React95/React95](https://github.com/React95/React95) | 3.9k star，活跃 | 代码 **MIT**；美术素材归 Microsoft | React Win95 组件库 | 组件化与控件状态参考；95 风格不等于 XP，样式不能直接套 |

### 2.3 Win11 桌面与现代控件参考（M2.1 / M2.2）

> 前两项已于 2026-12-16 查 GitHub 仓库页核验（star / commits / 许可 / 技术栈）；后三项仍待核。源码级组件树 / Token / 状态管理须在 Gate A clone 后核对，不凭 README 下结论。

| 项目 | 技术栈 / 许可（核验） | 定位 | 借鉴层次 | 结论 |
| --- | --- | --- | --- | --- |
| [blueedgetechno/win11React](https://github.com/blueedgetechno/win11React) | **9.6k star，1448 commits，fork 1.3k，CC0-1.0**；clone commit `afb02e79`（2024-08-11，已归档只读）；React 18.3.1 + Redux 4.2.1 + react-redux 8.1.3 + Sass 1.77 + FontAwesome 6.6，另含 Firebase/axios/sentry/tauri/react-player/i18next 等演示依赖；窗口状态为命令式 reducer（`size/hide/max/z/dim`、独立 z 层级 `hz`），拖动缩放为 DOM 直改 | 完整 Win11 仿桌面：桌面 / 右键 / 开始菜单 / 搜索 / 小组件 / 任务栏 / 日历 / 商店 / 终端 / 计算器 / 记事本 / 资源管理器 / 设置 / 窗口拖动缩放吸附 / 主题壁纸 | 视觉 + 整体结构 | M2.1 整体桌面蓝本；Redux、命令式状态机、独立 z 层级、DOM 直改拖动缩放不照搬；`Disdero/win11React` 别名在本次 clone 中未复现 |
| [gbFinch/windows-11-web-ui](https://github.com/gbFinch/windows-11-web-ui) | **0 star，clone 实际仅 1 条提交**（`3d73c3a`，2026-02-28；GitHub 旧页面"3 commits"已过时），MIT；React 18.3.1 + TS 5.6 + Vite 6 + @fluentui/react-icons 2.0.258，**无状态管理库**，App 本地 useState；CSS Modules + CSS 变量 `src/styles/theme.css`；9 个 Vitest 测试文件（仅回调/渲染级）；任务栏图标与开始菜单点击在源码中未接线 | 桌面 / 任务栏 / 开始菜单 / 可拖动缩放窗口 / This PC / CSS Design Tokens，仅 This PC 一个可开窗应用，其余静态数据 | 组件 + 代码组织 | M2.1 组件拆分、主题变量分组、窗口交互姿态参考；成熟度低，README 功能清单以源码为准，不作成熟架构依据 |
| microsoft/fluentui | 微软官方；MIT | Fluent UI React v9 / Web Components：Button / Dialog / Menu / Tooltip / Input / Checkbox / Tab / Dropdown / 主题色 | 组件 + 规范 | M2.1/M2.2 现代控件细节参考；不让 Fluent 接管整个桌面 |
| fluent-org/fluent-windows | 第三方；标注 MIT，成熟度待核 | Fluent 风格 React 组件库、主题提供器、Hooks | 组件补充 | M2.2 可选补充，不作核心依赖 |
| chrishtu/windows11 | TS + HTML + CSS；标注 MIT | 主题 / 壁纸 / 窗口标签 / 文件拖放 / 资源管理器 | 交互补充 | M2.2 资源管理器交互参考，不作主架构 |

**M2.1 推荐组合**：win11React 定整体观感，windows-11-web-ui 参考 React + TS 组织与主题变量，Fluent UI 参考控件细节。

**引入原则**：不把任何一个整套项目作为桌面实现；保留现有 M1 WM，只借鉴视觉；Win11 样式拆成独立主题 Token，经现有 WindowShell / WindowLayer / Taskbar 等原语实现，不改 M1 运行时契约。开源代码许可证不覆盖其中图片 / 字体 / 图标 / 商标素材，分发前逐项核查。

### 2.4 桌面 OS 模拟（只读思路，不引依赖）
| 项目 | 成熟度 | 许可证 | 定位 | 可借鉴点 |
| --- | --- | --- | --- | --- |
| [Devildonia/windows-app-center](https://github.com/Devildonia/windows-app-center) | 1 star，个人 | MIT | Vite+Three.js+Rapier 3D 沙盒，Worker/iframe 隔离、OPFS 文件系统 | 模块化进程/文件系统思路；3D 与进程隔离与我们 2D 确定性引擎差异大，不引代码 |
| [wieslawsoltes/Win95](https://github.com/wieslawsoltes/Win95) | 11 star | 多 LICENSES；字体 SIL OFL；图标属 Microsoft | ES 模块 Win95，文件系统/绘图/命令行 | 包拆分方式、资产来源记录（asset manifest / 来源文档）做法 |
| [noisyloop/retro-os](https://github.com/noisyloop/retro-os) | 0 star，个人 | MIT | React Win95 桌面 + C++/SDL2 双版本，内置游戏 | 窗口拖拽、任务栏、开始菜单交互细节 |
| [Emupedia/EmuOS](https://github.com/Emupedia/EmuOS) | 模拟器聚合前端 | 依赖混合许可（含 jszip GPL-3.0/MIT），根许可未读全 | 游戏模拟器前端，jQuery/Phaser | 参考价值低，架构不同；若碰需逐个清查依赖许可 |
| [dhruvin-sarkar/DhruvinSarkar.dev](https://github.com/dhruvin-sarkar/DhruvinSarkar.dev) | 个人作品集 | MIT（页面标注，LICENSE 未直接复核） | React Win95 个人站，含 WebSocket/MSN 聊天通知 | MSN/QQ 式通知、聊天气泡、提示弹窗参考；其服务端 WebSocket 我们不做 |

## 三、许可证要点

### 3.1 Remotion 分层许可（已读 LICENSE.md）

- **免费资格**：个人；≤3 人营利组织；非营利；评估阶段（未商用）。符合者可商用做视频、可修改自用。
- **禁止**：复制/修改 Remotion 代码后出售、出租、许可或再授权其衍生品。
- **需公司许可**：超规模营利组织。
- 当前为个人/学生、本地离线渲染、不对外提供 SaaS 批量渲染，落在免费范围；**Remotion 5.0 许可将调整，正式采用前必须再核对一次条款**。

### 3.2 美术素材红线

- React95、Win95 许可证均注明：Windows 及关联图片属 Microsoft，不在代码许可覆盖内。
- 代码与样式可参考；图标、系统字体、界面美术、商标不可随工程分发。
- 素材走自制（React/CSS/SVG）、合法授权免费资源，或豆包生图后人工确认。

### 3.3 许可待办

- EmuOS 仓库根整体许可证与 GPL 依赖清单：引入前必须读全。
- DhruvinSarkar.dev 的 LICENSE 文件：下载源码前复核。
- 后续每个新引入依赖，在本节追加许可证与来源记录。

## 四、按里程碑的参考映射

| 里程碑 | 主要参考 | 用途 |
| --- | --- | --- |
| M2.1 Win11 Host 桌面 | win11React、windows-11-web-ui、Fluent UI | 整体观感、React+TS 组件组织、主题变量、现代控件细节 |
| M2.3 XP Theme + 视觉资产 | XP.css、React95 | XP 控件规范、React 组件化参考、素材目录与来源记录 |
| M3 App Plugin + QQ 专项 | DhruvinSarkar.dev、retro-os、Win95 | 聊天/通知/气泡/窗口任务栏交互细节 |
| M5 Remotion Renderer | Remotion（主）、open-motion（备选跟踪）、givemotion（自审思路） | 帧渲染、音画同步、批量渲染、质量自审 |
| 桌面架构 | windows-app-center、Win95、EmuOS（仅思路） | 模块化组织、应用注册、资产清单做法 |

## 五、后续待调研类别（GitHub 先找）

下列方向在对应里程碑开工前，先在 GitHub 检索成熟开源，找不到再自研：

- 音频：提示音/背景音效管理、音轨混合、FFmpeg 音频处理封装。
- 字体：可自由分发的复古中文字体/位图字体方案。
- 图标/头像：可授权复用的图标集、头像素材组织方式。
- 时间轴/动画：确定性动画曲线、缓动、循环帧动画组件。
- 校验/质量：状态快照比对、素材缺失检测、布局冲突检查的现成实现。
- 导入导出：JSON 项目校验、Schema 迁移、素材打包的成熟工具。

## 六、待验证清单

- [ ] 各参考项目源码目录结构、核心组件、测试覆盖、最近提交质量（对应里程碑前 clone 核对）。
- [ ] EmuOS 根许可与 GPL 依赖清查。
- [ ] DhruvinSarkar.dev LICENSE 文件复核。
- [x] win11React / windows-11-web-ui 源码结构、commit、许可、测试覆盖（M2.1 Gate A 已完成，见研究报告）。
- [ ] fluent-windows / chrishtu/windows11 的 LICENSE、star、活跃度与源码结构核验（M2.2/M2.3 前）。
- [ ] Remotion 5.0 新许可条款细查。
- [ ] Remotion 与现有 Electron + Vite 工程的集成方式（M5 前验证）。

## 七、核验局限

本文件结论基于 README、许可证页面与仓库元数据；未逐行阅读源码，未验证运行效果。凡标注"待验证"的条目，不作为引入依赖的最终依据。
