# 桌面故事 · 新会话交接
> **项目状态：已废弃（2026-12-27）**　停止剧情创作、拍摄、引擎开发和后续维护。现有文件、原始视频、参考片与历史记录仅作留档，不作为继续工作的入口。


**文档入口**　新建计划、建议、审稿意见和任务书前先看[文件存放规则](README.md#新文件放哪里)。原路线图、语音工作台计划和创作提案已迁至[计划与建议总目录](计划与建议/README.md)。交接只记录进度和链接。

## 当前状态 · 2026-12-27

- **拍摄已暂停。** 第一轮粗剪只通过了文件和画面完整性检查，故事顺序和叙事可读性不合格，已经作废。没有删除原片、操作轨、参考视频、剧本或引擎文件。
- **新会话阅读顺序。** 先看[项目上下文清理记录](计划与建议/项目上下文清理记录_20261227.md)、[固定结构](作品/陨星之茫/系列设定/固定结构与已确认主线.md)和[XAST](作品/陨星之茫/系列设定/星茫时空公理.md)。候选试写稿、十二稿、十三稿、分镜和拍摄记录必须按清理记录中的用途阅读。
- **当前保留内容。** 当前保留《报平安》资料、系列设定、计划与建议、共用桌面引擎以及 `references/参考视频`。工作区有未提交改动，接手时继续核对分支和差异。

## 新会话先看这里 · 2026-12-27

- **不要自动拍摄。** 目前没有锁定的拍摄剧本，也没有可直接执行的《报平安》场景脚本。任何旧 `film/stories/studio/报平安_第一部_场*.json` 都是被否决的试拍脚本，只用于追溯本轮错误。
- **拍摄。** 保持真实应用的原有字号，读字和打字靠镜头推近、停稳和拉回。第二版已对照实机重拍。记事本的底栏读数随编辑变化。深色 QQNT 的群公告与成员栏和聊天底色一致，置顶看底色，普通未读红底，免打扰未读灰底。QQNT 和微信在相邻消息相隔至少五分钟时显示该条收发时间。XP QQ 保留逐条时间和[点阵字](film/engine/XP_MATERIALS.md)。[实测](film/engine/DESKTOP_AUDIT.md)用虚构账号复现。普通 ChatGPT 和双排输入区的 Codex 可在虚拟 Win11 桌面右键切换，[附件、回复、参考图及限制](film/engine/GPT_VIEW.md)已记录。发送 WAV 默认保留附件卡。
- **历史资料入口。** 《报平安》的十三稿、十二稿、连续性约定和制作资料均保留，但都是历史版本。不要把其中任何一个文件当成当前拍摄指令。

## 上次四部联审记录 · 2026-12-22（历史，只供回查）

旧交接已移到[历史交接记录](计划与建议/历史交接记录_20261222.md)。当时的分集安排、人物路线和试排顺序均已停止执行。当前只保留[四部剧情走向图](作品/陨星之茫/系列设定/四部剧情走向图.png)作为历史图片。

**已验收**　[《七秒》120 帧](样片/报平安/引擎试拍/报平安_01_A3_七秒_120fps.mp4) · [《几月份》90 帧](样片/报平安/引擎试拍/报平安_01_B3_几月份_90fps.mp4) · [60 帧版和同次拖拽对照](样片/报平安/README.md)。两次高帧率复拍分别为 5556 帧与 3506 帧，均为 2560×1440，有音轨。90 帧版通知共 250 帧，未见头像占位或退场黑块。打包版两档录制、局部重拍和重开均通过。默认仍为 60 帧。窗口只在浏览器提交新画面时更新。

**工作区**　分支 `codex/explorer-gpt` 有多批未提交改动。未提交、未推送。接手先核 `git status -sb` 和相关文件差异，保留并行工作。试拍与验证进程均已结束。清理临时构建和本机安装缓存的操作被自动审批拦截，缓存仍在，不影响正式入口。项目根目录继续只放现有 README 与 HANDOVER 两份 Markdown，系列设定保留在 `作品/陨星之茫/系列设定/`，系列提案和联审见[总目录](计划与建议/README.md)。

## 长期原则 · 新应用先取证再复刻

接手或派工时，先检查目标应用是否已有真实参考。新增 KOOK 等真实应用，优先上网找匹配系统、年代、版本和主题的截图、素材或录屏，也可直接向用户索取。缺少关键画面时，明确说明需要哪个页面或哪一步操作，暂停该部分界面实现，禁止凭想象补齐。

派工时把[应用开发规则](film/AGENTS.md)和参考资料一并交给执行者。验收时用实渲画面对照参考，记录来源和仍未核实的细节。

## 原开拍准备记录 · 2026-12-22（历史，只供回查）

**2026-12-22 · 切回剧情优先。** 现有引擎够做《报平安》第一场的操作和声音排练。先核对[十一场的屏幕动作](计划与建议/作品/陨星之茫/报平安/第01-03集_桌面开拍核对.md)，再听[第一集两句与七秒混音](作品/陨星之茫/报平安/制作/第01集_七秒试音.md)。未通过表演审听前不录正片。除基础架构和眼前这场必需的适配，延后其他开发。XP 2006 与 2008 仍能切换，两版私聊都收起 QQ 秀，工作台不再提供开关。

> 以下仍是旧联审记录，不是当前路线。

**历史收尾记录**　[四部剧情走向](作品/陨星之茫/系列设定/四部剧情走向.md)按《报平安》十二稿、《给姐姐的》六稿、《明早我自己来》调查篇三稿和系列设定并读。第三部停在第五集，第三部收尾与第四部仍是提案。人物只能使用自己见过的资料。不要让许满在调查篇猜中沈维舟，也不要把技术假设写成公理。

- [x] [工作台帧率](film/engine/STUDIO_GUIDE.md#开拍前选帧率)默认 60，支持 25、30、50、60、90、120。打包版已实测 90 和 120 帧的录制、鼠标横移、局部重拍、另存和重开。手动输出 1280×720，浏览器实际提交帧数另记。自动按标准画布双倍采样。旧素材沿用原帧率。
- [x] [A3 和 B3](样片/报平安/README.md)分别核了妈妈文件夹、听两次、按下和松手、只发送 0417 与本机删稿。两端开头没有输入法名称，深色、橙色首选与右侧 S 保留。B3 弹窗从首帧就有照片，退场无黑块。自动复查用 [ping_look_check.py](film/tools/ping_look_check.py)、[ping_name_check.py](film/tools/ping_name_check.py) 和 [ping_fps_check.py](film/tools/ping_fps_check.py)。
- [x] [模型试音和七秒混音](作品/陨星之茫/报平安/制作/第01集_七秒试音.md)已进 A3。旧声隔离，历史离线页仍是旧版。演员尚未定，未录完整 96 秒。没有批量生成后续配音。

**2026-12-22 · Windows 主入口已整合到根目录 [星茫桌面引擎.exe](星茫桌面引擎.exe)。** 见[工作台](film/out/studio/workbench-check/desktop.png)、[远程桌面](film/out/studio/workbench-check/remote.png)和[导演台](film/out/studio/workbench-check/director.png)。进入桌面前可以点「本场电脑」只加载需要的机器。工作台控制和虚拟桌面分别在独立 WebView 中显示。原来的 CMD 入口保留。XP 的角色壁纸使用现有系统素材的纯净 Bliss.jpg，防止背景自带图标和任务栏。

- [窗口外壳](film/tools/workbench/Window.cs)、[引擎适配](film/tools/workbench.py)、[工作台界面](film/engine/studio/workbench.js)共用角色管理器和拍摄存档。程序依赖项目内的引擎、系统资源、本机 WebView2 Runtime 及 `film/tools/bin` 内的运行库和 FFmpeg。
- 在仓库根目录用 PowerShell 7 运行 `./film/tools/build_workbench.ps1 -Engine` 可重新打包。C# 改动可省略 `-Engine` 仅重编窗口。JS、CSS 直接读取项目文件。改 Python 后可用 `.\星茫桌面引擎.exe --source` 调试，再打包引擎。先关闭工作台。首次构建需要联网下载校验过的 WebView2 SDK。
- 用户已选定[工作台左上角的标志](film/engine/brand/星茫.svg)。[原矢量路径](film/engine/studio/cast.html)位于 `.brand svg`，构建参数 `-ExportLogo` 用本机 Edge [导出](film/tools/workbench/export_logo.cjs) SVG、两张 4096 像素 PNG 和 10 种尺寸的 ICO，并重新编译窗口。见[高清素材目录](film/engine/brand/)。
- `.\星茫桌面引擎.exe --check` 运行[临时角色库验收](film/tools/workbench_check.py)。已验证重开后保留主题和免打扰，拍摄时点关闭会另存进度，原始布置和拍摄起点均保留。测试输出在 `film/out/studio/workbench-check/`，另看同级 `workbench-check.log`。不会载入日常角色档案。

截至 2026-12-21，已基于 `54ef788` 盘点当前 Studio 的 33 项操作能力。[功能清单与实测](film/engine/DESKTOP_AUDIT.md)分为已实现、部分实现、仅有界面和缺失。角色与接管已完成[短片验收](#角色管理和接管验收)。Win7 不排期。

## 2026-12-22 拖放、传输和电源验收

- [四鼠标实录](film/out/studio/w11-20261222-002612-615383/take.mp4)已检查四个原路径清空、目标文件完整。桌面与资源管理器共用同盘移动、跨盘复制规则。已下载的 QQ 附件拖入目录另存，拖入 GPT 加入草稿，保留原件。见[拖放回归记录](film/out/studio/drag-verified.log)。
- **跨应用文件。** [实际操作检查](film/tools/file_flow_check.py)从 Win11 本地网页下载 TXT，改名后在旧路径另写一份同名文件。复制到微信先取消再确认，XP 保存后复制到 QQ 回传。Win11 下载到原路径，放入 GPT 草稿，经[右键菜单](film/out/studio/file-flow/draft-menu.png)在资源管理器定位、用记事本打开。核对原文件、XP 副本和回传副本内容一致且彼此独立。入口复用 [drag.file](film/engine/studio/drag.js)，下载项跟随文件编号。
- **待传输。** [聊天路由](film/engine/studio/qq_router.js)按应用、账号、收件人和消息编号分别登记。[待传输记录](film/engine/studio/chat_transit.js)保存消息、附件字节和剩余延时。接收端确认后移除。已联网发出时允许收件方单独重开补收，离线发送需发件方先联网。群聊逐人补收。未入场电脑只提供路由资料。见[两人三机检查](film/tools/cast_transit_check.py)和[工作台列表](film/out/studio/workbench-check/transfers.png)。
- **保存范围。** [角色管理器](film/tools/cast_manager.py)在「保存布置」、正常结束和关闭时暂停传输、等待已发送消息回执，再保存各电脑和 `film/out/studio/manager/transfers.json`。该文件含虚拟消息、附件和按电脑记录的网络设置，旧库没有该文件时从空队列开始。布置时单机 F8 不代替整场保存。拍摄起点和进度独立保存本场相关内容，日常布置与副本互不消耗消息。远程共享传输仅限当前连接，断开时[取消该连接的拖放和剪贴板传输](film/out/studio/workbench-check/transfers-exit.png)。强退和断电不保证恢复。
- **电源镜头。** [原生工作台检查](film/tools/workbench_power_check.py)在 Win11、XP 各录开机、关机、关机再开机、锁屏登录并重启。[八条原片](README.md#拍摄开机和关机)均为 1280 × 720、25 帧/秒且生成操作轨。见[阶段记录](film/out/studio/power-verified/events.json)和[双系统抽帧](film/out/studio/power-verified/review.png)。旧版预览保留开机按钮，录制时隐藏。工作台用画面外的开机入口或 Enter。
- **电源接管。** [检查点](film/tools/studio_direction.py)保存各机电源阶段、剩余过渡时长和独立联网开关。[操作轨回放](film/tools/retake.py)恢复选区入点时暂缓计时，开始重录后继续。已用自动回放验证 [Win11 关机前到重新登录](film/out/studio/power-verified/win11-full-retake.mp4)、[Win11 黑屏入点](film/out/studio/power-verified/win11-cycle-retake.mp4)和 [XP 启动中途入点](film/out/studio/power-verified/xp-boot-retake.mp4)，另存版本并逐字节比对原片未改动。样片目录只保留视频和验收记录，临时库内操作轨随测试结束清理。

- **逐帧检查。** [本次解码记录](film/out/studio/power-verified/decoded.json)统计 8 条原片和 3 条重录的帧数、首尾帧亮度峰值与黑屏区间。以 YMAX ≤ 18 识别黑屏，区间从第 0 帧起算，含起点、排除终点。两系统黑屏开录首帧和关机结束尾帧均为 16。三次重录总帧数分别与原片相等，Win11 两次重录的黑屏边界与原片最多相差 1 帧，XP 本次一致。重跑后以新视频为准。

### 重跑工作台验收

关闭工作台后在根目录用 PowerShell 7 运行。每组使用独立临时角色库，完成后查看[工作台日志](film/out/studio/workbench-check.log)。源码调试可在 `--check` 后追加 `--source`。

```powershell
foreach ($group in 'transit', 'power', 'basic') {
    $env:XINGMANG_TEST = $group
    $job = Start-Process -FilePath (Resolve-Path './星茫桌面引擎.exe').Path -ArgumentList '--check' -WindowStyle Hidden -Wait -PassThru
    if ($job.ExitCode) { throw "$group 验收失败" }
}
Remove-Item Env:XINGMANG_TEST
```

## 接下来做什么

1. 保持拍摄暂停，不运行旧的《报平安》场景脚本，也不继续拼接现有粗剪。
2. 以[固定结构](作品/陨星之茫/系列设定/固定结构与已确认主线.md)为唯一已确认的剧情边界，以[XAST](作品/陨星之茫/系列设定/星茫时空公理.md)做因果校对。
3. 重新开拍前，先在剧本目录确定一份锁定稿，再为该稿单独编写并核对场景脚本。旧十三稿、旧分镜和旧试拍只能作为反面复盘材料。
4. 技术上若要继续工作，只做与当前剧情无关的引擎维护或回归测试，不能借技术测试推进剧情拍摄。

**以下为《报平安》及系列的旧待办，暂停执行。**

1. 先看[四部走向](作品/陨星之茫/系列设定/四部剧情走向.md)。确定第三部让父女走到哪一步，第四部如何交代两张真单。现稿、提案与幕后因果分开保留。
2. 回到[第一部开拍核对](计划与建议/作品/陨星之茫/报平安/第01-03集_桌面开拍核对.md)。近处爸爸哼儿歌，远处熟人催“老许，关了”。待确认唱法。QQ 消息不念，第二集不增加配音。
3. 下次排练先验证接听至截图的 109 秒，比较短通知与长通知缩小后能否辨别长度，再排右鞋两窗。用到时才补课堂、回单和双轨。

**原有桌面待办，按实际剧情需要再启动**

1. **补齐聊天附件的保存选择。** [公共附件逻辑](film/engine/studio/chat_files.js)遇同名文件会拒绝覆盖。下一步接入另存、保留两者和取消，验证取消后仍可接收、同名原件不变、删除后能从消息重新保存。复用系统文件选择器与冲突处理。
2. **扩展现有应用的文件验收。** 将已通过的 TXT 操作扩展至图片、音频和多选附件。覆盖 Win11 深浅色、XP、往返转发、移动后定位、查看器和播放器重开。继续使用通用拖放注册机制。
3. **再核对电源外观。** 启动、登录和关机仍为简化模拟，按对应系统和版本取得真实参考后再细化。长录压力测试与其他[录制工具](#恢复录制工具开发时)后置，Win7 不排期。

### 已完成的桌面能力

- 角色库已接入虚拟 QQ、微信、双向联系人与群聊。两人三机的私聊、群聊、隐藏与恢复、草稿隔离通过[角色关系验收](film/tools/cast_relations_check.py)。预设群保持只读。
- [账号换机](film/tools/cast_exchange.py)按应用交换两个已有账号，确认前预览，换回时保留新消息。回退记录按应用保留最近一次。已通过同角色换机与换回、Win11 与 XP 跨角色交换微信、附件重新保存和原文件定位、旧场景身份隔离，并检查了模拟写入失败和预览过期。详见[换机检查](film/tools/cast_exchange_check.py)。

- Win11 的任务栏、桌面、开始菜单、通知和脚本入口已接到同一个浏览器。旧脚本 `task.web` 兼容原生按钮 `task.browser`。
- 两端记事本支持虚拟盘 UTF-8 读写。旧存档保留原文件关联。图标溢出、批量冲突、撤销重做、键盘导航、分屏切窗和免打扰状态已验收。复测数据和脚本见[本轮结果](film/engine/DESKTOP_AUDIT.md#第一阶段复测)。
- [多鼠标](film/engine/DESKTOP.md#多鼠标控制)已从待办推进到可用。Ctrl+Alt+M 启用小键盘鼠标。脚本可任意增加编号，实测四只同时拖动、八只同时点击。可看[实测视频](film/out/studio/w11-20261222-002612-615383/take.mp4)或运行[四指针脚本](film/stories/studio/four-pointers.json)。操作轨按电脑保存多指针组，可从拖放中途恢复。单独接管副鼠标和实体 USB 多鼠标识别不在当前范围。
- 新增检查 `pointers`、`pointers_replay`、`window_input`、`desktop_settings`、`desktop_navigation`、`notepad_files`，另运行 `node film/engine/tests/pointers.mjs`。回归涵盖 Win11 深浅色、XP、双向远程、角色存档、原有拖放与接管编辑器。

## 本轮桌面验收

以下为 `54ef788` 基线记录。前述第一阶段复测优先于基线中的问题列表。

- 新增[双系统盘点脚本](film/tools/desktop_inventory.py)，在根目录运行 `python -X utf8 film/tools/desktop_inventory.py`。使用临时电脑和虚构文件，输出[诊断报告](film/out/studio/inventory-20261221-225212-590335/report.json)与截图。诊断独立于回归通过数，本次复现 XP 记事本快速关闭的延迟聚焦异常，详见[双系统实测](film/engine/DESKTOP_AUDIT.md#双系统实测)。
- 复跑 33 项 Python 和 78 项 Node 单测，全部通过。另有下表 24 个专项检查通过。查看器初次检查发现旧视频同名，已把[检查用视频](film/tools/viewers_check.py)放入每次独立的临时目录并复跑，实际核验新输出。
- 复查专项时，在仓库根目录运行 `python -X utf8 film/tools/名称_check.py`，用表内英文名替换「名称」。例外为角色管理，只运行 `python -X utf8 film/tools/cast_manager_check.py ui`。需要本地 Win11、XP 外壳和素材，影音检查还使用本地 FFmpeg。这一轮没有重跑接管专项或长录。

| 范围 | 已通过的专项 |
| --- | --- |
| 桌面、窗口和文件（8） | `desktop`、`desktop_icons`、`disk`、`explorer`、`interaction`、`window`、`notepad`、`apps` |
| 电脑、角色与会话（6） | `machine`、`roles`、`cast_manager ui`、`remote`、`cross`、`session` |
| 通用拖放、浏览器和查看器（3） | `drag`、`web`、`viewers` |
| 聊天和音频（7） | `wechat`、`qq`、`qq_group`、`qq_file`、`qq_restart`、`qq_ui`、`gpt_audio` |

## 已有的引擎功能

[角色管理器](film/角色管理器.cmd)已经接入同一角色的多台独立电脑、拍摄起点、进度、复位与分支，以及用户追加的[局部重录](film/engine/STUDIO_GUIDE.md#只重录有问题的几秒)。日常使用从这里进入。旧版[角色桌面](film/角色桌面.cmd)和[临时桌面](film/桌面引擎.cmd)保留。验收使用虚构角色和临时工作区，未写入原有角色目录。

- [角色页面](film/out/studio/manager-check/home.png)、[拍摄存档](film/out/studio/manager-check/timeline.png)、[局部重录页面](film/out/studio/manager-check/retake-demo.png)、[接管设置](film/out/studio/manager-check/retake-defaults.png)、[远程入点](film/out/studio/manager-check/retake-guest.png)均为实际界面截图。
- [控制器](film/tools/cast_manager.py)管理浏览器与本地素材，角色及电脑身份见 [studio_cast](film/tools/studio_cast.py)，拍摄副本见 [cast_library](film/tools/cast_library.py)。默认工作区在 `film/out/studio/manager/`。旧版角色存档只在首启时复制，副本禁写回布置。
- [操作轨](film/tools/studio_tape.py)和[虚拟输入](film/engine/studio/performance.js)记录虚拟场景、输入内容的变化、事件时刻与电脑编号。节奏控制不需要记录操作者用来打拍子的键名。[重录](film/tools/retake.py)按选区还原独立场景，[合片](film/tools/retake_video.py)按视频帧和音频采样数剪接。重录版本可继续接管，来源目录需保留。旧 MP4 没有操作轨时，需要用原剧本或起点重录一次。

此前[统一桌面引擎五批](计划与建议/引擎/ROADMAP.md)已完成联调。重点入口为[角色桌面与重拍](film/engine/STUDIO_GUIDE.md)、[三角色配置](film/stories/studio/cast-demo.json)、[两台 Win11 互发文件的实录](film/out/studio/studio-20261221-185312-980770/take.mp4)及[微信深色](film/out/studio/wechat-dark.png)和[浅色](film/out/studio/wechat-light.png)。[早期文件联动](film/out/studio/qq253/qq-to-gpt.mp4)、[语音播放](film/out/studio/qq253/voice.mp4)保留旧画面。架构背景见[选型报告](research/desktop-selection/README.md)。

- 远程目标按电脑 ID 选择。可加载多台同系统的电脑。Win11 互连、XP → Win11、Win11 → XP、切换目标撤销共享均有回归。同一角色的不同电脑独立保存壁纸、图标布局与隐藏项、主题、记事本尺寸、通知、应用状态和虚拟盘，重新排列加载顺序也不应串号。双击[角色桌面](film/角色桌面.cmd)或使用带 `--cast` 的预览，F8 存当前角色，F9 轮换。
- 只实现 Win11 与 XP。用户没有提供 Win7 的参考，不凭想象开发。未来如要重启，先核对实物参考或有许可的开源桌面及版本。
- 微信主聊天视图依据用户提供的 1233×972 深色截图 `codex-clipboard-173445c0-edf3-48ad-8b74-b1c56ddfa162.png`，按实际渲染核对了分栏、工具栏、会话、气泡和输入框。头像为合成素材，人物和消息为虚构。浅色为同布局配色适配，没有单独的浅色实物截图。通话等未提供流程的入口仅作提示，未接任何外部通信服务。

### 角色管理和接管验收

在[双角色原片](film/out/studio/studio-20261221-193811-333654/take.mp4)的 4.40–9.60 秒等长替换 130 帧。自动化测试接管鼠标，连续按 `a` 推进 23 步拼音和纠错，推迟回车后只发送 1 次。[新版本](film/out/studio/retake-20261221-201217-832497/take.mp4)保留运镜和接下来的拖放，742 帧、29.68 秒，音轨 29.67 秒，[核验](film/out/studio/retake-20261221-201217-832497/take.audit.json)无错误和复查项。[接缝和选词抽帧](film/out/studio/retake-20261221-201217-832497/check.png)已核对。选区外的两段音频与原片相关系数均超过 0.9999。另一份[同角色两台电脑](film/out/studio/studio-20261221-193723-531278/take.mp4)验证从已保存的场景开拍和中途还原远程草稿。

- [角色管理检查](film/tools/cast_manager_check.py)在隔离工作区新建、复制、编辑、布置和切换多机，复核进度、分支、复位备份、重开和原始文件字节。生成的 `film/out/studio/manager-check/synthetic-base.json` 可配合[接续剧本](film/stories/studio/cast-retake.json)使用。
- [接管检查](film/tools/retake_check.py)覆盖 F10 手录、选区、按住与连按、鼠标与点击分开、回车和自动发送、自由输入、保留原片、变长与等长、再次重录、倒计时、F7 取消和清理。[输入控件检查](film/tools/retake_editors_check.py)覆盖两套 QQ、GPT、记事本、微信搜索、文件重命名与切换电脑。

下列单测命令在仓库根目录运行。

```powershell
python -X utf8 -m unittest discover -s film/tools -p "test_*.py"
node film/engine/test.mjs
node film/engine/tests/qq-groups.mjs
node film/engine/tests/chat-channels.mjs
node film/engine/tests/network-queue.mjs
```

**已知边界**　尚未做长录压力测试。创建接管起点前应处理异常、关闭弹窗和文件选择器，等待远程共享传完或断开共享。关机、锁屏和聊天待传输可进入起点。不支持恢复的原生窗口仍可能导致录像只有 MP4。异步动画和播放进度可能与原片有差异。只替换选区，若剧情变化延续到后面，需扩大选区或另开拍摄分支。再次接管需要保留原片和中间版本的完整目录。

### 上一轮验收

[微信跨机演示](film/out/studio/studio-20261221-185312-980770/take.mp4)共 766 帧、30.64 秒，音轨 30.63 秒。[核验记录](film/out/studio/studio-20261221-185312-980770/take.audit.json)和[抽帧](film/out/studio/studio-20261221-185312-980770/check.png)均可在本机查看。控制台单测覆盖 55 项基础、7 项 QQ 群聊、5 项双通道与附件、11 项网络队列。26 个专项检查脚本均已通过，包含 [角色存储与账户名](film/tools/roles_check.py)、[远程](film/tools/remote_check.py)、[双向共享](film/tools/cross_check.py)、[微信](film/tools/wechat_check.py)、[会话存档](film/tools/session_check.py)等。右键菜单和通知显示时，远程画面会为它们留出区域，见[主机通知](film/out/studio/roles-notice.png)。[从发送完成后重拍的片段](film/out/studio/studio-20261221-185515-741958/take.mp4)为 14.92 秒，373 帧。另用独立测试恢复资源管理器和隐藏了桌面快捷方式的记事本，核对了前台窗口、文字和文件。录制产物和角色私有存档均不提交 Git。

## 系统拖放

引擎功能优先做成通用能力。新应用通过 [desktop.drag](film/engine/studio/drag.js) 分别注册拖出和接收，不添加来源到目标的专用通道。见[协议、目标名和脚本](film/engine/DESKTOP.md#系统拖放)。已接入桌面、资源管理器、两版 QQ、微信、GPT 和播放器。桌面和资源管理器之间同盘默认移动，跨盘默认复制。Ctrl 复制、Shift 移动只适用于可移动的来源。应用拖到目录会保留原件。QQ 和微信均需确认后才发送。旧 QQ → GPT 脚本仍可用。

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

- 旧双系统示例从 Win11 连接 XP。当前可从「远程桌面连接」标题栏按电脑编号选择目标，支持操作、重连、脚本转移文件与双时钟。见[远程验收](film/tools/remote_check.py)和[录制示例](film/stories/studio/studio-remote.json)。

- 双系统共用一个入口，F9 切换并保留现场，支持手动检查和脚本录制。鼠标使用校准曲线，无需用户录制轨迹。
- wmkit 已接入跨层排序与播放器测试窗。ZenFS 已接入 Studio，见[双系统磁盘检查](film/tools/disk_check.py)。两套资源管理器已共用 ZenFS 接口并按电脑隔离，APlayer 已接入两套皮肤，手动和自动录制均支持播放器、QQ 语音和 GPT 播放音轨，不采集宿主系统声音、麦克风或键鼠声。

窗口与资源管理器回归可复用[三窗检查](film/tools/window_check.py)、[资源管理器检查](film/tools/explorer_check.py)、[远程文件脚本](film/stories/studio/studio-explorer.json)和[双系统音乐录制测试](film/tools/music_check.py)。

## 恢复录制工具开发时

此项排在桌面系统、虚拟世界与应用之后，保留以下验收方法。

### 验证 5 分钟双角色录像能否稳定补拍

《陨星之茫》每集至少 5 分钟，目前已核对的双角色局部重录样片只有 29.68 秒。[入点还原](film/tools/retake.py)会回放入点前的操作，再次重录还可能回溯来源版本。要先测清中后段等待时间和还原偏差，再决定是否增加检查点。

1. **录一段有连续操作的原片。** 在隔离工作区以[双角色剧本](film/stories/studio/engine-reel.json)为基础，使用虚构角色和文件。两台 Win11 分用深色、浅色，从[可保存的稳定桌面](film/tools/studio_direction.py)开始，录满 5 分钟。让发消息、接收附件、远程回复和音频播放分布在前中后段，避免用长时间静止凑时长。
2. **在三处接管。** 分别在约 00:30、02:30、04:30 选取稳定画面，覆盖本机输入、远程草稿和文件操作。记录每次从点击「开始接管」到可操作的时间，扣除倒计时。核对当前电脑、远程目标、前台窗口、草稿、文件和通知。连续按 `a` 只推进剧本，推迟回车后只发送一次。
3. **检查版本和接缝。** 做一次等长、一次手动变长，再从新版本接管一次，分别检查插入段和接回的原片。另测 F7 取消。核对原片、既有版本、角色档案和拍摄起点的文件摘要，确认没有被改写。

| 验收项 | 通过条件及要留下的证据 |
| --- | --- |
| 画面与声音 | 以实录原片帧数为准。25 帧/秒下整 300 秒为 7,500 帧。等长版帧数不变，变长版帧数等于原片帧数减去选区帧数再加上插入帧数。逐个版本运行 `python -X utf8 film/tools/studio_verify.py "录像目录/take.mp4" --audio`，将路径替换为实际文件。保存 `take.audit.json`，要求无错误、音画时长差不超过 0.16 秒，逐项复核 `review` |
| 还原与连续性 | 对照原片和操作轨，保留三处入点与出点前后的抽帧和试听记录。核对消息与附件无重发、漏发或串号，接缝无意外跳画、黑帧或断音。故意改变剧情时单独标记，出点后仍应接回原片 |
| 可复现性 | 提交虚构剧本和检查脚本，记录机器环境、事件数、三处等待时间、版本关系及失败时间码。录像、操作轨和私有存档留在本机。若某项未通过，先保留最小复现，再修复并复测 |

若中后段等待时间随操作量明显增长，评估从最近的稳定检查点恢复，保留从起点回放的兼容路径。若主要问题是接缝跳变，优先在现有选区预览里对照出点两侧的画面，提示扩大选区或另开分支。两项都由实测结果决定。

## 恢复拍摄时

《报平安》仅有[第一集开头 90 秒试拍](样片/报平安/README.md)，v04 待修。引擎已支持远程 XP，旧试拍尚未按新流程重录。先看[连续性与制作约定](作品/陨星之茫/报平安/制作/连续性与制作约定.md)和[桌面录制修改方案](计划与建议/作品/陨星之茫/报平安/第01-03集_桌面录制修改方案.md)。试听 02（sid 28）仅供技术比较。旧“黄豆黄豆”留作日后怪谈候选，《报平安》停用。

1. 保留历史样片和旧测试基准。爸爸和“老许，关了”要能听出是两个人，广播用连续分轨跨过停唱点。先盲听再决定是否用“广播还在”，不能凭峰值断言剪辑。
2. 资源管理器拖入 GPT 已跑通。按[桌面录制修改方案](计划与建议/作品/陨星之茫/报平安/第01-03集_桌面录制修改方案.md)用真实封面验证妈妈文件夹与空白末曲同框，复核拖入后的构图。不要把试排里爸爸账号发文件当成剧情来历。

## DeepSeek 派工与接续

在用户已授权且预计能节省用量时，按[并行开发指南](film/engine/DEEPSEEK.md)使用隔离副本。本地桌面操作、计时、画面和声音复核由主工作区完成。若需要拆出专项测试，只提供必要接口和虚构数据，不发送私人录屏、操作轨、聊天内容、参考图或角色存档。

四项 DSH 工作已结束，退出码均为 0，无后台派工。仅传递必要的聊天模块或接口约定、虚构测试数据，没有提供微信参考图、真实聊天或个人素材。均用 DeepSeek Flash。局部重录涉及多处联调，由主工作区完成。

| 临时工作目录（位于系统 TEMP） | DeepSeek 产出 | 主工作区复核 |
| --- | --- | --- |
| `xgram-dsh-0eb625e297e94127a81c8fa209ad1e67` | 仅按指针接口和虚构坐标编写 [Node 专项测试](film/engine/tests/pointers.mjs) | 已审查差异并通过核心测试，双系统应用、手动控制、四指针回放与远程投影由主工作区验证 |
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
