# 桌面故事 · 项目与文件归类指南

> AI 接手本项目时，请优先阅读 [HANDOVER.md](HANDOVER.md)。当前进度、已知问题和下一步任务在该文件更新。

## 新增真实应用必须先找实物参考

所有新会话和协作代理都须遵守。引擎首次加入 KOOK 等真实应用时，先查找对应版本的网上素材，或直接向用户索取截图、录屏。已有用户提供的参考可直接使用。禁止凭印象设计界面、套用其他应用的布局或虚构操作入口。具体执行见 [应用开发规则](film/AGENTS.md)。

双击 [桌面引擎](film/桌面引擎.cmd) 启动，F9 在 Win11 与 XP 之间切换，F10 开始或结束录制，F11 全屏。[脚本与录制说明](film/engine/DESKTOP.md)

项目用一个电脑桌面讲述短剧。剧情通过桌面操作、文件变化和屏幕文字呈现，必要的声音线索保留。

**《陨星之茫》篇幅约定**　每集成片至少 5 分钟，每部集数和总时长不限。先讲完整故事，再按剧情分集。现稿集号仅供定位，60 秒引擎样片另计。

## 体验桌面引擎

双击[角色管理器](film/角色管理器.cmd)打开导演界面。先在「角色与电脑」选好本场电脑并进入桌面，F7 返回管理器，保存拍摄起点。F10 开始或结束录制。需要补拍时打开「局部重录」，拖动入点和出点，在「接管设置」里选择鼠标、文字节奏和发送方式，再点「开始接管」。原片和拍摄起点会保留。[操作指南](film/engine/STUDIO_GUIDE.md)

默认打开 Win11 和 XP。双击「远程桌面连接」可从标题栏选另一台电脑，F9 在已加载的桌面之间轮换。引擎按电脑编号连接，支持两台 Win11 互连和 XP 连接 Win11。[角色桌面与重拍指南](film/engine/STUDIO_GUIDE.md)

双击[角色桌面](film/角色桌面.cmd)可体验三个独立桌面，也可在仓库根目录运行以下命令。示例包括两个 Win11 账号和一个 XP 账号。桌面空白处右键可换壁纸、切换角色或切换 Win11 深浅色。布局、快捷方式、设置和虚拟文件按角色保存，退出前按 F8 可立即保存。默认双击启动仍为临时桌面。

```powershell
python -X utf8 film/tools/studio.py --preview --cast film/stories/studio/cast-demo.json
```

[微信深色](film/out/studio/wechat-dark.png) · [微信浅色](film/out/studio/wechat-light.png) · [角色远程桌面](film/out/studio/roles-remote.png) · [两台 Win11 的文件收发演示](film/out/studio/studio-20261221-185312-980770/take.mp4)

```powershell
python -X utf8 film/tools/studio.py --preview --actions film/stories/studio/wechat-preview.json --w11-theme dark
python -X utf8 film/tools/studio.py --preview --actions film/stories/studio/wechat-preview.json --w11-theme light
```

**新增应用从桌面双击启动。** 应用打开后才显示任务栏按钮，最小化时保留，关闭后移除。系统图标和应用快捷方式共用[桌面注册表](film/engine/DESKTOP.md#桌面图标)，与桌面文件在同一网格中按屏幕高度自动换列。两套系统分别使用[透明底 QQ 图标](film/site/assets/logos/SOURCES.md)，脚本演示拼音输入时至少显示 5 个候选词。

| 系统 | 当前桌面 | 输入法预览 |
| --- | --- | --- |
| Win11 | [微信、QQ、ChatGPT、浏览器、查看器、音乐及远程桌面等](film/out/studio/icons/w11.png) | [QQNT](film/out/studio/icons/w11-ime.png) · [ChatGPT](film/out/studio/icons/gpt-ime.png) |
| XP | [经典 QQ、文件、音乐和远程桌面等](film/out/studio/icons/xp.png) | [经典 QQ 全拼](film/out/studio/icons/xp-ime.png) |

在仓库根目录运行 `python -X utf8 film/tools/desktop_icons_check.py` 可重新生成上表截图。早期的 44 秒联动和语音录像保留了当时的界面。

### 联动演示

| 想看什么 | 本机演示 | 复现入口 |
| --- | --- | --- |
| 两个 Win11 角色通过微信传文件、远程接收、回复 | [操作演示，30.64 秒](film/out/studio/studio-20261221-185312-980770/take.mp4) | [脚本与重拍点](film/stories/studio/engine-reel.json) · [验收数据](film/out/studio/studio-20261221-185312-980770/take.audit.json) |
| 七秒录音完整播放、回听、峰值比较与未发送草稿 | [引擎回归，63.20 秒](film/out/studio/studio-20261221-183703-236502/take.mp4) | [操作脚本](film/stories/studio/studio-qq-seven.json) · [证据清单与重录命令](作品/陨星之茫/报平安/制作/第01集_七秒录音验收.md) |
| XP 用 QQ 发录音，Win11 点击下载，拖入 GPT，发送后播放并对比波形 | [联动短片，约 44 秒](film/out/studio/qq253/qq-to-gpt.mp4) | [操作脚本](film/stories/studio/studio-qq-file.json) · [录制命令](film/engine/DESKTOP.md#跨机录制) |
| QQNT 语音暂停、续播和切换 | [语音短片](film/out/studio/qq253/voice.mp4) | [语音录制测试](film/tools/qq_voice_check.py) |
| XP 经典 QQ 与深色 QQNT 互发消息 | [私聊脚本](film/stories/studio/studio-qq.json) | [群聊脚本](film/stories/studio/studio-qq-group.json) · [界面验收](film/tools/qq_ui_check.py) |

这些演示用于验证引擎。QQ 使用本地虚拟账号，GPT 的波形和峰值来自实际音频，对白由脚本提供。仅凭峰值变化无法判断录音是否剪过。录像和验收截图是本机输出，换电脑后可重新生成。自动录制生成的成片在 `film/out/studio/studio-时间戳/take.mp4`。

### 跨窗口拖放

桌面、资源管理器、QQ 和微信的本机文件卡、GPT 草稿附件、播放器曲目共用一套拖放规则。拖到文件夹可复制，拖到聊天输入区先选中文件等待确认，拖到播放器可追加音频。按 Esc 取消。多选后可批量复制和粘贴。远程共享默认关闭，显式开启后才允许跨桌面拖放和共享虚拟剪贴板。详见[系统拖放和录制脚本](film/engine/DESKTOP.md#系统拖放)。

### 从 QQ 拖文件到 GPT

1. 打开 GPT，再把 QQ 窗口移到一侧，露出 GPT 对话区。点击[文件卡右侧的下载箭头](film/out/studio/qq253/pending.png)，等卡片显示[已下载](film/out/studio/qq253/file.png)。
2. 把文件卡拖到 GPT 对话区。看到蓝色高亮后松开，文件会出现在[输入框上方](film/out/studio/qq253/drop.png)。可以继续拖入其他文件，点 × 可单独移除。
3. 输入问题并发送。标准 PCM WAV 会生成[可播放的波形](film/out/studio/qq253/gpt.png)。其他格式目前只显示附件信息。

约 44 秒的短片演示单个 WAV。群聊和多附件另见[群聊文件卡](film/out/studio/qq253/nt-group-files.png)与[双附件草稿](film/out/studio/qq253/group-draft.png)。在仓库根目录运行以下命令可重新生成本节截图。

```powershell
python -X utf8 film/tools/qq_file_check.py
python -X utf8 film/tools/qq_ui_check.py
```

## 引擎与研究

| 我要做什么 | 从这里开始 |
| --- | --- |
| 与 DeepSeek 并行开发 | [DSH 派工、隔离与验收](film/engine/DEEPSEEK.md) |
| 查看架构 | [技术选型和实测](research/desktop-selection/README.md) |
| 修改桌面 | [运行层](film/engine/studio/) · [启动及录制](film/tools/studio.py) · [剧情应用](film/site/ping/) |
| 编排操作 | [演示脚本目录](film/stories/studio/) · [双系统切换示例](film/stories/studio/studio-switch.json) |
| 研究参考片 | [研究索引](research/README.md) · [六系列拆解](research/剧集拆解/README.md) |

## 打开作品

《报平安》第一集　[开头 90 秒试拍与复现说明](样片/报平安/README.md) · [导演分镜](作品/陨星之茫/报平安/制作/第01集_导演分镜.md) · [十一稿审稿清单](作品/陨星之茫/报平安/制作/第01-03集_审稿清单_20261220.md)

[系列框架](作品/陨星之茫/系列设定/第一部开拍前的系列框架.md) · [《报平安》连续性与制作约定](作品/陨星之茫/报平安/制作/连续性与制作约定.md)

前两部先看[六集审稿与试排](作品/陨星之茫/系列设定/前两部六集审稿与试排.md)。第三部幕后推演见[沈维舟两次干预与画的来源](作品/陨星之茫/系列设定/沈维舟两次干预与画的来源.md)。三部联审再看[一张画与四秒钟](作品/陨星之茫/系列设定/三部联审_一张画与四秒钟.md)。前两部旧稿对照见 [XAST 两部八集联审](作品/陨星之茫/系列设定/XAST_两部八集联审.md)。旧稿见 [两部八集连续性总表](作品/陨星之茫/系列设定/两部八集连续性总表.md)。

系列选题与下一部见[系列方向与第三部周遥提案](作品/陨星之茫/系列设定/系列方向与第三部周遥提案.md)。世界观接手先读 [星茫时空公理 · XAST](作品/陨星之茫/系列设定/星茫时空公理.md)。旧稿背景见 [时空规则与世界线收束讨论](作品/陨星之茫/系列设定/时空规则与世界线收束讨论.md)，再查 [陨星锚点与势力线](作品/陨星之茫/系列设定/陨星锚点与势力线.md)。

创作复盘见 [《命运石之门》世界线争论 · 生鲜鱼白与 MABO](作品/陨星之茫/系列设定/命运石之门世界线争论_生鲜鱼白与MABO.md)。

| 作品 | 入口 |
| --- | --- |
| 陨星之茫 · 报平安 | [十二稿全文](作品/陨星之茫/报平安/剧本/陨星之茫_报平安_十二稿.md) · [历史稿](作品/陨星之茫/报平安/剧本/历史稿/) · [制作资料](作品/陨星之茫/报平安/制作/) |
| 陨星之茫 · 给姐姐的 | [六稿全文](作品/陨星之茫/给姐姐的/剧本/给姐姐的_六稿.md) · [历史稿](作品/陨星之茫/给姐姐的/剧本/历史稿/) · [制作资料](作品/陨星之茫/给姐姐的/制作/) |
| 陨星之茫 · 明早我自己来 | [调查篇三稿（前五集）](作品/陨星之茫/明早我自己来/剧本/明早我自己来_调查篇_三稿.md) |
| 离线十年 | [全季大纲](作品/离线十年/离线十年_全季大纲.md) · [分场剧本](作品/离线十年/离线十年_分场剧本.md) · [四版样片](样片/离线十年/README.md) |
| 第一志愿 | [大纲](作品/第一志愿/剧情大纲_第一志愿_v2.md) · [完整版](作品/第一志愿/剧本_第一志愿_完整版.md) |
| 早期构思 | [旧设定](作品/早期构思/PLOT_BIBLE.md) · [讨论摘录](作品/早期构思/PLOT_RAW_MESSAGES.md)，按当时的创意背景阅读 |

## 新文件放哪里

| 内容 | 位置与归类方法 |
| --- | --- |
| 世界观、跨集规则、反派构思 | 作品/系列名/系列设定/。标明哪些已采用，哪些是候选想法 |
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

从 [引擎说明和界面预览](film/README.md)、[场景编写指南](film/engine/STORY_GUIDE.md) 和 [开发计划](film/ROADMAP.md) 进入。以下命令在项目根目录运行。

~~~powershell
node film/engine/make.mjs --check
node film/engine/test.mjs
~~~

新增作品或确定新稿时，同步更新本页入口。根目录散落的检查图归入 film/out/shots/。旧文档中的 film/story/ 对应现在的作品目录，两个独立实验已移到 legacy/实验/。

Git 忽略 legacy/、references/、film/tools/bin/ 和部分临时输出。换电脑时另行交接本地归档、参考资料和渲染工具。旧版首页保存在 legacy/项目总览_20261217.md。

## 使用 DeepSeek 协作

本机在终端输入 `dsh` 会启动 Web 界面，适合手动对话和配置模型。要让 GPT 直接分派任务，可用 DSH 的 Headless 模式。当前 `dsh.bat` 固定启动 Web，不转发命令参数。完整命令见[并行开发指南](film/engine/DEEPSEEK.md)，接续任务见[交接中的派工流程](HANDOVER.md#deepseek-派工与接续)。

适合并行的任务包括独立界面、数据整理和专项测试。先约定接口、可改文件和验收样例，再由 DeepSeek 在副本中实现，GPT 同时处理不重叠的模块，最后回到主工程验证。涉及界面时还要检查实际操作和录制画面。

仅在用户授权的范围内交给 DeepSeek。调用会产生用量，所选资料可能发送到外部模型。不要把密钥、私人录屏或无关项目文件混入任务。
