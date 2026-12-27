# 桌面故事 · 项目与文件归类指南
> **项目状态：已废弃（2026-12-27）**　停止剧情创作、拍摄、引擎开发和后续维护。现有文件、原始视频、参考片与历史记录仅作留档，不作为继续工作的入口。


[计划与建议总目录](计划与建议/README.md) · [新文件放哪里](#新文件放哪里) · [当前交接](HANDOVER.md)

> AI 接手本项目时，请优先阅读 [HANDOVER.md](HANDOVER.md)。当前进度、已知问题和下一步任务在该文件更新。

## 新增真实应用必须先找实物参考

所有新会话和协作代理都须遵守。引擎首次加入 KOOK 等真实应用时，先查找对应版本的网上素材，或直接向用户索取截图、录屏。已有用户提供的参考可直接使用。禁止凭印象设计界面、套用其他应用的布局或虚构操作入口。具体执行见 [应用开发规则](film/AGENTS.md)。

## 项目进度与下一步

项目用一个电脑桌面讲述短剧。剧情通过桌面操作、文件变化和屏幕文字呈现，必要的声音线索保留。

**《陨星之茫》篇幅约定**　每集成片至少 5 分钟，每部集数和总时长不限。先讲完整故事，再按剧情分集。现稿集号仅供定位，60 秒引擎样片另计。

**《两张》已停止。** 原试拍和专用资料已清理，不再作为当前制作主线。

**《陨星之茫》剧情入口**　先读[项目上下文清理记录](计划与建议/项目上下文清理记录_20261227.md)、[固定结构](作品/陨星之茫/系列设定/固定结构与已确认主线.md)和[XAST](作品/陨星之茫/系列设定/星茫时空公理.md)。[《谁按了那声铃》试写稿](作品/陨星之茫/报平安/剧本/报平安_谁按了那声铃_试写稿.md)、[三部连读本](作品/陨星之茫/报平安/剧本/陨星之茫_三部连读本.txt)、第二部和第三部试写稿都只是候选文本，不能直接当成已锁定剧本。各次因果推演和旧稿保留在[计划与建议](计划与建议/README.md)与历史稿中，需按上下文记录指定用途。

**《报平安》当前暂停拍摄。** 十三稿、十二稿、分镜、试音和第一轮粗剪都保留为历史资料。它们不构成当前拍摄指令。第一轮混剪已经作废，详见[第一轮实拍记录](作品/陨星之茫/报平安/实拍/第一部_第一轮实拍记录.md)。重新开拍前，必须先确定一份新锁定剧本和对应场景脚本。

**四部连起来看**　[《陨星之茫》四部剧情走向](作品/陨星之茫/系列设定/四部剧情走向.md) · [高清图](作品/陨星之茫/系列设定/四部剧情走向图.png) · [第一集两段试拍和同一次拖拽的 60、90、120 帧对照](样片/报平安/README.md) · [工作台选择帧率](film/engine/STUDIO_GUIDE.md#开拍前选帧率)。第三部的续段与第四部为讨论稿。

**第一阶段已打通的操作。** Win11 的 Edge 入口共用同一个窗口。Win11 和 XP 都能在记事本里读写虚拟 TXT，复制保留副本，撤销或重做文件操作，滚动访问排满的桌面，并在多个窗口间切换和分屏。支持[多鼠标同时操作](#多鼠标同时操作)，默认仍是单鼠标。

**角色管理器已支持虚拟 QQ 和微信账号。** 先保存并结束桌面，再选择角色和电脑，点击 QQ 或微信旁的「配置」或「管理」。可设置昵称、双向联系人和群成员。取消联系会隐藏原会话，恢复联系后可继续使用原记录。

两台电脑都配置好同一应用后，可点「换机」预览并交换账号。聊天、草稿和应用通知跟着账号移动，已下载的文件留在原电脑，附件可在新机另存。每个应用最近一次交换可以「换回」，期间的新消息会保留。已有拍摄副本保留原身份。

**工作台与拖放**　[星茫桌面引擎.exe](星茫桌面引擎.exe) 已整合工作台、角色与电脑、拍摄存档和导演台，统一使用选定的[星茫标志](film/engine/brand/星茫.svg)。[四鼠标实录](film/out/studio/w11-20261222-002612-615383/take.mp4)已验证同盘拖入文件夹会移动原件。跨盘默认复制，聊天附件拖入目录另存，拖入 GPT 加入草稿。

**本轮完成**　[待传输与文件传递](#待传输与文件传递)支持跨次启动补收 QQ、微信消息和附件。Win11、XP 可以[从关机黑屏开录](#拍摄开机和关机)，保留操作轨并局部重录。

**拍摄约定**　保持 QQ 等应用的原有字号。需要看清打字、选区或关键回复时，推近镜头并停稳，减少来回切换。可看[深色 QQ 群聊核对](film/engine/DESKTOP_AUDIT.md#深色-qqnt-群聊复测--2026-12-23)和[ChatGPT、Codex 外观](film/engine/GPT_VIEW.md)。

导演界面已支持拍摄存档、分支和局部重录，见[双角色样片](#联动演示)。先按短场排练，长录验收延后。Win7 未开发、暂不排期。

## 体验桌面引擎

**双击根目录的 [星茫桌面引擎.exe](星茫桌面引擎.exe)**，在左侧选电脑，点画面中央的「进入桌面」。左边切换电脑，中间直接操作，右边控制联网、主题、免打扰、小键盘鼠标、锁屏、远程桌面、录制和存档。下方可打开常用应用。点「放大画面」暂时收起两侧。

顶部「角色与电脑」「拍摄存档」「导演台」共用一个窗口。只有中间的虚拟桌面进入录像。进入「导演台」可查看录像、选区并接管重录。详见[操作说明](film/engine/STUDIO_GUIDE.md)和[工作台实测](film/out/studio/workbench-check/desktop.png)。

星茫正式标志沿用工作台左上角的四角星和双层桌面。[高清素材目录](film/engine/brand/)含 [SVG 矢量图](film/engine/brand/星茫.svg)、4096 × 4096 的[透明底 PNG](film/engine/brand/星茫-透明底-4096.png) 和[深色底 PNG](film/engine/brand/星茫-深色底-4096.png)，以及 [Windows 图标](film/engine/brand/星茫.ico)。

这是项目内的 Windows x64 程序，保留根目录、`film` 和 `references` 的相对位置。已构建的版本自带 Python 运行环境，宿主电脑需有 WebView2 运行时。与原角色管理器共用存档，避免同时打开它们编辑同一份数据。下面是原有入口。

| 双击入口 | 适合做什么 | 数据保存位置 |
| --- | --- | --- |
| [角色管理器](film/角色管理器.cmd) | 日常布置、拍摄和局部重录。初始有[三名角色、四台电脑](film/stories/studio/cast-studio.json)，许满的家用和工作电脑分别使用 Win11 深色、浅色 | `film/out/studio/manager/`，首次启动复制匹配的旧存档，之后独立保存 |
| [角色桌面](film/角色桌面.cmd) | 直接进入[旧版三角色示例](film/stories/studio/cast-demo.json)，两台 Win11 和一台 XP | `film/out/studio/roles/` |
| [桌面引擎](film/桌面引擎.cmd) | 临时试用 Win11 和 XP | 不保存角色档案 |

### 待传输与文件传递

1. 接收电脑断网、关机或未入场时，可以照常发送虚拟 QQ、微信私聊和群聊。点右侧[「本场待传输」](film/out/studio/workbench-check/transfers.png)查看应用、双方、消息摘要或文件大小、等待原因。群聊按未送达的成员分别计数。
2. 可返回等待，也可点「保存布置」「保存并结束」或正常关闭工作台。发出时已联网的消息，之后只让收件方入场联网也能补收。离线写下的消息还需要发送账号重新联网。程序关闭期间暂停计时，重开后继续。
3. 已送达的文件由接收方另行保存。浏览器下载项、已保存的聊天附件和 GPT 草稿附件共用[右键菜单](film/out/studio/file-flow/draft-menu.png)，可以打开、定位和复制文件。粘贴到聊天框仍须确认发送，粘贴到 GPT 先进入草稿。下载项跟随原件改名和移动。

拍摄副本内的待传输内容随拍摄进度保存，和日常布置分开。远程桌面的共享剪贴板与跨机拖放只在当前连接有效。[退出时](film/out/studio/workbench-check/transfers-exit.png)可等待传完，或断开共享并取消未完成的远程传输。强制结束程序可能丢失尚未保存的内容。

### 拍摄开机和关机

开机、登录、锁屏、重启和关机都属于剧情拍摄范围。Win11 和 XP 已各录四条样片，均为 1280 × 720、25 帧/秒，均生成了操作轨。见[双系统抽帧对照](film/out/studio/power-verified/review.png)和[电源阶段与帧数](film/out/studio/power-verified/events.json)。

| 系统 | 从黑屏开录 | 录到黑屏 | 关机再开机 | 锁屏、登录和重启 | 局部重录样片 |
| --- | --- | --- | --- | --- | --- |
| Win11 | [开机](film/out/studio/power-verified/win11-boot.mp4) | [关机](film/out/studio/power-verified/win11-shutdown.mp4) | [完整过程](film/out/studio/power-verified/win11-cycle.mp4) | [重启](film/out/studio/power-verified/win11-restart.mp4) | [从关机前](film/out/studio/power-verified/win11-full-retake.mp4) · [从黑屏](film/out/studio/power-verified/win11-cycle-retake.mp4) |
| XP | [开机](film/out/studio/power-verified/xp-boot.mp4) | [关机](film/out/studio/power-verified/xp-shutdown.mp4) | [完整过程](film/out/studio/power-verified/xp-cycle.mp4) | [重启](film/out/studio/power-verified/xp-restart.mp4) | [从启动中途接管](film/out/studio/power-verified/xp-boot-retake.mp4) |

在工作台点「开始录制」，右键虚拟桌面空白处选「关机」。黑屏后录制仍会继续。需要接着拍开机时，点右侧「开机」，等登录界面出现后点「登录」，最后点「停止录制」。

**需要从纯黑开场时**，先关闭虚拟电脑，等画面变黑再点「开始录制」。录制中黑屏隐藏开机按钮和光标。可用右侧「开机」或 Enter 启动，旧版预览也保留开机按钮。关机、启动中和锁屏都能保存拍摄起点。导演台可从黑屏或启动中途接管，另存新版本。开关机动画仍为简化模拟。

### 不录制，直接试用桌面

在工作台点「进入桌面」，或双击[桌面引擎](film/桌面引擎.cmd)。右键桌面空白处新建文本文档。双击文件，输入文字，按 Ctrl+S 保存，关闭再打开。旧角色若仍用只读预览，可在「打开方式」中勾选「始终使用」并选记事本。将文件拖入桌面上的文件夹，检查原位置已清空。打开文件夹，按住 Ctrl 把文件拖回桌面，删除桌面上的副本，再从回收站还原。切换左侧电脑或按 F9，检查各台电脑的文件彼此独立。

- 资源管理器支持方向键、Shift 连选、Ctrl+L 定位地址栏、Alt+↑ 返回上级，Ctrl+Z 撤销，Ctrl+Y 重做。桌面排满后滚轮可横向浏览，Home 和 End 可跳到首尾。
- Ctrl+F6 切换可见窗口，按住 Shift 反向切换。Ctrl+Alt+← 或 → 左右分屏，Ctrl+Alt+↓ 还原。固定布局的剧情窗口等比缩放。
- 右键桌面可打开通知中心、切换免打扰。系统设置由各台电脑独立保存。见[本轮复测](film/engine/DESKTOP_AUDIT.md#第一阶段复测)。

### 多鼠标同时操作

在临时桌面按 **Ctrl+Alt+M**，或右键桌面空白处选「小键盘鼠标」。保留原来的鼠标，用数字小键盘控制第二只光标。

| 操作 | 按键 |
| --- | --- |
| 移动 | 小键盘 1 至 9 中的八个方向键，Shift 加速，Ctrl 微调 |
| 单击或拖动 | 小键盘 5，按住再移动，松开即放下 |
| 双击 | 小键盘 + |
| 关闭第二只光标 | 再按 Ctrl+Alt+M |

**脚本支持多只鼠标。** 已实测四只同时拖放、八只同时点击。用不同的 `id` 区分指针，`at` 相同的动作在同一帧内按脚本顺序处理。每只指针的按下、释放、双击计时与拖动分别处理。窗口、选区和输入焦点仍由同一台虚拟电脑共享。多个实体 USB 鼠标的硬件识别不在当前范围内。

查看[四鼠标移动实录](film/out/studio/w11-20261222-002612-615383/take.mp4)，或在仓库根目录运行下面的命令，可看[四只光标](film/stories/studio/four-pointers.json)同时将四份文件拖到不同文件夹。也可以把文件名换成 [multi-pointer.json](film/stories/studio/multi-pointer.json) 试双鼠标。示例使用临时虚拟磁盘，无需角色档案。详见[动作格式与使用边界](film/engine/DESKTOP.md#多鼠标控制)。

```powershell
python -X utf8 film/tools/studio.py w11 --preview --actions film/stories/studio/four-pointers.json
```

### 拍摄和局部重录

1. 打开角色管理器，在「角色与电脑」选好本场电脑，进入桌面布置。关掉弹窗，等远程共享传完或断开共享，按 F7 返回，点「保存拍摄起点」进入独立副本。QQ 和微信待传输内容可一起保存。F8 在布置时仅保存当前电脑，在拍摄时保存本场所有电脑的进度。
2. 按 F10 开始录制，再按一次停止。按 F7 返回，打开[局部重录](film/out/studio/manager-check/retake-demo.png)，选中录像，拖动入点和出点，预览选区。
3. 在[接管设置](film/out/studio/manager-check/retake-defaults.png)分别选择鼠标移动、点击和滚轮、文字输入、回车发送。点「开始接管」后，默认连按或按住 `a` 按剧本推进拼音、纠错和选词，按回车才发送。也可沿用原片输入或自由打字。
4. 默认到出点停止。手动时长模式按 F10 结束，接管中按 F7 放弃。保存会生成新版本，可再次重录。出点后接回原片，若改动会影响后续台词、文件或窗口，请扩大选区或从拍摄存档另开分支。[完整操作指南](film/engine/STUDIO_GUIDE.md#只重录有问题的几秒)

**留档**　只供审片时复制 `take.mp4` 即可。要继续接管，请保留原片及历次重录的完整目录，包括 `replay.json`、`track.json` 和重录片段。只有旧 MP4 时，需要用原剧本或拍摄存档重新录一次。

### 切换桌面与主题

F9 轮换已加载的电脑，F11 全屏。右键桌面可换壁纸或切换 Win11 深浅色，微信跟随主题。远程桌面从标题栏按电脑编号选目标，支持 Win11 互连和 Win11 与 XP 双向连接。[脚本与录制说明](film/engine/DESKTOP.md)

在仓库根目录也可用下面的命令启动旧版三角色示例。

```powershell
python -X utf8 film/tools/studio.py --preview --cast film/stories/studio/cast-demo.json
```

[微信深色](film/out/studio/wechat-dark.png) · [微信浅色](film/out/studio/wechat-light.png) · [角色远程桌面](film/out/studio/roles-remote.png) · [两台 Win11 的文件收发演示](film/out/studio/studio-20261221-185312-980770/take.mp4)

```powershell
python -X utf8 film/tools/studio.py --preview --actions film/stories/studio/wechat-preview.json --w11-theme dark
python -X utf8 film/tools/studio.py --preview --actions film/stories/studio/wechat-preview.json --w11-theme light
```

**新增应用从桌面双击启动。** 应用打开后才显示任务栏按钮，最小化时保留，关闭后移除。系统图标和应用快捷方式共用[桌面注册表](film/engine/DESKTOP.md#桌面图标)，与桌面文件在同一网格中按屏幕高度自动换列。两套系统分别使用[透明底 QQ 图标](film/site/assets/logos/SOURCES.md)，普通拼音输入至少显示 5 个不同候选词，精确编排的 `compose` 按剧本展示。

| 系统 | 当前桌面 | 输入法预览 |
| --- | --- | --- |
| Win11 | [微信、QQ、ChatGPT、浏览器、查看器、音乐及远程桌面等](film/out/studio/icons/w11.png) | [QQNT](film/out/studio/icons/w11-ime.png) · [ChatGPT](film/out/studio/icons/gpt-ime.png) |
| XP | [经典 QQ、文件、音乐和远程桌面等](film/out/studio/icons/xp.png) | [经典 QQ 全拼](film/out/studio/icons/xp-ime.png) |

在仓库根目录运行 `python -X utf8 film/tools/desktop_icons_check.py` 可重新生成上表截图。早期的 44 秒联动和语音录像保留了当时的界面。

### 联动演示

| 想看什么 | 本机演示 | 复现入口 |
| --- | --- | --- |
| 接管 4.40–9.60 秒，按键控制输入节奏，推迟回车发送 | [原片](film/out/studio/studio-20261221-193811-333654/take.mp4) → [等长重录版，29.68 秒](film/out/studio/retake-20261221-201217-832497/take.mp4) | [选词和接缝抽帧](film/out/studio/retake-20261221-201217-832497/check.png) · [验收数据](film/out/studio/retake-20261221-201217-832497/take.audit.json) · [重录步骤](film/engine/STUDIO_GUIDE.md#只重录有问题的几秒) |
| 两个 Win11 角色通过微信传文件、远程接收、回复 | [操作演示，30.64 秒](film/out/studio/studio-20261221-185312-980770/take.mp4) | [脚本与重拍点](film/stories/studio/engine-reel.json) · [验收数据](film/out/studio/studio-20261221-185312-980770/take.audit.json) |
| 七秒录音完整播放、回听、峰值比较与未发送草稿 | [引擎回归，63.20 秒](film/out/studio/studio-20261221-183703-236502/take.mp4) | [操作脚本](film/stories/studio/studio-qq-seven.json) · [证据清单与重录命令](作品/陨星之茫/报平安/制作/第01集_七秒录音验收.md) |
| XP 用 QQ 发录音，Win11 点击下载，拖入 GPT，发送后播放并对比波形 | [联动短片，约 44 秒](film/out/studio/qq253/qq-to-gpt.mp4) | [操作脚本](film/stories/studio/studio-qq-file.json) · [录制命令](film/engine/DESKTOP.md#跨机录制) |
| QQNT 语音暂停、续播和切换 | [语音短片](film/out/studio/qq253/voice.mp4) | [语音录制测试](film/tools/qq_voice_check.py) |
| XP 经典 QQ 与深色 QQNT 互发消息 | [私聊脚本](film/stories/studio/studio-qq.json) | [群聊脚本](film/stories/studio/studio-qq-group.json) · [界面验收](film/tools/qq_ui_check.py) |

这些演示用于验证引擎。QQ 使用本地虚拟账号，GPT 的波形和峰值来自实际音频，对白由脚本提供。仅凭峰值变化无法判断录音是否剪过。录像和验收截图是本机输出，换电脑后可重新生成。默认录像目录为 `film/out/studio/`，手录、脚本录制和局部重录分别使用 `manual-*`、`studio-*`、`retake-*` 子目录。

### 跨窗口拖放

桌面、资源管理器、QQ 和微信的本机文件卡、GPT 草稿附件、播放器曲目共用一套拖放规则。桌面和资源管理器之间同盘拖动默认移动，跨盘默认复制。拖动时 Ctrl 强制复制，Shift 强制移动。已下载的 QQ 或微信附件拖到目录会另存一份，原文件保留。拖入 GPT 会加入草稿，拖入聊天输入区需要确认发送，拖到播放器会追加音频。按 Esc 取消。多选后可批量复制和粘贴。远程共享默认关闭，显式开启后才允许跨桌面拖放和共享虚拟剪贴板。详见[系统拖放和录制脚本](film/engine/DESKTOP.md#系统拖放)。

### 从 QQ 拖文件到 GPT

1. 打开 GPT，再把 QQ 窗口移到一侧，露出 GPT 对话区。点击[文件卡右侧的下载箭头](film/out/studio/qq253/pending.png)，等卡片显示[已下载](film/out/studio/qq253/file.png)。
2. 把文件卡拖到 GPT 对话区。看到蓝色高亮后松开，文件会出现在[输入框上方](film/out/studio/qq253/drop.png)。可以继续拖入其他文件，点 × 可单独移除。
3. 输入问题并发送。默认只显示附件。需要[可播放的波形](film/out/studio/qq253/gpt.png)时，在剧本中对标准 PCM WAV 显式调用 `inspectAudio`。[界面操作和限制](film/engine/GPT_VIEW.md)。

约 44 秒的短片演示单个 WAV。群聊和多附件另见[群聊文件卡](film/out/studio/qq253/nt-group-files.png)与[双附件草稿](film/out/studio/qq253/group-draft.png)。在仓库根目录运行以下命令可重新生成本节截图。

```powershell
python -X utf8 film/tools/qq_file_check.py
python -X utf8 film/tools/qq_ui_check.py
```

## 引擎与研究

| 我要做什么 | 从这里开始 |
| --- | --- |
| 核对桌面能力 | [功能盘点](film/engine/DESKTOP_AUDIT.md) · [双系统诊断](film/tools/desktop_inventory.py) · [下一步](HANDOVER.md#接下来做什么) |
| 与 DeepSeek 并行开发 | [DSH 派工、隔离与验收](film/engine/DEEPSEEK.md) |
| 查看架构 | [技术选型和实测](research/desktop-selection/README.md) |
| 修改导演界面和拍摄存档 | [角色管理器](film/tools/cast_manager.py) · [角色与电脑](film/tools/studio_cast.py) · [拍摄存档](film/tools/cast_library.py) |
| 排查接管与重录 | [操作轨](film/tools/studio_tape.py) · [入点还原与接管](film/tools/retake.py) · [合片](film/tools/retake_video.py) · [音画核验](film/tools/studio_verify.py) |
| 修改桌面 | [运行层](film/engine/studio/) · [启动及录制](film/tools/studio.py) · [剧情应用](film/site/ping/) |
| 编排操作 | [演示脚本目录](film/stories/studio/) · [双系统切换示例](film/stories/studio/studio-switch.json) |
| 研究参考片 | [研究索引](research/README.md) · [六系列拆解](research/剧集拆解/README.md) |

## 打开作品

《报平安》历史制作资料　[样片索引](样片/报平安/README.md) · [第一轮实拍记录](作品/陨星之茫/报平安/实拍/第一部_第一轮实拍记录.md) · [旧导演分镜](作品/陨星之茫/报平安/制作/第01集_导演分镜.md) · [旧审稿清单](计划与建议/作品/陨星之茫/报平安/第01-03集_审稿清单_20261220.md)。这些资料用于复查，不是当前拍摄入口。

[系列框架](计划与建议/作品/陨星之茫/第一部开拍前的系列框架.md) · [《报平安》连续性与制作约定](作品/陨星之茫/报平安/制作/连续性与制作约定.md)

前两部先看[六集审稿与试排](计划与建议/作品/陨星之茫/前两部六集审稿与试排.md)。第三部幕后推演见[沈维舟两次干预与画的来源](作品/陨星之茫/系列设定/沈维舟两次干预与画的来源.md)。三部联审再看[一张画与四秒钟](计划与建议/作品/陨星之茫/三部联审_一张画与四秒钟.md)。前两部旧稿对照见 [XAST 两部八集联审](计划与建议/作品/陨星之茫/XAST_两部八集联审.md)。旧稿见 [两部八集连续性总表](作品/陨星之茫/系列设定/两部八集连续性总表.md)。

系列选题与下一部见[系列方向与第三部周遥提案](计划与建议/作品/陨星之茫/系列方向与第三部周遥提案.md)。世界观接手先读 [星茫时空公理 · XAST](作品/陨星之茫/系列设定/星茫时空公理.md)。旧稿背景见 [时空规则与世界线收束讨论](作品/陨星之茫/系列设定/时空规则与世界线收束讨论.md)，再查 [陨星锚点与势力线](计划与建议/作品/陨星之茫/陨星锚点与势力线.md)。

创作复盘见 [《命运石之门》世界线争论 · 生鲜鱼白与 MABO](作品/陨星之茫/系列设定/命运石之门世界线争论_生鲜鱼白与MABO.md)。

| 作品 | 入口 |
| --- | --- |
| 陨星之茫 · 报平安 | [十三稿，暂停制作](作品/陨星之茫/报平安/剧本/陨星之茫_报平安_十三稿.md) · [十二稿](作品/陨星之茫/报平安/剧本/陨星之茫_报平安_十二稿.md) · [历史稿](作品/陨星之茫/报平安/剧本/历史稿/) · [制作资料](作品/陨星之茫/报平安/制作/) |

## 新文件放哪里

**所有独立的计划、建议、提案、修改方案、审稿意见和开发任务书统一放在 [计划与建议/](计划与建议/README.md)。** 按用途归类，Markdown、TXT、HTML 等格式执行同一规则。项目根目录只保留 README.md 和 HANDOVER.md 两份 Markdown。

- 引擎功能与路线图放在 `计划与建议/引擎/`，独立工具放在 `计划与建议/工具/`。系列提案放在 `计划与建议/作品/系列名/`，单部方案再下分作品名。独立作品直接用 `计划与建议/作品/作品名/`。
- 新文件用「主题_用途」命名，多轮评审可加日期或稿次。同一方案的配套阅读页跟正文放在一起。新增、迁移或变更状态时同步更新[总目录](计划与建议/README.md)，检查双向链接。原目录只放入口，避免多份正文。
- 按文件的主要用途判断。提出怎么改、下一步做什么的独立文档归入计划。已采用的内容写回对应剧本、设定或制作文件，原方案保留并注明采纳范围或替代版本。操作指南、素材清单、实测记录和正式成果按下表存放。

| 内容 | 位置与归类方法 |
| --- | --- |
| 世界观、跨集规则、剧情走向与连续性资料 | 作品/系列名/系列设定/。尚未确认的部分在正文标明，独立候选提案归入计划与建议 |
| 大纲、人物、分场、对白 | 作品/系列名/作品名/剧本/。独立作品可直接放在作品/作品名/。剧本目录保留当前稿，旧版本移入同目录的历史稿/，更新引用和上表入口 |
| 某部戏的分镜、素材清单、时间线核对、验收意见 | 作品/系列名/作品名/制作/，按集数命名。例为 作品/陨星之茫/报平安/制作/第01集_分镜.md |
| 引擎读取的演出时间轴、收藏夹配置 | [film/stories](film/stories/)，新文件名带作品和集数。现有 [60 秒场景](film/stories/ep01_first60.json) 是编译输入 |
| 双系统操作脚本、专项测试和联调录像 | 操作脚本放 film/stories/studio/，验收程序放 film/tools/，生成的录像、镜头表与测试截图放 film/out/studio/ |
| 公用程序与界面 | [film/engine](film/engine/README.md) 管编译、校验和测试，film/templates 放舞台模板，film/site 放界面代码和预览，film/tools 放渲染及检查工具 |
| 用于制作的图标、壁纸、头像和声音 | film/site/assets/ 放画面素材，film/assets_audio_src/ 放音频原件和切片。写明来源、授权及用途，参见 [音效记录](film/assets_audio_src/SOURCES.md) |
| 截图、编译结果、混音、渲染视频 | film/out/。调试截图放 shots/，界面预览按组件放到对应的预览目录。site/js/timeline.js 由引擎生成，修改时间轴请编辑场景 JSON |
| 供审片、比较或发布的版本 | 样片/作品名/，索引注明版本、用途和视频位置。需要长期保留的版本用「作品名_集数_版本_用途.mp4」另存，避免重渲覆盖 |
| 外部作品、界面截图、抽帧和参考工程 | references/，按来源分目录，附出处。写作技巧和技术调研按主题放 [research](research/README.md) |
| 退役工程和独立实验 | legacy/studio、legacy/prototypes、legacy/实验。归档前检查主线有无素材或脚本依赖，保留原说明和相对目录 |

## 制作与交接

从 [引擎说明和界面预览](film/README.md)、[场景编写指南](film/engine/STORY_GUIDE.md) 和 [开发计划](计划与建议/引擎/ROADMAP.md) 进入。以下命令在项目根目录运行。

~~~powershell
node film/engine/make.mjs --check
node film/engine/test.mjs
python -X utf8 -m unittest discover -s film/tools -p "test_*.py"
~~~

新增作品或确定新稿时，同步更新本页入口。根目录散落的检查图归入 film/out/shots/。旧文档中的 film/story/ 对应现在的作品目录，两个独立实验已移到 legacy/实验/。

Git 忽略 legacy/、references/、film/tools/bin/ 和部分临时输出。换电脑时另行交接本地归档、参考资料和渲染工具。旧版首页保存在 legacy/项目总览_20261217.md。

## 使用 DeepSeek 协作

本机在终端输入 `dsh` 会启动 Web 界面，适合手动对话和配置模型。要让 GPT 直接分派任务，可用 DSH 的 Headless 模式。当前 `dsh.bat` 固定启动 Web，不转发命令参数。完整命令见[并行开发指南](film/engine/DEEPSEEK.md)，接续任务见[交接中的派工流程](HANDOVER.md#deepseek-派工与接续)。

适合并行的任务包括独立界面、数据整理和专项测试。先约定接口、可改文件和验收样例，再由 DeepSeek 在副本中实现，GPT 同时处理不重叠的模块，最后回到主工程验证。涉及界面时还要检查实际操作和录制画面。

仅在用户授权的范围内、预计能节省用量时交给 DeepSeek。调用会产生用量，所选资料可能发送到外部模型。不要把密钥、私人录屏或无关项目文件混入任务。
