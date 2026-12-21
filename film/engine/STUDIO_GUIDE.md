# 角色桌面与重拍

## 从布置到开拍

双击[角色管理器](../角色管理器.cmd)打开导演界面。首次启动使用[三角色四台电脑](../stories/studio/cast-studio.json)。许满的家用电脑和工作电脑可以分别使用 Win11 深色和浅色。林遥有一台 Win11 笔记本，陈川有一台 XP。

1. 在「角色与电脑」新建或编辑角色，选择头像、添加电脑，设置系统、用户名、壁纸、免打扰和远程目标。新电脑可独立分配 QQ、微信编号。可以从本机选择 PNG、JPEG 或 WebP 壁纸。复制角色时沿用布局与内置外观，另建电脑和聊天身份，私人文件、历史会话和自选图片留在原处。
2. 用「本场电脑」选择需要同时运行的电脑。进入桌面后可以移动图标、开窗口、准备文件和草稿。F9 在入场电脑之间切换，F7 返回管理器。
3. 点「保存拍摄起点」。管理器把各台电脑的桌面、会话、文件、时钟、联网状态和窗口布局一起保存，自动进入独立拍摄副本。布置阶段的修改会保存到电脑档案，副本中的修改只进入拍摄存档。
4. 在桌面按 F10 开始录制，再按 F10 停止。F8 在布置时保存当前电脑，在拍摄时快速保存所有入场电脑的进度。F7 返回后可命名保存、另存分支、一键复位。切换或复位前会自动新增一份进度。
5. 「拍摄存档」可选任一起点或进度继续，也可以「由此新建分支」。旧存档保留拍摄时的角色资料，改名或变更在场电脑不会重写旧场景。要编辑角色库，先「保存并结束」当前桌面。

## 只重录有问题的几秒

1. F10 结束录制，F7 返回，打开「局部重录」。左侧列出有操作轨的录像。选原片或某次重录版本，拖动播放头，配合「上一帧」「下一帧」定位。
2. 拖动选区两端、直接输入秒数，或点「设为入点」「设为出点」。选出点时包含当前帧，右边的秒数为下一帧的起始时间。25 帧每秒，每帧 0.04 秒。点「预览选区」核对起止画面。绿色条是台词位置，右侧显示涉及的台词和电脑。
3. 进入「接管设置」按需开关，设置按工作区保存。点「开始接管」后，系统在独立副本还原入点的桌面。倒计时结束才开始录制。选中远程回复时，继续在原来的远程窗口里操作。
4. 默认接管鼠标移动、点击和滚轮。点击剧本里的输入框，连续按 a 或其他键，按一次推进一步。按住按键时，系统的按键重复也会推进。原来逐字输入的句子会逐字出现，拼音剧本按原来的拼写、纠错、选词、上屏步骤推进。超出台词长度的占位键不会写入。回车决定实际发送时机。
5. 默认到出点自动停止。接管中按 F7 放弃本次，按 F10 提前结束。保存后选中新版本，可直接播放、查看上一版或再次重录。展开「成片位置」可复制 MP4 路径。原片、角色档案和原有拍摄进度都保留。

| 接管设置 | 可选行为 |
| --- | --- |
| 鼠标移动 | 手动移动，或按原片轨迹移动 |
| 点击和滚轮 | 手动控制，或按原片的时刻在当前指针位置操作。移动与点击独立 |
| 文字输入 | 按键控制节奏、沿用原片输入、自由输入。节奏模式只使用选区内的文字变化，切在句中会保留此前草稿 |
| 回车决定发送 | 开启时由回车发送，原片的发送时刻和聊天发送按钮都不会触发。关闭时按原片时刻发送当前草稿。文件选择器的确认按鼠标设置处理 |
| 重录时长 | 等长模式按原选区帧数合成，提前结束会定格补齐。手动模式按 F10 结束，后续原片随实际时长移动 |
| 倒计时与镜头 | 可选立即、3 秒或 5 秒。默认导出时保留原片推拉和特写，可关掉改用全景 |

**重录范围**　编辑只替换所选区间的画面和声音。若这段改变了后续剧情，例如提前关闭窗口、修改文件或发送不同台词，出点处会接回原片，建议把受影响的后续也选入，或从拍摄存档另开分支。移动、点击和打字的自动模式依赖对应控件仍然可见。长时间的动画、在途传输、正在播放的音视频和任意程序内部状态无法保证逐帧还原，优先在稳定画面切入和切出。

**本机数据**　输入接管仅在当前虚拟桌面内生效，不安装系统键盘钩子。操作轨记录虚拟桌面起点、鼠标操作、脚本事件以及输入框显示的文字和时刻。占位键本身不写进台词。请按剧本素材管理录像目录，分享视频只需复制 `take.mp4`。旧 MP4 缺少起点和操作轨时，请用原剧本或已有拍摄存档重新录一次。录制开始时应在登录后的桌面，先关闭弹窗、等传输结束。遇到不支持的原生窗口仍可录制视频，无法创建接管起点。

## 工作区与脚本

- 默认管理器工作区为 `film/out/studio/manager/`，包括角色表、入场列表、接管设置、`desktops/` 和 `takes/`。首次启动复制匹配的旧角色存档，后续独立保存。角色名、电脑名和磁盘用户名可区分，电脑用稳定编号关联存档。
- 默认录像在 `film/out/studio/` 的 `manual-*`、`studio-*`、`retake-*` 等目录。新录像的 `replay.json` 保存操作和起点，`track.json` 是轻量索引。重录保留 `insert/` 片段和合并后的 `take.mp4`。若要再次编辑，请一同保留来源版本目录。
- 下方第一条命令使用独立工作区，录像只出现在该工作区的 `recordings/`。第二条从管理器指定的拍摄存档运行后续剧本，替换存档路径与剧本路径，确保剧本使用场景已有的电脑编号。也可用 `--preview --from-point` 打开副本手动录制。

```powershell
python -X utf8 film/tools/cast_manager.py --workspace film/out/studio/试拍
python -X utf8 film/tools/studio.py --auto --from-point film/out/studio/manager/takes/存档编号.json --actions 你的后续剧本.json
```

## 旧入口

双击[角色桌面](../角色桌面.cmd)，或在项目根目录运行第一条命令。默认的[桌面引擎](../桌面引擎.cmd)保留临时 Win11 和 XP，适合不留档的试验。

```powershell
python -X utf8 film/tools/studio.py --preview --cast film/stories/studio/cast-demo.json
python -X utf8 film/tools/studio.py --preview --actions film/stories/studio/wechat-preview.json --w11-theme dark
python -X utf8 film/tools/studio.py --preview --actions film/stories/studio/wechat-preview.json --w11-theme light
```

## 角色与文件

[三角色示例](../stories/studio/cast-demo.json)包含许满、林遥、陈川。F9 轮换桌面，F8 立即保存当前角色，F10 开始或停止录制，F11 全屏。桌面右键可切换角色、壁纸和 Win11 主题。右键快捷方式可隐藏，右键桌面可恢复隐藏项。

- 角色表的键是稳定编号，user 是用户名，os 取 w11 或 xp。每个编号独立保存虚拟盘、壁纸、布局、隐藏项、通知偏好、会话和相应应用设置。桌面变化约 450 毫秒后自动保存，立即退出前按 F8 等待保存提示。文件在 `film/out/studio/roles/`，按角色编号的摘要命名。不要把同一个编号改作另一个人或系统。
- theme 取 light 或 dark。wallpaper 可为 system、light、dark、bliss、十六进制色值或虚拟磁盘图片路径。hidden 使用 desktop.* 控件名。icons.positions 保存图标与坐标。已有存档优先于初始配置。用右键菜单选取虚拟盘图片后，改名或移到其他文件夹仍跟踪同一个文件。原图被删除或失去支持的扩展名时回到系统壁纸。
- 剧本也可用 computers 声明电脑，显式指定 role 才持久化。不要与 --cast 混用。普通 saveDisk 只保留磁盘，saveSession / loadSession 包括应用会话。未单配账号时使用角色名，QQ 与微信可各自指定联系人和聊天身份。微信跟随 Win11 主题，旧 QQ、GPT 保留各自外观。通话入口仅提示，浏览器使用配置的本地页面。

下面是一份可另存到本机的最小角色表。两个不同编号可以使用相同的系统。复制示例时换用自己的编号，就能保留原角色存档。

```json
{
  "east": {"user":"程东","os":"w11","theme":"dark","wallpaper":"system","remoteTarget":"west"},
  "west": {"user":"陈溪","os":"w11","theme":"light","wallpaper":"#264568",
           "hidden":["desktop.gpt"],"icons":{"positions":[["desktop.wechat",[184,96]]]},"quiet":true}
}
```

## 远程与拖放

双击远程桌面连接，在标题栏选另一台电脑。支持 Win11 互连以及与 XP 双向连接。引擎同时投影一个远端，关闭不注销。共享默认关闭，勾选共享后可双向拖放和复制粘贴，断开或更换目标会取消共享。只操作虚拟电脑和虚拟剪贴板。下面的动作可搭配三角色示例使用。

```json
[
  {"system":"man"},{"connect":"yao"},{"shareRemote":true},
  {"remote":"guest"},{"check":{"system":"w11"}},{"remote":"host"},
  {"app":"remote","verb":"disconnect"}
]
```

跨机拖放在 [dragFrom 和 dragTo](DESKTOP.md#系统拖放) 外加 toSystem 指定接收电脑。拖到应用的文件先落在目标盘 D:/远程接收。微信用 wechat.composer 接收并确认发送。network 可设置 online、latency 毫秒和 kbps，影响消息与共享传输。machine 提供 clock、lock、login、shutdown、boot、restart、fail、recover 等模拟动作。

## 录制与恢复

[双角色演示脚本](../stories/studio/engine-reel.json)展示 actor 输入节奏、schedule 并发消息、compose 纠错选词、拖放、远程接收、运镜与音效。脚本使用临时桌面，不改角色存档。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/engine-reel.json
```

输出目录包含 take.mp4、take.audit.json 和 checkpoints/sent.json。将下方路径换成实际输出目录。可给首次录制加 `--until sent`，只录到发送完成。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/engine-reel.json --resume-from film/out/studio/studio-20261221-185312-980770/checkpoints/sent.json
```

在电脑登录完成、对话框关闭、网络传输结束后保存检查点。原生窗口当前支持资源管理器和记事本。重拍从检查点后的动作开始，另存一段视频。建议选全景、无播放的稳定画面。核验报告检查帧数、时长和音轨，并标记需复看的长静止或黑屏片段。

[角色回归](../tools/roles_check.py) · [微信回归](../tools/wechat_check.py) · [跨机回归](../tools/cross_check.py) · [录制核验](../tools/studio_verify.py)
