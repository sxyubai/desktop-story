# Windows XP 桌面和 QQ 年代设置

## 直接对照两版

要和用户提供的参考图逐处核对，用浏览器打开 [QQ 2006 原图与实拍对照](../site/qq-preview/compare.html)。左边原图，右边引擎实拍。拖动白线、选择某个窗口或放大到两倍可核对像素。需要原件和实拍图都在本机，重跑本页下方的 `qq_era_check.py` 可更新实拍。

双击 [QQ年代对照.cmd](../QQ年代对照.cmd)，进入临时的 2006 年 XP 桌面。按 F9 切到 2008 年，再按一次返回。F11 全屏，F10 开始或停止录制。两个桌面都使用参考图样本的 39 位联系人，各自保留自己的草稿，关闭后不写入角色库。两台临时电脑的切换适合核对外观，拍同一个人跨年的连续对话请使用下面的工作台设置或切换演示。

**当前拍摄约定**　两版私聊统一收起 QQ 秀，消息区占满窗口。现阶段不提供开关。对照页左边的历史原图保留原貌。首次使用需准备本地素材、Edge、Playwright 和项目 Python 环境。

## 在工作台拍摄

1. 双击[星茫桌面引擎](../../星茫桌面引擎.exe)，进入一台 XP 电脑。在「角色与电脑」编辑电脑时可以选 QQ 界面和壁纸。
2. 展开「桌面控制」，点当前版本，例如「QQ 2006 · 自动」。选「按剧情年份切换」并输入剧情年份，点「应用」。年份写入这台虚拟电脑的时钟，保留当前月份和时分秒。也可固定为经典版或 QQ 2008。设置面板可直接[看图](../out/studio/workbench-check/xp-settings.png)。
3. 桌面双击 QQ 或点工作台的 QQ 打开独立好友主面板，双击联系人打开聊天。点聊天窗标题左边的图标可以再调出好友。两扇窗口可以各自移动、最小化和关闭。拍登录镜头可在版本设置里点「演示登录过程」，点账号栏旁的下拉按钮，点登录。只演示本机角色和圆点占位，不能输入真实密码。
4. 年份只影响客户端版本。即使旧角色曾设置显示 QQ 秀，重开也会收起。群聊仍显示公告和成员。《报平安》2008 年的 XP 按连续性约定固定为经典版。
5. 在「桌面控制 → XP 音效」分别调整系统事件和 QQ 提示、键盘和鼠标、电脑风扇。默认都为零。建议试拍分别用 44%、38%、20%。录制时按前台电脑混音，切走、关机时风扇会淡出。使用风扇素材的成片随附 `XP声音署名.txt`，发布时请保留对应署名。

自动挡的分界是这个项目的选版约定。未指定剧情年份或早于 2008 年选 QQ 2006，2008 年及以后选 QQ 2008。可在跨年时保留同一段对话和未发送草稿。早于 2006 年的故事仍套用经典版，暂未单独复原更早的客户端。

## 年代依据

| 参考 | 采用的细节 |
| --- | --- |
| [2003 年 QQ 实测](https://tech.sina.com.cn/s/n/2003-08-08/1444218783.shtml)、[2006 Beta1 教程](https://tech.sina.com.cn/s/2006-04-26/1602919167.shtml) | 2008 年以前就有 QQ 秀，私聊可以收起对方形象。 |
| [用户提供的 QQ2006 四窗原图](https://raw.githubusercontent.com/mengkunsoft/QQ2006/2dce4e47beb9b55494c492a6cf6e2c01eb77dbe3/preview.png)、[引擎四窗实测](../out/studio/xp-materials/qq/four-windows-2006.png) | 登录、正在登录、聊天和好友主面板独立。历史原图中的形象栏在试排时收起。 |
| [2008 Beta1 登录](https://tech.sina.com.cn/s/s/2008-04-10/09072129627.shtml)、[聊天图 11](https://tech.sina.com.cn/s/s/2008-04-10/09072129629.shtml)、[2008 正式版](https://tech.sina.com.cn/s/2008-07-08/0920723724.shtml) | 08 的状态菜单、搜索栏、列表、聊天页签、双人形象和快速换装图案。 |
| [历代 QQ 窗口对照，2008 年一节](https://www.woshipm.com/ucd/76894.html)、[同屏原图](https://image.woshipm.com/wp-files/2014/04/d9feace6b40129c8383babd8d6260cf42.jpg) | 历史截图有双人形象和中间图标条，当前试排只取窗口和工具栏样式。 |

06 以给定复刻图为准。08 结合 Beta1 和正式版的局部截图，正在登录的进度窗沿用 06 的结构。装扮、查杀、视频等图标没有接入线上服务。拍摄显示该电脑实际的联系人，验收样本不写入角色库。

## 剧本

可直接使用[切换演示](../stories/studio/studio-xp-qq-eras.json)。示例在一台临时 XP 电脑上只保留一列八个常用快捷方式，隐藏微信、Python REPL 等不适合镜头的图标。日常电脑布局不受影响。可复用剧本开头 `computers.xp` 下的 `hidden` 和 `icons`。在项目根目录运行以下命令录制，结果写入 `film/out/studio/xp-时间戳/`。

```powershell
python film/tools/studio.py xp --actions film/stories/studio/studio-xp-qq-eras.json --auto
```

用 `machine.clock` 指定日期和时间，或用 `role.configure` 只改年份。下面示例只切换版本。

```json
[
  {"app":"role","verb":"configure","data":{"qqVersion":"auto","storyYear":2006}},
  {"app":"qq","verb":"panel"},
  {"app":"machine","verb":"clock","data":{"time":"2008-07-18T20:37:00"}},
  {"app":"qq","verb":"version","expect":{"mode":"auto","actual":"2008","year":2008,"show":"none"}}
]
```

- `qqVersion` 可选 `auto`、`2006`、`2008`，旧存档的 `qqShow` 兼容读入，显示状态固定为 `none`。`xpSound` 的 `system`、`input`、`fan` 各取 0 到 1。
- `qq.panel`、`qq.login`、`qq.logging` 分别调出好友、登录和登录进度。进度可传毫秒数 `duration`。已有的 `qq.launch` 和 `qq.open` 仍能直接打开聊天。
- 角色头像、签名和分组可以用 `avatar`、`signature` 和 `friendGroup` 配置。`number` 是镜头中显示的 QQ 号码，内部收发仍按 `id` 路由。好友列表按实际在线状态统计。参考图样本单独在 `qq_era_check.py` 里维护。
- 08 演示登录可点状态菜单。脚本目标为 `qqLogin.status`，选项 `qqLogin.status.0` 到 `qqLogin.status.5` 依次对应在线、Q我吧、忙碌、离开、静音和隐身。登录完成更新显示，取消沿用先前状态。此菜单仅控制镜头中的状态文字和图标，虚拟网络的实际通断由电脑控制。

## 本地素材和重建

[素材索引](../../research/desktop-selection/XP素材链接.txt)保留最初的四个 GitHub 地址、声音出处、字体和年代查证链接。[输入清单](../../research/desktop-selection/xp-assets.json)固定本地素材原件的路径、地址和 SHA-256。引擎运行时只读本地文件。

- `references/xp-materials/` 存原件。只导入 QQ2006 的图像、样式、静态结构和消息声，不执行上游脚本。输出在 `film/site/assets/xp/local/` 和 `film/assets_audio_src/xp/local/`。这两处及原件均不纳入版本控制。
- [QQ2006](https://github.com/mengkunsoft/QQ2006)按作者说明限个人学习交流。Windows 素材的权利说明见 [windows-ui-assets](https://github.com/bartekl1/windows-ui-assets)。本地可用不代表可商用或再分发。音效出处和署名见[声音来源](../assets_audio_src/SOURCES.md)。B 站分享者尚未核实，当前使用有来源记录的键鼠样本。
- XP 壁纸从项目已有的 `references/clone/win32-run-clone/build/client/files/wallpapers/` 读取，除草地外按本机存在的文件列出 10 款预设。字体和许可在 `film/site/assets/xp/fonts/`。光标保留 CUR 热点和 ANI 帧时序，录制用的链接手形另作近似绘制。

已有原件先运行第一条，第二条从原件生成本机资源。仅当缺少原件时给第二条加 `--download`，下载后仍须通过清单校验。录制和声音转码使用项目的 FFmpeg。

```powershell
python film/tools/import_xp_pack.py --check
python film/tools/import_xp_pack.py
```

## 验收

在装有 Edge、Playwright 和项目 Python 依赖的 Windows 电脑上运行。结果位于 `film/out/studio/xp-materials/`。首次生成前，本页指向本机输出的链接可能还没有文件。

```powershell
python film/tools/qq_era_check.py
python film/tools/qq_era_preview.py --check
python film/tools/xp_materials_check.py
python film/tools/xp_sound_check.py
python film/tools/desktop_icons_check.py
python film/tools/qq_ui_check.py
```

- [06 好友](../out/studio/xp-materials/qq/panel-2006.png) · [06 私聊](../out/studio/xp-materials/qq/chat-2006.png) · [08 好友](../out/studio/xp-materials/qq/panel-2008.png) · [08 私聊](../out/studio/xp-materials/qq/chat-2008.png)
- [08 登录状态下拉](../out/studio/xp-materials/qq/login-status-2008.png)
- 四窗对比仅在验收机按参考坐标和壁纸裁切摆放四个可操作窗口。[差异记录](../out/studio/xp-materials/qq/reference-difference.json)逐窗统计 RGB 通道绝对差均值，量程 0 到 255。私聊收起右栏、字体、在线数和渲染环境会影响结果。日常桌面保持自己的壁纸、时钟、任务栏和快捷方式。
- 旧 `qq_preview.py` 生成的 08 私聊属于早期推测稿。当前引擎入口是 `film/site/qq-preview/xp.js` 和 `xp.css`，两版对照以 `qq_era_check.py` 为准。

### 2026 年 12 月 23 日群聊点阵字

用户所给原图位于 `%TEMP%/codex-clipboard-baeed647-1602-4684-b89e-a6c30b8956f9.png`。按蓝色群聊窗口、逐条时分秒、小字的阶梯边缘和昵称颜色核对。不能仅凭缩放过的截图认定原机所装的字体。

旧桌面已有本地点阵资源，但实际运行的 2006、2008 聊天窗口仍按 SimSun 回退，倍采时可能出现平滑轮廓。[字体样式](../site/assets/xp/desktop.css)改为两版聊天使用 12 像素的缝合像素字体，时分秒使用文泉驿字形。保留字号，按原来的 120 DPI 布局。群成员发言颜色按名单顺序固定。2006 好友面板另行固定分组标题的行高，避免换字后挤动整列头像。字体来源与许可随 [Fusion Pixel](../site/assets/xp/fonts/fusion-pixel/OFL.txt) 和[文泉驿](../site/assets/xp/fonts/wqy/COPYING)保存。

对照[旧渲染](../out/studio/xp-materials/qq/group-font-before.png)、[2008 原尺寸](../out/studio/xp-materials/qq/group-font-2008-1x.png)、[2008 两倍采集](../out/studio/xp-materials/qq/group-font-2008-2x.png)和[2006 两倍采集](../out/studio/xp-materials/qq/group-font-2006-2x.png)。[群聊测试](../tools/qq_xp_font_check.py)覆盖昵称、时间、正文、输入框、群成员与标题。[四窗测试](../tools/qq_era_check.py)沿用原图和原阈值。好友面板平均通道差由 19.29 降至 6.60。聊天窗保留关闭形象栏的约定，完整窗口的平均通道差为 25.61。

### 2026 年 12 月 22 日本机复核

- [收起 QQ 秀前的历史演示](../out/studio/xp-20261222-160834-109545/take.mp4)以 1280 × 720、25 帧每秒录制。共 969 帧，时长 38.76 秒，音轨长 38.74 秒。[音画核验记录](../out/studio/xp-20261222-160834-109545/take.audit.json)无报错或待复查项。另有[经典版画面](../out/studio/xp-20261222-160834-109545/经典版.png)和 [08 版画面](../out/studio/xp-20261222-160834-109545/08版.png)。
- 双窗口对照已检查 1024 × 576、1280 × 720 和 1920 × 1080。按 F9 往返后，两个桌面的草稿各自保留。打包版的 XP 专项检查覆盖设置、年份、好友面板、两版私聊收起、音效、录制和重开。
- 与原图逐窗比较，本次登录、登录中、聊天、好友的平均通道绝对差约为 5.56、3.11、22.52、5.50。聊天差值包含主动收起整列形象带来的布局变化。原图写着“家人(5/13)”，同时有六个彩色头像。样本按六位在线显示“家人(6/13)”，没有把计数写死。
- 在临时空目录按清单下载并验证 32 个输入，重建后 367 个界面及光标文件、22 个声音文件与本机一致。真实角色数据没有参与上述试拍。
