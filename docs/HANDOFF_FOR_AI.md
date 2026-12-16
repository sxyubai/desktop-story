# Desktop Story Studio · M2.5 Gate C 开工确认报告（基线复验 + 提交边界收口）

## 0. 当前正式状态

- M2.5 Gate B：已冻结。
- M2.5 Gate C：已授权，范围仅限 P1-1～P1-5 的 Win11 Host 视觉层及必要资源映射。
- 工作区隔离主体：通过；本轮完成必须项 A（310 基线复验）与必须项 B（提交边界收口）。
- M3.1 后端：挂起保护，八份文件未改、未恢复、未重构；pending 测试继续隔离。
- M2.5 Gate D：尚未验收；四件套全绿不等于视觉通过，Gate D 通过才收口。
- 本轮未开始 P1-1～P1-5：未接入图标，未修改菜单、任务栏、窗口样式。

## 1. 必须项 A：四件套基线复验（当前 main 工作区状态）

在含壁纸草稿的当前工作区状态下复跑，未先清理草稿。结果：四件套全部通过，测试 310 passed。

| 套件 | 结果 | 明细 |
|---|---|---|
| typecheck | 通过 | 各 workspace 项目 tsc -b Done，无类型错误 |
| lint | 通过（exit 0） | 我方源码 0 error / 0 warning；复刻目录已加入 eslint ignores，不参与扫描 |
| test | 通过 | 测试文件 21 passed (21)；测试 310 passed (310)；0 failed、0 skipped |
| build | 通过（exit 0） | electron-vite 三端产物成功，renderer 88 modules 打包完成 |

基线保护核对：
- 原有 310 项全部保留并通过，无失败、无跳过；未删除、跳过或弱化任何原有断言。
- 本轮无新增测试（P1 视觉编码尚未开始）；新增测试留待 P1 提交时单列统计。
- M3.1 pending 半成品测试继续不参与执行，不在 21 个运行文件之列。
- 工作区未修改任何测试文件。

复验中处理的工程卫生问题：lint 首轮报错全部来自被忽略的复刻标杆目录（eslint 不读 .gitignore，仍扫描其 js/jsx）。已在 eslint 配置 ignores 增加复刻目录，未改动既有规则、全局变量或我方源码；重跑 lint exit 0。

## 2. 必须项 B：提交边界收口

提交划分：
- 工程卫生提交（已提交）：.gitignore（忽略复刻目录）、eslint 配置（lint 忽略复刻目录）。隔离工程卫生，不含视觉代码、不含文档。
- 文档归档提交（本次）：交接稿、路线 A round1/round2 方案归档、工作区隔离报告、旧稿快照。文档与视觉代码分开。

保留未提交的未验收 P1-1 草稿（未混入工程卫生或文档提交，不视为 P1-1 成果）：
- HostWallpaper.tsx（位图 + CSS 兜底草稿）
- win11-default.jpg（检索候选图，475400 字节，非最终素材）
- vite-env.d.ts（位图 import 类型声明；必要性已由本轮 typecheck 间接确认，随 P1-1 正式接入复核生效情况）

后续提交约束：P1 视觉提交只含明确授权的 Win11 Host 视觉文件与必要资源映射；每次提交前后复校 M3.1 八份保护文件；候选壁纸在替换为白名单深色壁纸并通过核验前，不得提交为正式成果。

## 3. M3.1 八份保护文件复校（提交前 / 工程卫生提交后）

校验方式：工作区哈希对比 checkpoint + 逐文件计 diff 行数。两轮复校总 diff 0 行，八文件均不在改动清单中。

| # | 保护文件 | 提交前 | 提交后 | 结果 |
|---|---|---|---|---|
| 1 | previewState.ts | 0 | 0 | MATCH |
| 2 | story-runtime/index.ts | 0 | 0 | MATCH |
| 3 | story-runtime/reducer.ts | 0 | 0 | MATCH |
| 4 | story-runtime/aggregateReducer.ts | 0 | 0 | MATCH |
| 5 | story-runtime/lifecycle.ts | 0 | 0 | MATCH |
| 6 | story-runtime/lifecycle.test.ts.pending | 0 | 0 | MATCH |
| 7 | story-schema/schema.ts | 0 | 0 | MATCH |
| 8 | story-schema/sample.test.ts | 0 | 0 | MATCH |

## 4. 冻结边界未触碰

未修改 Runtime、WM、AppRegistry/AppDefinition、State-Command-Event 语义、桌面预览纯函数、ThemeSpec 字段形状、Story Schema；未接真实互联网/AI API/磁盘/远程协议；未引入复刻 Redux/Firebase/网络服务/大型 UI 库；未实现 XP/7/10 视觉。

## 5. 开工条件核对表

| 开工条件 | 状态 |
|---|---|
| Git 分支与状态记录 | 通过 |
| M3.1 checkpoint 保全（8/8 MATCH，0 行 diff，前后两轮） | 通过 |
| 壁纸草稿处置（保留为 P1-1 起点，未当最终素材） | 通过 |
| 复刻目录隔离（.gitignore + eslint ignores 双重排除） | 通过 |
| 视觉/后端路径隔离（无交集） | 通过 |
| 冻结契约保护（无 Runtime/WM/Definition/Schema 变更） | 通过 |
| 310 基线复验（四件套全绿，310 passed，无跳过/弱化） | 本轮通过 |
| 提交边界收口（工程卫生/文档/视觉草稿三分，草稿未提交） | 本轮完成 |

## 6. 结论与待办

开工条件：已满足必须项 A、B，等待复核本确认报告后再启动 P1-1～P1-5。

待复核通过后顺序：P1-1 壁纸位图收口 → P1-2 图标素材映射 → P1-3 任务栏/菜单/窗口样式对齐 → P1-4 六列网格与清单分离 → P1-5 工程卫生与来源登记；Gate D 以 V1～V4 实跑截图闭环验收，P0 清零方算收口。

备注：四件套结果为执行体在本地工作区实跑记录；复核方尚未独立访问仓库或执行命令。
