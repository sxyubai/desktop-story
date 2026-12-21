# 角色桌面与重拍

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
