# Desktop Story Studio · M2.5 P1-2 阶段交付：本地图标白名单与三处统一映射（P1-1 壁纸待复核封口）

## 0. 当前状态

- Gate B 已冻结，Gate C 已授权 P1-1～P1-5。P1-1 壁纸实现、回退补强与 Electron 实跑证据齐备，**待 GPT 复核封口**；P1-2 图标接入本轮按授权先行完成，同样待复核。
- M3.1 后端挂起保护，八份文件零差异；310 原始基线保留，新增测试单独统计，不删除/跳过/弱化原断言。
- 本轮未动工 P1-3（任务栏/菜单/窗口壳质感）、P1-4（六列网格与清单分离）、P1-5（工程卫生收尾）。

## 1. 本轮变更清单（P1-2）

- `hostIcons.tsx`：由自研 24×24 扁平 SVG 占位改为本地白名单 PNG 映射；`hostIconKind` 归一 + `ICON_SOURCE` id→资源映射，`HostIcon` 渲染 `<img>`。
- 新增入库素材 `apps/studio/src/assets/icons/`（12 个 PNG）：应用/系统图标按复刻标杆白名单拷入，未带入其源码、Redux、网络服务或 UI 库。
- `styles.css`：图标 `object-fit: contain`，覆盖桌面 glyph、任务栏项、开始菜单条目/推荐条目，不拉伸变形。
- 新增/更新测试 `hostIcons.test.tsx`：已登记 id 渲染 `<img>` 且携带非空资源地址；未知 id 回退默认图标；同一应用 id 三处归一到同一图标种类。
- `assets/ASSET_SOURCES.md`：登记 12 个图标的来源仓库原路径、原名、规格与映射 id。

## 2. 图标映射口径

| 我方 id | 入库图标 | 说明 |
|---|---|---|
| `browser` | edge.png | Edge 环 |
| `file-explorer` | explorer.png | 资源管理器文件夹 |
| `notepad` | notepad.png | 便签列表 |
| `chat` | people.png | 群组/对话 |
| `aiclient` | cortana.png | 语音助手环 |
| `remote-control` | terminal.png | 远程终端 |
| `logtable` | docs.png | 笔记本列表 |
| `thispc` | thispc.png | 此电脑显示器 |
| `network` | network.png | 网络地球显示器 |
| `recycle` | recycle.png | 回收站 |
| `document` | document.png | 推荐文档占位 |
| 其余未登记 | default.png | 通用回退 |

三处复用同一映射：桌面图标层、任务栏窗口项、开始菜单固定/推荐条目，同一应用 id 取同一资源。

## 3. 素材规格与清晰度

- 64×64 源（cortana 96×96）用于桌面 48 / 任务栏 28 / 菜单 20 显示尺寸，全部缩小显示、不放大；系统占位图标 256×256。
- 生产打包：5 个大图单独出资源文件，64×64 小图内联为 data URI，未出现资源缺失。
- 未把低分辨率 PNG 放大当高清素材；图标透明留白由 `object-fit: contain` 保留。

## 4. 四件套结果

| 套件 | 结果 | 明细 |
|---|---|---|
| typecheck | 通过 | 各项目 tsc -b Done，无类型错误 |
| lint | 通过（exit 0） | 我方源码 0 error / 0 warning |
| test | 通过 | 测试文件 22 passed (22)；Tests 315 passed (315)；0 failed、0 skipped |
| build | 通过（exit 0） | 图标资源打包成功，无缺失 |

基线保护：原有 310 项全部保留；P1-1 新增 3 例、P1-2 新增用例单独统计，当前合计 315；pending 半成品测试仍不参与执行。

## 5. Electron 实跑核验结论与遗留项

生产构建 `electron-vite preview` 实跑（加载打包 `dist/renderer`，非 dev server）：

- 桌面 5 图标（48px）、任务栏 4 图标（28px）、开始菜单 6 图标（20px）均加载本地打包资源；探测 naturalWidth 对照显示尺寸，全部缩小无放大。
- 截图归档：桌面全景 `docs/screenshots/M25-P1-2-icons-desktop.png`；开始菜单展开 `docs/screenshots/M25-P1-2-icons-startmenu.png`。
- 菜单亚克力深色底、图标可读；同一 id 三处一致。

遗留观察项（不在 P1-2 改，移交后续）：

- `aiclient`（cortana 蓝环）图标偏空、辨识度偏低，品牌/图标取舍留 P1-3 后图标清单阶段定稿。
- 窗口圆角/边框/阴影/标题栏、任务栏与菜单亚克力质感、六列网格布局属 P1-3 / P1-4 范围，本轮未动。
- 右侧/底部窗口贴边、任务栏被上层叠压属布局与叠压，留 P1-3 / P1-4 核对。
- `libpng iCCP` 警告：本轮入库含 PNG，来源待后续图标阶段继续核对。
- 空 src/资源缺失回退已由壁纸测试覆盖；图标真实请求失败/解码失败 onError 场景非当前阻断项。

## 6. 边界核对

未改 M3.1 八份保护文件；未改 Runtime / WM / AppDefinition / ThemeSpec / Story Schema；未接入复刻 Redux / Firebase / 网络服务 / 大型 UI 库；未实现 XP / 7 / 10 视觉；未提前宣布 M2.5 完成。临时主进程取证代码已全部回退，`electron/main/index.ts` 与基线零差异。

## 7. 下一步

P1-1、P1-2 待 GPT 复核封口；复核通过后顺序进入 P1-3 任务栏/菜单/窗口壳视觉 Token 与样式对齐，P1-4 六列网格与清单配置分离，P1-5 工程卫生与来源登记；Gate D 以 V1～V4 实跑截图闭环验收。
