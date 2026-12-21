# 桌面故事 · 新会话交接

## 长期原则 · 新应用先取证再复刻

接手或派工时，先检查目标应用是否已有真实参考。新增 KOOK 等真实应用，优先上网找匹配系统、年代、版本和主题的截图、素材或录屏，也可直接向用户索取。缺少关键画面时，明确说明需要哪个页面或哪一步操作，暂停该部分界面实现，禁止凭想象补齐。

派工时把[应用开发规则](film/AGENTS.md)和参考资料一并交给执行者。验收时用实渲画面对照参考，记录来源和仍未核实的细节。

## 现在做什么

需要给 DeepSeek 派工时，先读 [并行开发指南](film/engine/DEEPSEEK.md)。里面有可复用的临时配置、文件隔离、命令和验收步骤。

[角色管理器](film/角色管理器.cmd)已经接入同一角色的多台独立电脑、拍摄起点、进度、复位与分支，以及用户追加的[局部重录](film/engine/STUDIO_GUIDE.md#只重录有问题的几秒)。日常使用从这里进入。旧版[角色桌面](film/角色桌面.cmd)和[临时桌面](film/桌面引擎.cmd)保留。验收使用虚构角色和临时工作区，未写入原有角色目录。

- [角色页面](film/out/studio/manager-check/home.png)、[拍摄存档](film/out/studio/manager-check/timeline.png)、[局部重录页面](film/out/studio/manager-check/retake-demo.png)、[接管设置](film/out/studio/manager-check/retake-defaults.png)、[远程入点](film/out/studio/manager-check/retake-guest.png)均为实际界面截图。
- [控制器](film/tools/cast_manager.py)管理浏览器与本地素材，角色及电脑身份见 [studio_cast](film/tools/studio_cast.py)，拍摄副本见 [cast_library](film/tools/cast_library.py)。默认工作区在 `film/out/studio/manager/`。旧版角色存档只在首启时复制，副本禁写回布置。
- [操作轨](film/tools/studio_tape.py)和[虚拟输入](film/engine/studio/performance.js)记录虚拟场景、输入内容的变化、事件时刻与电脑编号。节奏控制不需要记录操作者用来打拍子的键名。[重录](film/tools/retake.py)按选区还原独立场景，[合片](film/tools/retake_video.py)按视频帧和音频采样数剪接。重录版本可继续接管，来源目录需保留。旧 MP4 没有操作轨时，需要用原剧本或起点重录一次。

此前[统一桌面引擎五批](film/ROADMAP.md)已完成联调，正片暂停。重点入口为[角色桌面与重拍](film/engine/STUDIO_GUIDE.md)、[三角色配置](film/stories/studio/cast-demo.json)、[两台 Win11 互发文件的实录](film/out/studio/studio-20261221-185312-980770/take.mp4)及[微信深色](film/out/studio/wechat-dark.png)和[浅色](film/out/studio/wechat-light.png)。[早期文件联动](film/out/studio/qq253/qq-to-gpt.mp4)、[语音播放](film/out/studio/qq253/voice.mp4)保留旧画面。架构背景见[选型报告](research/desktop-selection/README.md)。

- 远程目标按电脑 ID 选择。可加载多台同系统的电脑。Win11 互连、XP → Win11、Win11 → XP、切换目标撤销共享均有回归。角色独立保存壁纸、图标布局与隐藏项、主题、记事本尺寸、通知、应用状态和虚拟盘，重新排列加载顺序也不应串号。双击[角色桌面](film/角色桌面.cmd)或使用带 `--cast` 的预览，F8 存当前角色，F9 轮换。
- 只实现 Win11 与 XP。用户没有提供 Win7 的参考，不凭想象开发。未来如要重启，先核对实物参考或有许可的开源桌面及版本。
- 微信主聊天视图依据用户提供的 1233×972 深色截图 `codex-clipboard-173445c0-edf3-48ad-8b74-b1c56ddfa162.png`，按实际渲染核对了分栏、工具栏、会话、气泡和输入框。头像为合成素材，人物和消息为虚构。浅色为同布局配色适配，没有单独的浅色实物截图。通话等未提供流程的入口仅作提示，未接任何外部通信服务。

### 角色管理和接管验收

在[双角色原片](film/out/studio/studio-20261221-193811-333654/take.mp4)的 4.40–9.60 秒，使用自动化鼠标与连续 23 次 a 键推进拼音和纠错，推迟回车发送。[新版本](film/out/studio/retake-20261221-201217-832497/take.mp4)保留运镜和接下来的拖放，742 帧、29.68 秒，音轨 29.67 秒，[核验](film/out/studio/retake-20261221-201217-832497/take.audit.json)无错误和复查项。[接缝和选词抽帧](film/out/studio/retake-20261221-201217-832497/check.png)已核对。选区外的两段音频与原片相关系数均超过 0.9999。另一份[同角色两台电脑](film/out/studio/studio-20261221-193723-531278/take.mp4)验证从已保存的场景开拍和中途还原远程草稿。

- [角色管理检查](film/tools/cast_manager_check.py)在隔离工作区新建、复制、编辑、布置和切换多机，复核进度、分支、复位备份、重开和原始文件字节。生成的 `film/out/studio/manager-check/synthetic-base.json` 可配合[接续剧本](film/stories/studio/cast-retake.json)使用。
- [接管检查](film/tools/retake_check.py)覆盖 F10 手录、选区、按住与连按、鼠标与点击分开、回车和自动发送、自由输入、保留原片、变长与等长、再次重录、倒计时、F7 取消和清理。[输入控件检查](film/tools/retake_editors_check.py)覆盖两套 QQ、GPT、记事本、微信搜索、文件重命名与切换电脑。
- 运行 `python -X utf8 -m unittest discover -s film/tools -p "test_*.py"`，33 项通过。旧的 78 项 Node 测试和 26 项桌面专项检查也已复跑。未做长录压力测试。场景仍要求在稳定桌面开始录制，画面中途出现的异步动画和播放进度可能与原片有差异。只替换选区，若剧情变化延续到后面，需扩大选区或另开拍摄分支。

### 上一轮验收

[微信跨机演示](film/out/studio/studio-20261221-185312-980770/take.mp4)共 766 帧、30.64 秒，音轨 30.63 秒。[核验记录](film/out/studio/studio-20261221-185312-980770/take.audit.json)和[抽帧](film/out/studio/studio-20261221-185312-980770/check.png)均可在本机查看。控制台单测覆盖 55 项基础、7 项 QQ 群聊、5 项双通道与附件、11 项网络队列。26 个专项检查脚本均已通过，包含 [角色存储与账户名](film/tools/roles_check.py)、[远程](film/tools/remote_check.py)、[双向共享](film/tools/cross_check.py)、[微信](film/tools/wechat_check.py)、[会话存档](film/tools/session_check.py)等。右键菜单和通知显示时，远程画面会为它们留出区域，见[主机通知](film/out/studio/roles-notice.png)。[从发送完成后重拍的片段](film/out/studio/studio-20261221-185515-741958/take.mp4)为 14.92 秒，373 帧。另用独立测试恢复资源管理器和隐藏了桌面快捷方式的记事本，核对了前台窗口、文字和文件。录制产物和角色私有存档均不提交 Git。

## 系统拖放

引擎功能优先做成通用能力。新应用通过 [desktop.drag](film/engine/studio/drag.js) 分别注册拖出和接收，不添加来源到目标的专用通道。见[协议、目标名和脚本](film/engine/DESKTOP.md#系统拖放)。已接入桌面、资源管理器、两版 QQ、微信、GPT 和播放器。文件夹默认复制，Shift 移动仅限来自桌面和资源管理器的文件。QQ 和微信均需确认后才发送。旧 QQ → GPT 脚本仍可用。

[拖放专项](film/tools/drag_check.py)使用临时磁盘，覆盖双系统复制与移动、播放列表、QQ 发送确认、取消、同名拒绝和从妈妈文件夹拖入 GPT 后分析七秒录音。另见[来源截图](film/out/studio/qq253/drag-source.png)。封面用文本文件占位，未验收真实空白末曲画面。复测运行 `python -X utf8 film/tools/drag_check.py`。

## 桌面入口与输入法 · 2026-12-21

| 后续修改要保留的行为 | 实现与复查入口 |
| --- | --- |
| 新增应用放桌面，双击启动。任务栏按钮随窗口打开而出现，最小化保留，关闭后移除 | [应用入口](film/engine/studio/story_layer.js) · [窗口与任务栏](film/engine/studio/windows.js)。还原动画从实际按钮位置开始，首帧要露在工作区内，避免 QQ 卡在任务栏附近 |
| 系统图标和应用共用注册表，与虚拟磁盘文件一起渲染。XP 回收站也按网格排列 | [注册与验收](film/engine/DESKTOP.md#桌面图标) · [渲染逻辑](film/engine/studio/explorer.js) · [图标样式](film/engine/studio/explorer.css)。桌面位于原生工作区，窗口管理器无需额外裁剪图标。专项检查按注册表核对数量 |
| Win11 使用 QQNT 客户端透明图，XP 使用旧工程经典企鹅 | [图标来源](film/site/assets/logos/SOURCES.md)。XP 图标的原始发行版本未核实。避免复用带蓝底的 `xp_task_qq.png` |
| 普通拼音输入至少显示 5 个不同候选词，精确编排的 compose 对象按脚本展示。保留脚本首选项和原有顺序。XP 用全拼，现代输入法可简拼 | [共享词表](film/site/ime-preview/candidates.js)先查拼音，再按首字母补足。新台词优先在脚本里给出合适的同音候选。对照 [XP](film/out/studio/icons/xp-ime.png)、[QQNT](film/out/studio/icons/w11-ime.png) 和 [GPT](film/out/studio/icons/gpt-ime.png) |

新脚本用 `{"target":"desktop.qq","double":true}` 启动 QQ，最小化后用 `{"target":"task.qq"}` 还原。旧脚本首次点击未运行应用的 `task.*` 时，[录制器](film/tools/studio.py)会改为双击对应桌面图标。若图标被挡住，先移开遮挡窗口。无需展示鼠标操作时可用 `{"app":"qq"}`。

本轮通过 55 项基础测试、[桌面专项检查](film/tools/desktop_icons_check.py)、[三窗检查](film/tools/window_check.py)和[远程连接检查](film/tools/remote_check.py)。桌面检查覆盖 1280×720、1366×768 两种分辨率，加入测试文件后检查重叠，并验证 QQ 最小化与还原、关闭后按钮消失及候选词数量。七秒脚本已在角色桌面改动后重录，见下方。

```powershell
node film/engine/test.mjs
python -X utf8 film/tools/desktop_icons_check.py
python -X utf8 film/tools/window_check.py
python -X utf8 film/tools/remote_check.py
```

## 七秒录音试排 · 2026-12-21

[当前引擎复录](film/out/studio/studio-20261221-183703-236502/take.mp4)为 63.20 秒，1580 帧，25 fps，[音画检查](film/out/studio/studio-20261221-183703-236502/take.audit.json)通过。下列时间码和相关系数只对应旧版。

[原始试排视频](film/out/studio/studio-20261221-160931-389869/take.mp4) · [操作脚本](film/stories/studio/studio-qq-seven.json) · [证据清单与复现命令](作品/陨星之茫/报平安/制作/第01集_七秒录音验收.md)。仅供引擎验收，保留原联动演示。67.20 秒，1280×720，25 fps，窗口化远程 XP，一次推近。约 30 秒看问题，34.09 秒完整播放，43.97 秒从源录音 3.50 秒附近回听，54 秒看峰值与回答，65 秒看未发送草稿。已抽帧并核对导出音轨，整段和回听主体与源音频的相关系数均超过 0.999。

[重启与换机检查](film/tools/qq_restart_check.py)已通过。新启动的虚拟机默认不带上次下载，显式保存并在同一机器标识下加载磁盘可恢复原字节。另一台机器不能直接按同名存档读回。需要聊天和待收附件时用 saveSession 或角色存档。动态互加好友不补建跨机路由。saveLayout 仅用于同次运行，需要跨次重拍时用 checkpoint。

## 前次联调 · 2026-12-21

- DeepSeek 参与 QQ 群聊内核与两套界面。主工作区已集成好友分组、群公告和成员、搜索置顶、撤回、历史滚动，并接入[附件和语音](film/engine/studio/qq_media.js)。XP 以音频文件呈现语音，QQNT 支持暂停、续播和切换。
- [GPT 工具](film/engine/studio/gpt_tools.js)支持多轮脚本对话、流式回复、波形定位播放和双区间峰值比较。对白由脚本提供，无在线模型调用。[PCM 解析](film/engine/core/pcm.js)读取真实采样。七秒测试录音在 3.5–4 秒和 4–4.5 秒的峰值分别为 −1.6 和 −25.3 dBFS，只能说明信号强弱有变化。
- 前期已通过 7 个浏览器专项检查。多附件改动后复跑了 55 项基础测试、7 项群聊单测和下表两项浏览器检查，均通过。联动短片为 1280×720、25 fps、43.72 秒，展示单个 WAV 的下载、拖放和分析。

### QQNT 文件交互与验收

QQ 内保留原生风格的文件卡，不添加 GPT 快捷链接。[拍摄脚本](film/stories/studio/studio-qq-file.json)先打开 GPT，再打开 QQ。点击 `qq.download.<uid>` 后等到 `qq.file.<uid>` 可见，移开 QQ 露出 GPT 主区，用 `dragTo` 拖到高亮区域。松开只添加草稿，发送后才分析。若脚本提示对话区被遮挡，先检查窗口位置和层级。

| 复测入口 | 已验证的行为 |
| --- | --- |
| [私聊文件与 GPT](film/tools/qq_file_check.py) | 取消下载不写盘、重名保护、字节一致、拖到 QQ 列表无效、移除后重新拖入、发送前不分析、发送后播放和定位 |
| [群聊与多附件](film/tools/qq_ui_check.py) | 群成员身份和文件卡间距、逐个拖入两份附件、重复拖入去重、单独移除、仅发送剩余附件。另检查两种分辨率和远程 XP |

下载等待固定为 350 毫秒，模拟传输。Win11 默认写入虚拟用户的 Downloads，XP 默认写入虚拟桌面。格式限制见[桌面引擎说明](film/engine/DESKTOP.md#联系人附件和语音)。多份 WAV 按附件排列顺序分析，区间比较使用最后成功读取的音频。群聊测试用的 DOCX 是占位文件，只验证界面与传递流程。

- [复测与重录命令](film/engine/DESKTOP.md#跨机录制)在仓库根目录运行。重录前检查本机 Edge、Playwright、`film/tools/bin/ffmpeg.exe` 和 `film/out/ping/爸爸唱歌_2008.wav`。两条演示视频均为本机输出。联动录制生成新的时间戳目录，首页链接的 `qq-to-gpt.mp4` 是本次手动另存的副本。

## 已有基础与协作方式

- 已用本机 DSH 0.3.0-rc.4 headless 完成首批隔离派工，Web 启动脚本未改。Headless 默认不使用 Web 托管凭据，本次通过临时 --patch 启用 credentials 服务，使用 deepseek-official / deepseek-flash。后续从当前工作树复制所需文件到干净副本，勿只复制 HEAD。按批次审查差异，实测后再合入。A 批见[群聊测试](film/tools/qq_group_check.py)。

- [双向私聊演示](film/stories/studio/studio-qq.json)与[键盘联动验收](film/tools/qq_check.py)使用明确配置的虚拟账号，未配置时默认不跨机。示例台词不属于正片。见桌面引擎说明 2.5.2。

- [应用框架](film/engine/core/applications.js)按电脑隔离。双击音频打开播放器，双击曲名返回文件位置。见[联动检查](film/tools/apps_check.py)和[自动拍摄示例](film/stories/studio/studio-apps.json)。

- [远程录音镜头演示](film/stories/studio/studio-camera.json)由全景和镜头表合成。运行方法及离线重剪见 film/engine/DESKTOP.md 第 2.4 节。

- 双击 Win11 桌面「远程桌面连接」打开同一台 XP，支持操作、重连、脚本转移文件与双时钟。见[远程验收](film/tools/remote_check.py)和[录制示例](film/stories/studio/studio-remote.json)。

- 双系统共用一个入口，F9 切换并保留现场，支持手动检查和脚本录制。鼠标使用校准曲线，无需用户录制轨迹。
- wmkit 已接入跨层排序与播放器测试窗。ZenFS 已接入 Studio，见[双系统磁盘检查](film/tools/disk_check.py)。两套资源管理器已共用 ZenFS 接口并按电脑隔离，APlayer 已接入两套皮肤，手动和自动录制均支持播放器、QQ 语音和 GPT 播放音轨，不采集宿主系统声音、麦克风或键鼠声。

## 接下来做什么

引擎剪贴板、批处理、跨机共享与角色桌面均已完成，操作说明见[指南](film/engine/STUDIO_GUIDE.md)。下列事项留到用户恢复制作后再做。

后续制作事项

1. 另存测试混音，保留原测试基准。爸爸和“老许，关了”要能听出是两个人，广播用连续分轨跨过停唱点。先盲听再决定是否用“广播还在”，不能凭峰值断言剪辑。
2. 资源管理器拖入 GPT 已跑通。按[桌面录制修改方案](作品/陨星之茫/报平安/制作/第01-03集_桌面录制修改方案.md)用真实封面验证妈妈文件夹与空白末曲同框，复核拖入后的构图。不要把试排里爸爸账号发文件当成剧情来历。

窗口与资源管理器回归可复用[三窗检查](film/tools/window_check.py)、[资源管理器检查](film/tools/explorer_check.py)、[远程文件脚本](film/stories/studio/studio-explorer.json)和[双系统音乐录制测试](film/tools/music_check.py)。

## 恢复拍摄时

《报平安》仅有[第一集开头 90 秒试拍](样片/报平安/README.md)，v04 待修。引擎已支持远程 XP，旧试拍尚未按新流程重录。先看[连续性与制作约定](作品/陨星之茫/报平安/制作/连续性与制作约定.md)和[桌面录制修改方案](作品/陨星之茫/报平安/制作/第01-03集_桌面录制修改方案.md)。默认占位声线为试听 02（sid 28）。

## DeepSeek 派工与接续

三项 DSH 工作已结束，退出码均为 0，无后台派工。仅传递必要的聊天模块或接口约定、虚构测试数据，没有提供微信参考图、真实聊天或个人素材。均用 DeepSeek Flash。局部重录涉及多处联调，由主工作区完成。

| 临时工作目录（位于系统 TEMP） | DeepSeek 产出 | 主工作区复核 |
| --- | --- | --- |
| `xgram-dsh-cast-7b118460c78e4e8aa3bd009841b6f802` | [角色与电脑身份测试](film/tools/test_cast_identity.py) | 主工作区修正旧用户名与电脑名的断言，10 项通过 |
| `xgram-dsh-4cb60854a3ab4330b4ca32db8d4af684` | [双通道和附件回归](film/engine/tests/chat-channels.mjs) | 检查路由隔离、来源、字节快照和附件重载，5 项通过 |
| `xgram-dsh-network-1797848201991` | [网络队列](film/engine/core/network_queue.js)与[单测](film/engine/tests/network-queue.mjs) | 主工作区调整大包引用释放、长定时器和测试路径，11 项通过 |

主工作区完成界面、角色、远程、队列接入、脚本录制与浏览器验收。未统计可比较的实际费用，未按模型用量折算节省额度。

1. **确认进度。** 先看当前工作树和正在执行的任务。QQ 群聊投递与两套界面已有实现，旧任务书中的 A、B 批只作示例。发现上次任务未结束时，先核对进程、输出和实际差异，避免重复派工。
2. **划分文件。** 写明目标、可改和只读文件、接口示例、验收命令及停止条件。从当前工作树复制必要文件到本次临时目录的 `base` 和 `work`，保留未提交改动。保留 `base` 作比较，只在 `work` 启动 DSH。双方避免同时编辑同一文件或写同一录制目录。
3. **选择入口。** 用 `Get-Command dsh -All` 检查本机入口。已验证版本为 DSH 0.3.0-rc.4。PowerShell 中将 `$cli` 指向该包的 `lib/bin.js`，先运行 `node $cli headless --help`。本机完整步骤见 [并行开发指南](film/engine/DEEPSEEK.md) 第 2 至 4 节。临时 `$patch` 启用托管凭据服务，使用 `deepseek-official` 和 `deepseek-flash`，不在文件或聊天中填写密钥。
4. **执行与验收。** 在副本内先验证只读任务。确认范围后，按下方命令运行，记录退出码。返回 0 后仍需比较 `base` 与 `work`，检查越界修改和测试断言。主仓文件若已变化，以 `base` 为共同基线逐段合并。回主仓复测，并记录哪些改动由谁完成。
5. **交接或中断。** 留下批次、临时目录、可改文件、进程状态、退出码、已通过和待验收项目。只记录必要结果，不提交凭据或诊断日志。统计效率时分开记录模型用量、并行等待和人工返工，不能直接折算为 GPT 额度。

以下命令在指南初始化变量、设置 `$task` 并进入 `$work` 后执行。每次使用独立的 `$job` 目录。

```powershell
node $cli headless --patch $patch --permission-mode workspace-write --approval-policy never $task 1> "$job/result.txt" 2> "$job/diagnostics.log"
$code = $LASTEXITCODE
Set-Content -LiteralPath "$job/exit-code.txt" -Value $code
if ($code) { throw "DSH 退出码 $code，请检查本次诊断" }
git diff --no-index --stat -- $base $work
```

比较副本时，Git 退出码 1 表示有差异，大于 1 才表示比较失败。
