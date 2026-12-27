# 桌面引擎功能盘点 · 2026-12-21

以 `54ef788` 为引擎基线。验收从[临时桌面](../桌面引擎.cmd)或[角色管理器](../角色管理器.cmd)进入，关注用户能否直接操作、看到结果、换台电脑或重开后继续。引擎注册的脚本动作和用户能直接操作的界面分开判断。

**下方 33 项清单保留开发前的基线。** 当前行为见[第一阶段复测](#第一阶段复测)、[角色和应用复测](#角色和应用复测)以及[开发路线](../../计划与建议/引擎/ROADMAP.md#桌面优先的开发顺序)。

## 深色 QQNT 群聊复测 · 2026-12-23

实物来自用户提供的 Windows 窗口截图（1684 × 1210，原始临时文件 `C:/Users/Shiraha/AppData/Local/Temp/codex-clipboard-d850a69f-5123-4285-908e-51b4cd0bb410.png`）。仅核对外观与相对位置。测试中使用虚构角色、群名和群公告。

- 以聊天区为参照，群公告和成员区背景同为 `#222222`，纵横分隔线为 `#2F2F2F`。公告区和成员区之间的横线在 y=405，右栏左边界 x=1411，向下延续至窗口底部。输入框、历史记录和发送按钮均在分隔线左侧。
- [引擎实拍](../out/studio/qq-nt-panel/group.png)采用原有 1685 × 1208 模板，窗口外框与参考有 1–2 像素差异。[复测](../tools/qq_nt_panel_check.py)核对七处底色、三处分隔线、三十人名单滚动、发送和切换私聊后恢复宽度。QQ 保留模板字号，拍摄时用镜头推近输入框、选区和新消息。
- 追加核对这台 Win11 上的深色 QQ，比较窗口化和最大化、群聊右键菜单、群消息设置和成员搜索。检查中没有发送消息或更改真实会话设置。实机窗口约 1125 × 809，最大化约 1707 × 912 个逻辑像素。导航、列表、群栏和输入区高度保持，只有中间区域伸展。[引擎最大化](../out/studio/qq-nt-panel/group-maximized.png)与还原都已验证，另有指定取景框的旧镜头仍按原框缩放。
- [群成员搜索](../out/studio/qq-nt-panel/member-search.png)在原处展开，输入名字、备注或编号过滤，按 Esc 或清空后失焦恢复。公告正文支持滚动，箭头尚无详情页。虚拟群消息菜单支持[允许提醒和接收但不提醒](../out/studio/qq-nt-panel/group-preferences.png)。独立聊天窗口、群助手、批量管理、屏蔽和移除尚未移植。

### QQ 会话和分段时间

用户的四幅标注图保存在本机临时路径 `%TEMP%/codex-clipboard-<编号>.png`。错误的图钉和时间见 `396e8178-9096-43be-8e81-6ddb87e627ed`、`90ecc503-f3ab-4a9e-a656-751a1383cb43`，实物状态见 `1cc62f11-e50c-4e24-8d18-6f87174b6874`、`7e42fb36-15db-4a2c-8e15-bfa18a2a2dd6`。不把真实账号内容写入剧本或测试。

- [四种状态同屏](../out/studio/qq-nt-panel/time-and-badges.png)。普通区 #222222，置顶区 #2F2F2F，当选行 #484848。正常提醒未读红底 #F74C30，免打扰未读灰底 #4E4E4E。已读且免打扰时显示划线铃铛。超过 99 条显示 99+。手动标记未读只影响读数，不能触发新消息通知。
- 《两张》01 的问题出在用末条时间绘制顶部浮牌。02 以消息发送时间为准，收到的离线消息保留原始时刻。按本片约定，第一条有时间的消息和相邻间隔达到 300 秒的消息在上方显示时间。逐条比较，不能按整五分或对上次时间牌累计。该阈值是本项目约定，尚未对真实客户端计时。列表显示最近一条消息的时间。
- [会话复测](../tools/qq_nt_inbox_check.py)覆盖 QQ、微信、跨午夜、离线补收、4 分 59 秒、5 分钟及连续短间隔。XP 客户端保留逐条时间，点阵字见[年代核对](XP_MATERIALS.md)。

## Win11 记事本复测 · 2026-12-23

实机在空白文档核对原宽度、最大化再还原、查看菜单、H1、列表、更多和缩放。用户提供的宽窄参考图编号为 `82c610a8-6d5d-40dd-9ba8-9ade91a64fb1`、`98404091-770a-4e6c-bd54-38d40377c5b4`，旧版对比和两处问题为 `55f12004-9a42-4d90-8529-5e9d1dcf94e0`、`0d5ea41e-4335-4843-9ff2-a17201b2c814`、`fa3c7552-f572-480e-a6f7-59026d248075`，路径同上。

- [宽窗](../out/studio/nt-note/wide.png) 2142 × 1173，[窄窗](../out/studio/nt-note/narrow.png)内容区 638 × 524，按 150% 核图。标题、工具、状态栏高约 60、50、48 像素。最小化、最大化、关闭各占 69 × 42，图案约 15 × 15，最小化横杠约 1–2 像素粗。[原尺寸](../out/studio/nt-note/controls-normal.png)与[最大化](../out/studio/nt-note/controls-full.png)分别检查实际笔画。窄窗按整词缩短换行方式。
- 正文为 #FFF，编辑区 #272727，左内边距 24 像素。参考首行八个汉字宽约 176，正文行距约 28。引擎按现有系统微软雅黑常规体 11 磅匹配。字号、字距、亮度均单独检查，Edge 和原生编辑器的文字边缘抗锯齿仍有差别。
- [双标签宽窗](../out/studio/nt-note/wide-tabs.png)与[双标签窄窗](../out/studio/nt-note/two-tabs.png)参考实机空白页。点击「＋」新建，窄窗出现前后切换箭头。已测切换、保留选区、改编码、关闭时取消、恢复快照与还原窗口尺寸。切换时复用同一编辑器，不跨标签恢复撤销历史。
- [选区](../out/studio/nt-note/selection.png)、[标题](../out/studio/nt-note/headings.png)、[更多格式](../out/studio/nt-note/more.png)、[预览](../out/studio/nt-note/markdown.png)均为可操作界面。[控件测试](../tools/notepad_ui_check.py)核对光标、全选和局部选择、缩放、隐藏和恢复状态栏、折行、三种换行、四种编码及重开后的实际文件。菜单写入 Markdown 源码，预览仅支持常用子集。原生底栏单击缩放和编码未出现菜单，引擎为拍摄保留直接操作入口。公告和设置图标只有外观。
- 另参照微软对[选区计数](https://blogs.windows.com/windows-insider/2023/12/07/announcing-windows-11-insider-preview-build-26010-canary-channel/)、[文本格式](https://blogs.windows.com/windows-insider/2025/05/30/text-formatting-in-notepad-begin-rolling-out-to-windows-insiders/)、[缩放](https://blogs.windows.com/windows-insider/2018/07/11/announcing-windows-10-insider-preview-build-17713/)和[换行方式](https://blogs.windows.com/windows-insider/2018/05/09/announcing-windows-10-insider-preview-build-17666/)的说明。按钮次序、展开位置以用户当前安装版本为准。

## 角色和应用复测

2026-12-22 使用虚构账号和临时角色库验证。以下结论优先于文末的历史基线。

| 场景 | 当前结果 | 验收 |
| --- | --- | --- |
| 角色关系和换机 | QQ 与微信分通道维护联系人、群、草稿和附件。账号交换及换回后，待收消息跟随账号，网络设置与原始文件留在电脑 | [角色关系](../tools/cast_relations_check.py) · [换机](../tools/cast_exchange_check.py) |
| 断网、关机、未入场 | 保存并结束后恢复聊天和附件，保留剩余延时。收件方可单独上线接收已联网发出的消息。分支与日常存档独立。关闭程序后不继续计时 | [待传输](../tools/cast_transit_check.py) · [界面](../out/studio/workbench-check/transfers.png) |
| 跨机共享 | 未完成的远程剪贴板和拖放在断开后取消。队列中的聊天保留进度 | [断开](../tools/cross_check.py) · [计时与顺序](tests/network-queue.mjs) |
| 本地文件传递 | 从浏览器将 TXT 经微信发往 XP，保存后用 QQ 回传，在 GPT 草稿中定位并打开。取消确认不会发送，旧路径的同名文件不会替代原下载项 | [文件检查](../tools/file_flow_check.py) · [右键菜单](../out/studio/file-flow/draft-menu.png) |
| 电源状态 | 关机黑屏保持纯黑，可从关机状态开录或保存起点。启动、登录、锁屏、重启和关机进入操作轨，电源画面仍为简化模拟 | [验收脚本](../tools/workbench_power_check.py) · [双系统抽帧](../out/studio/power-verified/review.png) · [样片](../../README.md#拍摄开机和关机) |

## 第一阶段复测

| 项目 | 修改后的结果 | 专项与复现实例 |
| --- | --- | --- |
| 浏览器 | Win11 固定按钮、开始菜单、桌面、脚本和通知都打开同一套网页、历史和下载。XP 也已回归 | [入口检查](../tools/web_check.py) · [浅色](../out/studio/web/w11-light-task.png) · [深色](../out/studio/web/w11-dark-task.png) |
| 文本 | 两端临时桌面双击 TXT 进入记事本。支持 UTF-8 保存与另存，外部改名后仍跟随文件，外部替换时不静默覆盖。XP 快速关窗未再报错。未知类型隐藏空的打开方式 | [文件测试](../tools/notepad_files_check.py) · [Win11 菜单](../out/studio/notepad-files/w11-menu.png) · [XP 菜单](../out/studio/notepad-files/xp-menu.png) |
| 复制与键盘 | 新增同目录副本，跨目录冲突可整批取消或保留两者。改名、复制、移动可撤销和重做。方向键能选中第二项，Ctrl+L 聚焦地址栏，Alt+↑ 回上级 | [双系统导航](../tools/desktop_navigation_check.py) · [磁盘检查](../tools/disk_check.py) |
| 桌面排满 | 1280×720 放入 111 个文件，Win11 总计 126 项，XP 134 项，滚动后均有 0 项无法到达。另在 960×540 验证最右侧拖动和恢复布局 | [复测数据](../out/studio/inventory-20261221-231825-443336/report.json) · [Win11](../out/studio/desktop-navigation/w11-small.png) · [XP](../out/studio/desktop-navigation/xp-small.png) |
| 窗口与输入 | 切换记事本、资源管理器、微信和 QQ，检验快捷键、草稿、分屏、模态拦截和布局恢复 | [切换测试](../tools/window_input_check.py) · [Win11](../out/studio/window-input/w11-split.png) · [XP](../out/studio/window-input/xp-files-note.png) |
| 设置与提醒 | 深色、浅色和 XP 都验证了免打扰、未读、清除、恢复提醒、跨机隔离。未验收外壳所有设置页 | [通知与设置](../tools/desktop_settings_check.py) |
| 多鼠标 | 多条轨迹可同帧点击和独立拖文件。测试真人鼠标与虚拟指针共用同一台电脑及双向远程映射 | [核心](tests/pointers.mjs) · [桌面](../tools/pointers_check.py) · [浅色](../out/studio/pointers/w11-light.png) · [深色](../out/studio/pointers/w11-dark.png) · [XP](../out/studio/pointers/xp-classic.png) |

诊断使用虚构文件和临时桌面，复测注册模块数为 Win11 23 个、XP 19 个。`outside` 统计初始屏外项目，`unreachable` 统计尝试滚动后仍无法完整显示的项目。复测没有页面异常。以下段落和基线计数仅描述 `54ef788`，不作为当前缺陷清单。

## 证据与口径

本轮按桌面系统、文件与应用、角色通信三个方向拆出 33 项能力。12 项已实现，14 项部分实现，2 项仅有界面，5 项缺失。拍摄工具另列，不计入这 33 项。

- **已实现**　表中指定的操作已经能走通，结论限定于该行描述。
- **部分实现**　有可用路径，仍有入口、系统、数据或交互不一致的情况。
- **仅有界面**　能看到入口，但执行后没有目标操作，或只给出提示。
- **缺失**　在当前 Studio 中没有找到这项能力。外部服务、完整宿主系统和未获参考的应用不作为必做项。

临时桌面在 1280×720 下，Win11 有 15 个桌面入口和 22 个注册模块，XP 有 23 个入口和 18 个注册模块。模块包含系统服务，图标也包含外壳自带程序，两者不能相加计算应用数。XP 外壳自带的画图、Word 等入口未逐项验证，不据此宣称支持编辑或存档。下面的结论按具体操作划分，不折算总体完成率。

## 双系统实测

| 直接操作 | 观察结果 | 影响 |
| --- | --- | --- |
| Win11 分别点任务栏和桌面的 Edge | [任务栏](../out/studio/inventory-20261221-225212-590335/w11-task.browser.png)打开旧窗口 `browser`，离线首页加载失败。[桌面](../out/studio/inventory-20261221-225212-590335/w11-desktop.browser.png)打开 `web`，此时同时有 `task.browser` 和 `task.web` | 用户不能确定哪个入口能回到已有标签和下载记录 |
| 双击桌面 `audit.txt`，查看打开方式 | [Win11](../out/studio/inventory-20261221-225212-590335/w11-text.png) 和 [XP](../out/studio/inventory-20261221-225212-590335/xp-text.png) 默认均为文本预览，另一项为文档阅读器 | 两者均为只读，记事本未注册为虚拟文本编辑器 |
| 右键 `other.xyz`，点「打开方式」 | [Win11](../out/studio/inventory-20261221-225212-590335/w11-unknown.png) 和 [XP](../out/studio/inventory-20261221-225212-590335/xp-unknown.png) 都能勾选「始终使用」，候选应用为空 | 看得到选项却无法完成选择 |
| 同目录复制、粘贴 `alpha.txt` | 两端均拒绝同名写入，原文件保留 | 有防覆盖保护，无法直接创建副本 |
| 在目录里选中第一项，按方向键、Ctrl+L、Alt+↑ | Win11 网格按 →、XP 详情列表按 ↓，选中项均未变。另两个快捷键未聚焦地址栏或返回上级 | 仅有相应鼠标路径，键盘操作会中断 |
| 新增 111 个虚拟桌面文件 | [Win11](../out/studio/inventory-20261221-225212-590335/w11-crowded.png) 共 126 项，21 项完全在屏外。[XP](../out/studio/inventory-20261221-225212-590335/xp-crowded.png) 共 134 项，14 项完全在屏外 | 网格放满后仍向右排。可从资源管理器进入桌面目录找到文件 |
| XP 记事本编辑器初始化后约 100 毫秒关闭 | 复现了对空对象读取 `contentWindow` 的错误。外壳初始化后约 500 毫秒还会尝试聚焦已移除的编辑器，常规关闭未见此错误 | 需测快速开关和反复切换窗口，不能只测稳定状态 |

[本机诊断报告](../out/studio/inventory-20261221-225212-590335/report.json)包含注册表、文件关联、任务栏按钮、会话存档分区、上述探测值及异常堆栈。截图、报告和虚拟文件不提交 Git。换机后用[复查步骤](#复查步骤)生成新目录，具体数量随分辨率、角色与图标配置变化。

## 桌面与系统服务

| 能力 | 结论 | 已核实的边界和入口 |
| --- | --- | --- |
| 桌面图标与布局 | 部分实现 | [统一注册与布局](studio/selection.js)支持桌面文件和应用共用网格、移动、多选、框选、吸附、排序和隐藏。超出可用空间时无法直接点到屏外图标 |
| 窗口层级、焦点和遮挡 | 已实现 | [三窗检查](../tools/window_check.py)验证外壳、剧情窗口与播放器交替置前、最大化、最小化、任务切换与布局恢复。远程投影单独裁剪遮挡区域 |
| 统一分屏吸附和切窗快捷键 | 缺失 | Win11 原生外壳有自己的吸附控件。[窗口管理器](studio/windows.js)未给外壳、剧情和托管窗口提供一致的分屏与键盘切换能力 |
| 应用注册与任务栏 | 部分实现 | [应用注册表](core/applications.js)已有动作、文件类型和跨机引用检查。[窗口工具](studio/shell.js)可生成任务按钮。仍有外壳固定入口和 Studio 动作指向不同实例 |
| 主题、壁纸与个性化 | 部分实现 | [Win11 深浅切换](studio/theme.js)联动微信和选择器。[角色配置](studio/role.js)保存壁纸、隐藏项、图标布局和通知偏好。旧 QQ、GPT 保留自身外观，XP 独立皮肤。未把外壳设置页所有开关算作有效 |
| 通知中心 | 已实现 | [通知](studio/notifications.js)有弹窗、未读、免打扰、清除、跳转和保存。聊天、下载及网络状态均有接入 |
| 电源、时钟与异常 | 部分实现 | [机器状态](studio/machine.js)可锁屏、登录、重启、关机、开机。支持独立时钟，卡死与崩溃由引擎模拟。虚拟重启保留现有会话，不等于重建整个进程 |
| 虚拟剪贴板与右键菜单 | 已实现 | [交互检查](../tools/interaction_check.py)验证文字剪切粘贴、多个文件、输入区、菜单和不同电脑隔离。共享必须显式开启 |
| 任意来源到目标的拖放 | 已实现 | [拖放协议](studio/drag.js)按来源和接收区分别注册，按类型判定。基线默认复制。12 月 22 日复测已改为同盘移动、跨盘复制，来自应用的文件保留原件。聊天发送需确认，Esc 可取消。新应用仍要注册其支持的类型 |

## 文件、输入与应用

| 能力 | 结论 | 已核实的边界和入口 |
| --- | --- | --- |
| 虚拟磁盘与回收站 | 已实现 | [磁盘](core/filesystem.js)支持新建、改名、复制、剪切、移动、删除、还原、永久删除、存取快照。批处理会先检查冲突，拒绝移动系统目录或放进自身 |
| 同名冲突处理 | 部分实现 | 普通文件批处理拒绝同名，浏览器下载自动编号，保存选择器二次确认覆盖。三处行为不同，需要按操作区分策略 |
| 文件操作撤销和重做 | 缺失 | 回收站的「还原」只处理删除。未找到通用改名、移动、复制的撤销栈，文本编辑器内部撤销另计 |
| 资源管理器 | 部分实现 | [资源管理器](studio/explorer.js)可导航、多选、预览、查属性、切换查看方式。搜索只筛选当前目录名称，排序按钮反转名称顺序，目录快捷键不完整 |
| 打开方式与保存选择器 | 部分实现 | [选择器](studio/picker.js)支持选文件、文件夹、多选、另存与覆盖确认。已注册的类型能改默认关联并随会话保存，未知类型存在空菜单问题 |
| 记事本输入、编辑和窗口尺寸 | 部分实现 | 两端能手动输入。[窗口测试](../tools/notepad_check.py)覆盖 Win11 记住尺寸、位置和最大化。XP 自带编辑器有自己的文件菜单，数据未统一到 Studio 磁盘 |
| Win11 记事本「文件」菜单 | 仅有界面 | 点击标题下方「文件」没有打开菜单。现有 [桌面桥接](studio/desktop_bridge.js)主要提供窗口和文本控件定位 |
| 虚拟 TXT 打开、修改、保存、重开 | 缺失 | [文本预览](studio/explorer.js)与[文档阅读器](studio/viewers.js)可读。缺少直接编辑并写回同一文件的完整路径 |
| 输入法与编辑快捷键 | 部分实现 | [输入法检查](../tools/desktop_icons_check.py)覆盖 XP 全拼、现代候选和剧情输入。普通候选与精确编排分开，尚未验证所有控件的选区、撤销、粘贴与组合输入一致 |
| 离线浏览器 | 部分实现 | [浏览器检查](../tools/web_check.py)覆盖双系统站内搜索、标签、前进后退、收藏、历史、下载、复制及会话恢复。只访问已配置的本地页面。Win11 启动入口仍不一致 |
| 图片、视频和文档查看 | 已实现 | [查看器检查](../tools/viewers_check.py)覆盖图片缩放旋转、视频播放与全屏、PDF、DOCX、XLSX 和文本预览。限查看，不承诺复杂 Office 排版或编辑 |
| 音乐播放器 | 已实现 | [播放器](studio/music.js)使用虚拟文件，支持播放列表、暂停、定位、打开所在目录和会话恢复。可拖入音频，实际解码受格式影响 |
| 扫描预览和清仓管理 | 部分实现 | [剧情窗口](../site/ping/desktop.js)支持切换预设纸面、拖动裁切、标记和模拟回复。内容仍绑定演示场景 |

## 角色、通信与虚拟世界

| 能力 | 结论 | 已核实的边界和入口 |
| --- | --- | --- |
| 角色与电脑独立存储 | 已实现 | [角色检查](../tools/roles_check.py)覆盖换序重开、独立文件、草稿、外观和记事本尺寸。管理器支持一人多机、复制角色和拍摄分支，见[上轮验收](../../HANDOVER.md#角色管理和接管验收) |
| 多机远程和共享 | 已实现 | [远程连接](studio/remote.js)按电脑编号选择，Win11 可互连，也能与 XP 双向连接。同一时刻只投影一台远端。[跨机共享](../tools/cross_check.py)显式开启，断开或换目标会撤销 |
| 网络与多机并行 | 已实现 | [机器检查](../tools/machine_check.py)覆盖三台电脑、独立时钟、断线恢复及消息顺序。[网络队列](core/network_queue.js)支持延时、带宽和离线等待，范围是当前运行的虚拟环境 |
| 退出后继续推进在途事件 | 缺失 | [会话](studio/session.js)保存每台电脑的已注册状态。[拍摄起点](../tools/studio_direction.py)遇在途传输会拒绝保存。聊天中已到达、待接收的文件能随会话恢复，不能由此推断网络队列可以跨进程续传 |
| QQ、微信私聊和群聊 | 已实现 | [信箱](core/qq.js)、[消息路由](studio/qq_router.js)支持配置好的联系人、群成员、未读、草稿、离线投递与去重。QQ 与微信使用独立通道，未配置跨机身份时只作本地演示 |
| 聊天文件、图片、语音 | 已实现 | [附件](studio/chat_files.js)在发送时保存字节，接收后落入虚拟盘。覆盖确认、拒收、同名拒绝、重新打开、来源删除和转拖。语音使用本机素材 |
| 账号与关系管理 | 部分实现 | [角色管理器](studio/cast.js)可在新增电脑时分配编号。[配置处理](../tools/studio_cast.py)已有独立身份、自动互联、联系人与群组校验。同一通道不允许重复编号，运行中增加会话并不会重建跨机路由 |
| 已有账号换绑与历史迁移 | 缺失 | [现有存档](../tools/cast_library.py)核对账户编号。缺少独立账号库、换绑预览和迁移流程。不要直接改旧存档的账号编号 |
| 微信主聊天与通讯录 | 部分实现 | [微信检查](../tools/wechat_check.py)覆盖深浅主题、群成员、历史搜索、截图、语音、文件和置顶。深色有用户参考，浅色沿用布局，尚无独立实物对照。XP 复用同一聊天界面 |
| 微信通话 | 仅有界面 | [通话按钮](studio/wechat.js)只弹提示，未模拟接听或挂断。需要对应版本参考才能继续 |
| ChatGPT、Codex 对话和附件 | 部分实现 | [界面与实测](GPT_VIEW.md)包括两种外观、搜索、草稿、文件卡、图片、流式回复和停止。[工具](studio/gpt_tools.js)要显式调用才会展示音频波形、回听和比较区间。文字和操作记录由剧本提供 |

## 拍摄与录制

[拍摄存档、分支、局部重录](STUDIO_GUIDE.md)已经通过短片验证。按键推进台词和回车发送可以独立控制。长录、中后段入点等待和连续性仍待验证，详见[延后事项](../../HANDOVER.md#恢复录制工具开发时)。本次不以录制成片作为桌面功能的通过条件。

## 复查步骤

在仓库根目录运行。沿用 [Studio 说明](DESKTOP.md)的本机依赖，包含本地外壳、Python、Playwright 和 Edge。

```powershell
python -X utf8 film/tools/desktop_inventory.py
python -X utf8 film/tools/notepad_files_check.py
python -X utf8 film/tools/desktop_navigation_check.py
python -X utf8 film/tools/window_input_check.py
python -X utf8 film/tools/desktop_settings_check.py
node film/engine/tests/pointers.mjs
python -X utf8 film/tools/pointers_check.py
python -X utf8 film/tools/desktop_icons_check.py
python -X utf8 film/tools/interaction_check.py
python -X utf8 film/tools/web_check.py
python -X utf8 film/tools/roles_check.py
node film/engine/tests/network-queue.mjs
python -X utf8 film/tools/cast_relations_check.py
python -X utf8 film/tools/cast_exchange_check.py
python -X utf8 film/tools/cast_transit_check.py
python -X utf8 film/tools/cross_check.py
python -X utf8 film/tools/file_flow_check.py
```

第一条命令使用两台临时电脑，不读取管理器的角色档案。每次另建 `film/out/studio/inventory-时间戳/`，记录 `report.json` 和截图。诊断程序正常退出仅表示完成采集，需对照 `errors`、`browser`、`openWith`、`explorerKeys`、`sameFolder` 和 `crowdedDesktop` 查看实际行为。其余命令是带断言的专项检查。检查依赖和完整复跑范围见[交接记录](../../HANDOVER.md#本轮桌面验收)。
