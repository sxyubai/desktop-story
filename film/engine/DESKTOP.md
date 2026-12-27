# 桌面操作引擎

[XP 素材与 QQ 年代设置](XP_MATERIALS.md)包含 QQ 2006 和 2008 的切换方式、私聊显示约定、状态菜单、壁纸、光标、音效、拍摄示例和参考原图。

[角色管理器与局部重录](STUDIO_GUIDE.md#只重录有问题的几秒) · [角色桌面、微信、跨机共享和检查点重拍](STUDIO_GUIDE.md) · [可运行的三角色配置](../stories/studio/cast-demo.json) · [自动拍摄脚本](../stories/studio/engine-reel.json)

## 同一引擎下的两个系统

双击 [桌面引擎](../桌面引擎.cmd) 默认预览 Win11，F9 原地切换 XP，再按切回。F11 全屏，关闭窗口退出。两套桌面保留各自的窗口和输入内容，默认退出后重置。使用 --cast 或显式存档可跨次恢复角色数据。切换只改变显示与焦点，后台时钟继续走，文件不互通。以下命令在仓库根目录运行，依赖 Edge、Python Playwright 和其 ffmpeg 组件。

```powershell
python film/tools/studio.py --record
python film/tools/studio.py --actions film/stories/studio/studio-switch.json --auto
python film/tools/studio.py xp --actions film/stories/studio/studio-shared.json --auto
python film/tools/studio.py w11 --actions film/stories/studio/studio-shared.json --auto
python film/tools/studio.py w11 --actions film/stories/studio/studio-gpt.json --auto
```

手动录制直接双击启动，按 F10 开始，再按 F10 保存。标题栏显示状态，保存后可以继续操作并分段录制。每段单独写入 `film/out/studio/manual-时间/take.mp4`，默认 60 fps，播放过音乐时附 AAC 音轨。按开始时的页面尺寸输出，录制中改变窗口大小会等比缩放并补边。建议先按 F11 全屏，再开始录制。--record 用于启动即录制。

自动录制用 --auto，在[同一份脚本](../stories/studio/studio-switch.json)里用 `{"system":"xp"}` 或 `{"system":"w11"}` 切换。输出到 film/out/studio/模式-时间/，标准 1280×720 桌面按双倍像素采集，生成 take.mp4（2560×1440，默认 60 fps）、capture.json（实际源帧与鼠标采样）和 take.json（动作与检查点）。加 `--fps 90` 或 `--fps 120` 可以提高成片帧率，工作台操作见[开拍前选帧率](STUDIO_GUIDE.md#开拍前选帧率)。旧命令显式指定 xp 或 w11 时仍默认录制，--preview 从预览开始，F10 可录制。旧版单独用 ping 配 studio-w11.json，xp-port 配 studio-xp.json。w11-cn 为 w11 的兼容别名。

### 拍摄布局

自动录制或带动作脚本启动时，Win11 优先使用普通窗口，保留桌面背景。记事本默认 491×320，资源管理器约占工作区宽度的 75%、高度的 80%，Edge 与设置约占 84% 和 88%。仅当镜头需要时使用最大化按钮。手动验收独立记住记事本关闭前的位置、尺寸和最大化状态，脚本不读写这份偏好。XP 沿用已有窗口尺寸。

### 引擎分工

- [XP 挂载](studio/xp.html) 直接加载 [win32.run](https://github.com/ducbao414/win32.run) 9ca31a7 的 Svelte 桌面、磁盘、应用和任务栏。保留 references/clone/win32-run-clone/build/client，模块指纹与这个构建绑定。jQuery 3.6.1、jQuery UI Dist 1.13.2 来自 npm 同版本包，已校验 SHA-512，MIT 声明在 vendor 各子目录。XP 部分中文化，外部插件未加载。
- [Win11 挂载](../tools/clone_preview.py) 使用 [Win11React_CN](https://github.com/inwinter04/win11React_CN) d82256e 的本地 references/clone/win11-clone-cn/build，保留中文深色与不透明开窗动效。两个上游仓库都需要保留，未修改其源文件。
- [系统控件映射](studio/desktop_bridge.js) 统一常用文件管理器和记事本目标。[剧情窗口层](studio/story_layer.js) 复用 film/site/桌面预览.html、原有状态机与输入控件。XP 可以按虚拟年份切换 QQ 2006 与 QQ 2008，输入法使用双框候选。Win11 用 QQNT、现代候选、GPT、扫描、清仓。原生窗口和剧情窗口按可见区域交叠。QQ、GPT 只在本地模拟。
- 编排示例见 [跨系统动作](../stories/studio/studio-shared.json)。target 使用控件名，double、right 控制双击、右键，dx/dy 与 duration 为拖动像素和秒数。wait 单位毫秒，at 表示相对此次脚本起点的最早执行秒数，text 直接输入，compose 从空草稿逐字显示脚本指定的拼音与候选、提交首选。check 等待真实页面状态满足条件，snapshot 保存检查点。
- 同一页面初始化一次 `studio = Studio(page, SYSTEMS)`，反复调用 `run_actions(page, actions, studio=studio)`，用 `studio.current().evaluate("desktop.snapshot()")` 读当前系统、可见目标、窗口矩形、记事本文字及剧情状态。完整系统走实时录制，尚不支持任意时刻精确倒放、系统音轨或不同应用完全共享文件系统。旧版剧情的帧定位接口见下文。

### 三窗交叠验收

进入任一系统，双击桌面 QQ 或音乐播放器。新增应用启动后才显示任务栏按钮，最小化保留，关闭即移除。播放器支持双击虚拟音频启动，拖标题栏移动，拖右下角调尺寸。点击露出的窗口或任务栏图标切换。Win11 的文件管理器初始可能占满工作区，完全遮住其他窗口时用任务栏切回。运行以下命令检查两个系统或生成无声演示。

```powershell
python film/tools/window_check.py
python film/tools/studio.py w11 --actions film/stories/studio/studio-windows.json --auto
python film/tools/studio.py xp --actions film/stories/studio/studio-windows.json --auto
```

[窗口适配](studio/windows.js) 采用 [wmkit](https://github.com/Surdeddd/wmkit) 0.15.0 的 createWindowManager。离线包 vendor/wmkit/core.js 由 esbuild 0.28.2 对只导出该函数的入口执行 --bundle --minify --global-name=wmkit 生成，MIT 许可随包保存。管理器负责跨层顺序和播放器几何，旧窗口仍由原应用处理移动与尺寸。按矩形裁切，不计算圆角、透明孔洞或独立系统菜单。snapshot 的 windows 从前到后排列，visibleArea 为估算可见平方像素。控件按中心点判断可见性。

同一脚本、同一系统内可用 `{"saveLayout":"A"}`、`{"restoreLayout":"A"}`。保存播放器窗口、剧情窗口的布局和原生窗口的内联尺寸位置。恢复前需保留同一批可见原生窗口和相对顺序，不跨进程、不恢复文件或输入内容。原生程序后续可能按自身状态重新布局。

### 开发顺序

1. 统一两端控件 ID、状态快照和可见目标查询，让 AI 能读状态、执行一步、检查结果。手动模式供检验。制作流程不要求观看、接管、录入或修正个人轨迹。
2. 普通移动自动套用样本校准的节奏。只在剧情需要时安排停顿、误点或折返。脚本支持逐步回放和指定时刻恢复，用前后跳转与顺播画面对照验收。
3. 复用 web-xp 的文件操作和窗口组件，打通文件夹、播放器与分析窗。XP 全拼，Win11 支持深浅色及原有输入法。新桌面系统先核对指定版本的参考和素材授权，现阶段仅支持 XP、Win11。

### 普通指向动作

数据来自 Findlater 与 Zhang（2020）[鼠标与触摸输入实验](https://github.com/leahkf/mouseandtouchinput/tree/376fbd0640d99f1ae89d6384a42d51966e4a04f5)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取 Git 树前 24 份桌面 Pointing 第二组文件，放入系统临时目录 xgram-motion，可运行 [calibrate.py](../../research/xp-port/calibrate.py) 复算。仅保留汇总，不采集用户日常鼠标。

排除误点、离群、过短、过长、绕行等样本后剩 673 次。按运动时长等分十段，取每段沿起终点方向的进度中位数，再平滑插值。运动时长中位数 587 ms，最后移动至按下中位数 61 ms。时长公式和轻弧线为近似，实验只覆盖 250/500 px 距离、32/64/96 px 宽度，其他尺寸为推算。目标尺寸取控件短边。Win11 固定时间轴优先保证点击时间，间隙不足时压缩移动。拖拽沿用原曲线以保持抓点同步。

### 本地中文试听

《报平安》按[七秒试音](../../作品/陨星之茫/报平安/制作/第01集_七秒试音.md)选角和混音。下方的 28 号是旧模型基准，不设为父亲声线。

使用 [sherpa-onnx 的 AISHELL-3 VITS](https://github.com/k2-fsa/sherpa/blob/master/docs/source/onnx/tts/pretrained_models/vits.rst)，CPU 三线程。模型和独立 Python 环境在 %LOCALAPPDATA%/Xgram/tts。迁移时将[模型压缩包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-icefall-zh-aishell3.tar.bz2)解到该目录，在其 env 虚拟环境安装 sherpa-onnx 2.0.4、numpy 2.5.5。

```powershell
& "$env:LOCALAPPDATA/Xgram/tts/env/Scripts/python.exe" film/tools/voice_test.py --sid 0 28 90 --text "我到家了。你呢？到了给我回个消息。"
```

同一编号的试听会覆盖 film/out/studio/voices 下的同名 WAV。先做占位和节奏测试，未经表演验收不增加配音量。波形、环境音和停顿承担证据时单独制作。

## Win11 原有预览

用 Edge 打开[桌面预览](../site/桌面预览.html)，默认可操作。独立预览用 F8 自动自检，Esc 返回。自检使用程序生成的动作，不读取或记录用户轨迹。QQ 与 GPT 仅在本页模拟。

## 代码入口

- [desktop.mjs](desktop.mjs) 从已有舞台模板、会话、图集和本地七秒录音生成同一个离线入口。文件变化后重新构建。旧的 index.html 仍供《离线十年》及组件回归使用。
- [open.js](../site/ping/open.js) 负责挂载 Win11 桌面、QQNT、GPT、浏览器、扫描、清仓与文件夹。QQ 消息由 [windows.js](../site/qq-preview/windows.js) 排版，GPT 直接使用 [win11.gpt.html](../templates/win11.gpt.html)。
- [runtime.js](../site/ping/runtime.js) 注册控件、接收浏览器输入、测量点击目标和绘制状态。[desktop.js](../site/ping/desktop.js) 的 dispatch 处理两种输入。窗口层级、最大化、任务栏、裁切框、草稿、消息、附件、扫描和播放位置在这里维护。
- [timeline.js](../site/ping/timeline.js) 将动作按时间顺序交给 dispatch，按当时的窗口位置查找可点击区域。目标被完全遮住、输入焦点错误和拖动区间重叠会报错。只在动作边界缓存状态，任意跳转时按目标时刻恢复并计算拖动进度。虚拟光标、相机和声音调度单独处理。
- [score.js](../site/ping/score.js) 保留开头的动作测试数据、拼音和镜头。自动输入和真实输入使用同一草稿与发送操作。手动输入用系统输入法，自动输入可按脚本显示搜狗候选。外部来信、GPT 回复、设备事件由剧情数据提供。
- [ping.py](../tools/ping.py) 的采帧入口已指向同一页面。输出目录为 film/out/ping/unified，保留原 v04。本轮仅测试交互和状态，没有重新拍片。

## 添加动作

为控件分配唯一目标名，在 dispatch 里写一次状态变化，在 paint 里显示。脚本按秒指定操作。下面的例子可在离线页面控制台运行，会重置到初始状态。

```js
desktop.load([
  {at: 1, target: 'qq.title', dx: -180, dy: 30, duration: 0.6},
  {at: 2, target: 'chat.yao'},
  {at: 3, target: 'qq.input'},
  {at: 4, target: 'qq.input', text: '本地测试'},
  {at: 5, target: 'qq.send', keyboard: true}
])
desktop.seek(1.3)
desktop.snapshot()
desktop.play()
```

用 desktop.stop() 停止播放，用 desktop.manual() 清空脚本并重新开始手动操作。独立预览的 F8 内置自检另行保存窗口位置和文字，返回时恢复。自动时钟可静默跳转，声音事件供后期混音。手动播放走本地 WAV。尚未统一 XP 远程桌面、旧片基准和未实现的菜单功能。

## 检查

```powershell
node film/engine/desktop.mjs
node film/engine/test.mjs
python film/tools/desktop_check.py
python film/tools/ping_check.py
```

desktop_check.py 用 Edge 在两个尺寸下比较原生输入和动作脚本的结果，检查恢复、遮挡与倒放。ping_check.py 检查开头的 2700 个时间点，已有对应输出时还会解码校验。检查命令不生成影片。

## 参考

- [daedalOS 的进程状态管理](https://github.com/DustinBrett/daedalOS/blob/main/contexts/process/functions.ts) 提供按应用标识管理窗口状态的参考。
- [rrweb 的回放时钟](https://github.com/rrweb-io/rrweb/blob/master/packages/rrweb/src/replay/timer.ts) 提供按时间排序和调度动作的参考。
- [Playwright 的可操作性检查](https://playwright.dev/docs/actionability) 说明点击前对可见性和遮挡的检查。这里用浏览器的命中测试验证目标，并用项目已有的 Playwright 做回归。

## 统一虚拟磁盘（2.1）

Studio 加载每个桌面时创建一台独立的内存电脑，默认 ID 为 xp 或 w11。可以通过 --xp-machine 小满 --w11-machine 许满 指定存档身份。ID 不改变界面用户名。每次启动默认初始化系统目录，脚本显式存取，避免拍摄被之前的预览污染。存档文件在 film/out/studio/disks/，按系统、电脑 ID 和槽名区分。同一槽再次保存会替换上次内容。

在 --actions 对应的 JSON 数组中使用以下动作。虚拟文件的变化会同步显示在桌面、资源管理器和回收站。

```json
[
  {"file":"mkdir","args":["D:/音乐"]},
  {"file":"mkdir","args":["D:/音乐/旧录音"]},
  {"file":"link","args":["D:/音乐/旧录音/爸爸.wav","dad2008",{"modified":"2008-10-23T20:17:00+08:00"}]},
  {"saveDisk":"开场"},
  {"file":"delete","args":["D:/音乐/旧录音"]},
  {"loadDisk":"开场"},
  {"file":"exists","args":["D:/音乐/旧录音/爸爸.wav"],"expect":true}
]
```

- 各系统内部通过 desktop.files 访问。drives、desktop、list(path)、stat(path)、read(path)、trash() 供界面查询。subscribe(fn) 接收成功变更通知，返回取消订阅函数。
- mkdir、write、link、properties、rename、move、duplicate、copy、cut、paste、delete、undelete、purge 共用同一实现。rename 第二个参数只传新名称，move 和 duplicate 传完整目标，paste 传目标目录。undelete 和 purge 使用 trash() 返回的 id。同名操作拒绝覆盖，write 允许明确改写文件。
- created、modified 接受 ISO 日期时间，size 是剧情展示字节数，actualSize 为真实长度。write 写入的内容保存在快照内。link 使用素材 ID，dad2008 指向 film/out/ping/爸爸唱歌_2008.wav，恢复依赖原素材仍在，缺失时拒绝载入。存档不包含窗口布局。
- 仓库根目录运行 python -X utf8 film/tools/disk_check.py，使用临时存档，在两个独立的 Edge 进程之间验证恢复及原音频字节一致性。
- 离线依赖详见 vendor/zenfs/THIRD_PARTY.txt。构建时在独立 npm 目录安装 @zenfs/core@3.0.0 及表中对应版本，入口为 `export {fs} from '@zenfs/core'`，用 esbuild 0.28.2 加 `--bundle --minify --global-name=StudioZenFS --outfile=core.js` 打包。运行时无需 npm。

## 按电脑连接远程桌面

运行 film/桌面引擎.cmd，默认可在 Win11 与 XP 之间远程操作。双击「远程桌面连接」，从标题栏选择当前加载的其他电脑。双击标题栏最大化，右下角拖动调整大小。F9 轮换显示桌面。关闭连接保留目标电脑当前状态。

用 [--cast](STUDIO_GUIDE.md) 可加载多台相同系统的电脑。连接按电脑编号路由，系统类型只决定其桌面实现。下方以兼容旧脚本的 Win11 → XP 为例。

在仓库根目录拍摄远程桌面示例，默认输出 2560×1440、60 fps。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-remote.json --xp-time 2008-10-23T20:17:00 --w11-time 2026-10-23T21:17:00
python -X utf8 film/tools/remote_check.py
```

- {"system":"w11"} 切到主机，再用 {"target":"desktop.remote","double":true} 双击桌面图标。{"remote":"xp"} 只切换后续操作目标，画面仍是 Win11。{"remote":"host"} 将目标切回 Win11。输入文字前先点击具体控件。拖动距离使用成片像素。
- {"linkUp":false} 模拟断开，{"linkUp":true} 恢复，两者均要求远程窗口显示，随后操作目标回到主机。连接中断不会重置目标电脑，会取消共享。
- {"transfer":{"source":"xp","path":"D:/test.txt","destination":"D:/收到.txt"}} 复制一个文件到另一台虚拟电脑。源可为当前连接的任一端，目标为另一端。目标目录须存在，禁止覆盖。两端默认使用独立的虚拟剪贴板。点击标题栏「共享」或使用 `{"shareRemote":true}` 后可跨机复制粘贴与拖放。
- 两个时间参数可以省略，默认跟随当前日期。模拟的是各页面的 JS Date，播放与鼠标动画继续按真实经过的时长运行。静态写死的剧情时间不随之变动。
- 远程画面由舞台投影目标电脑当前帧并裁剪遮挡区域。仅连接本地虚拟电脑。同一时刻显示一个远程窗口，不递归投影。网络设置可影响消息、文件共享及掉线状态，画面本身不做视频流延迟模拟。


## 窗口与键盘

[窗口输入](studio/window_input.js)为外壳原生窗口、托管面板和剧情窗口提供 Ctrl+F6 正向切换与 Ctrl+Shift+F6 反向切换。只轮换可见窗口。模态框、截图、菜单和输入法组合期间保留原控件。Ctrl+Alt+←、Ctrl+Alt+→ 左右分屏，Ctrl+Alt+↓ 还原。剧情窗口保持原始宽高比，可能不会填满整个半屏。

打开 [窗口专项](../tools/window_input_check.py)可复查资源管理器、记事本、微信与 QQ 轮换。文件窗口记住选项，编辑器恢复至各自输入区。Win11 浅色、深色与 XP 的通知和免打扰在[设置专项](../tools/desktop_settings_check.py)检查。

## 多鼠标控制

[四指针示例](../stories/studio/four-pointers.json)创建虚构文件，在资源管理器中同时移入四个文件夹，逐个核对原路径消失、目标路径存在。另有[双指针示例](../stories/studio/multi-pointer.json)。均可以从空白 Win11 或 XP 桌面开始，不需要旧存档。

```powershell
python -X utf8 film/tools/studio.py w11 --preview --actions film/stories/studio/four-pointers.json
```

[脚本执行器](../tools/studio.py)在当前电脑执行 `pointers` 数组。下例在同一时刻点击两个桌面图标，稍后关闭虚拟指针。`system` 选择电脑，`remote` 切换在远端执行时也使用远端自身的桌面坐标。无需换算远程窗口的投影比例。

```json
[
  {"pointers":[
    {"id":"ghost","at":0,"type":"move","x":400,"y":180,"color":"#41D7AA"},
    {"id":"agent","at":0,"type":"move","x":680,"y":420,"color":"#FFB32F"},
    {"id":"ghost","at":700,"type":"move","target":"desktop.files","smooth":true},
    {"id":"agent","at":700,"type":"move","target":"desktop.note","smooth":true},
    {"id":"ghost","at":800,"type":"click","target":"desktop.files"},
    {"id":"agent","at":800,"type":"click","target":"desktop.note"}
  ],"keep":true},
  {"wait":600},
  {"pointers":[]}
]
```

- `id` 为本机非空字符串。增加编号即可增加指针，代码没有两只的固定上限。性能取决于窗口、轨迹密度和电脑配置。每台电脑单独维护按下、捕获、双击与拖放。默认只显示原鼠标。
- 组内 `at` 为相对本组起点的毫秒数。外层动作的 `at` 仍以秒计。相同时间先命中目标，再按数组顺序处理，窗口、选区、模态框和文件系统共享。两只指针各点一次不会构成双击，同一个文件不能被并行覆盖。
- `type` 支持 `move`、`down`、`up`、`click`、`dblclick` 和 `cancel`。可用 `target` 指定可见控件，或用 `x`、`y` 指定本机 CSS 像素。`color` 是可选的六位十六进制色值。按住后应在同一组释放或取消。Ctrl、Shift 修饰键分别为 `ctrlKey` 和 `shiftKey`。
- 在结束位置的 `move` 上写 `smooth:true`，引擎将从同编号指针的上一个时刻平滑移动过来。平滑段两端的目标需要在本组开始时可见。需要先启动应用才能定位时，把后半段放到下一组。
- 默认动作组结束时移除光标。`keep:true` 保留显示，`{"pointers":[]}` 清除本机所有虚拟指针。控制程序还可直接调用 `desktop.pointers.input({id,type,x,y})`、`desktop.pointers.state()` 与异步 `desktop.pointers.play(actions)`。
- 真人可在[桌面右键菜单](../../README.md#多鼠标同时操作)启用一只小键盘鼠标，实体鼠标仍能独立操作。当前支持虚拟指针左键，未接入多个实体 USB 鼠标，不控制宿主机。辅助光标不会创建多份键盘输入焦点。
- [操作轨](studio/pointers.js)保存分组、电脑、指针编号和本机坐标。[回放](../tools/retake.py)在拖动中途可以恢复多只指针。局部重录时已有虚拟轨迹随场景继续，人工接管仍控制原主鼠标。

验收见[时序测试](tests/pointers.mjs)、[并行拖放与远程映射](../tools/pointers_check.py)和[四只中途恢复与八只点击](../tools/pointers_replay_check.py)。

## 统一资源管理器（2.2）

直接启动 film/桌面引擎.cmd，在“此电脑”或“我的电脑”进入 D 盘 → 家庭档案 → 旧录音。右击爸爸唱歌.wav 查看属性。示范路径和日期为界面测试数据。仅无动作脚本的手动模式且本机有 dad2008 素材时预置这份录音。两台电脑各有独立副本，脚本拍摄需显式放置素材。

- 磁盘及文件操作由 core/filesystem.js 提供，studio/explorer.js、explorer.css 使用两套外壳已有的窗口、图标和各自的样式。新文件和文件夹可从目录空白处右击创建。支持 Ctrl+C/X/V、F2、Delete，回收站可还原或永久删除。搜索只过滤当前目录。
- 应用启动图标仍归各外壳管理，不进虚拟磁盘。TXT 默认交给记事本，也可用只读预览，音乐文件双击播放、右击查看属性。脚本动作 files.item.文件名 选择目录内容，desktop.item.文件名 选择桌面文件，files.side.桌面 打开桌面目录。文件名含扩展名。新建或改名后用 Enter 提交。
- 双系统界面检查运行 python -X utf8 film/tools/explorer_check.py。桌面与回收站截图位于 film/out/studio/explorer/。录制远程操作运行下列命令。仅拍 Win11 时保留第一条 system，去掉打开远程连接、等待和 remote 三条，后续操作相同。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-explorer.json --xp-time 2008-10-23T20:20:00 --w11-time 2026-10-23T21:17:00
```


### 文本读写与文件操作

[记事本](studio/notepad.js)复用 Win11 文本区和 XP 编辑器。新桌面双击 TXT 默认编辑。旧桌面保留原文件关联，可在「打开方式」中勾选「始终使用」再选记事本。旧脚本仍能显式调用 `text.open`。支持 TXT、LOG、MD、CSV、SRT、JSON。可读写 UTF-8、带 BOM 的 UTF-8 和带 BOM 的 UTF-16 LE/BE，默认沿用原编码与首个换行符。外部改名按文件编号跟随，源文件被替换、删除或另行修改时请求另存或确认。Ctrl+O 打开，Ctrl+N 新建，Ctrl+S 保存，Ctrl+Shift+S 另存为。

Win11 的[状态栏复测](../tools/notepad_ui_check.py)覆盖以下动作。窗口变窄会收起部分格式按钮，并缩写换行方式。编辑器默认 100%，录制时保持本机字体和字号，读字用镜头靠近。

「查看」里的「缩放」可展开二级菜单，同处可以开关状态栏和自动换行。H1 菜单包含六级标题和正文，列表菜单可以切换编号、项目符号和缩进。窄窗的「…」收纳其余格式按钮。底栏给拍摄增加了直接操作入口，实机差异与画面见[记事本复测](DESKTOP_AUDIT.md#win11-记事本复测--2026-12-23)。

点标签旁的「＋」新建独立草稿。宽窗点标签名切换，窄窗用左右箭头。点击当前标签的关闭键只关闭这份文档，关闭整个窗口会依次询问尚未保存的稿件。拍摄接管保留各标签的文本、文件编号、行列、选区、编码、换行和缩放。切换后各标签不保留独立撤销栈。

| 状态栏 | 演员操作 |
| --- | --- |
| 行、列 | 显示选区活动端。单击或 Ctrl+G 转到指定行。 |
| 字符 | 选区字符数 / 全文字符数。单击查看行数或全选。换行按一个字符计。 |
| 纯文本或 Markdown | 单击在源文本和排版预览间切换。工具栏在源文本内插入常用标记。预览不加载图片、不执行网页代码，编辑回到源文本。 |
| 缩放 | 单击菜单、查看菜单、Ctrl 配合滚轮或加减键，Ctrl+0 还原。只影响编辑区。 |
| 换行 | 选择 Windows (CRLF)、Unix (LF) 或 Mac (CR)。窄窗悬停可见全称。 |
| 编码 | 选择后按 Ctrl+S 写入虚拟文件，重开按实际字节识别。仅改换行或编码也会标明尚未保存。 |

Ctrl+L 选中地址栏，Alt+↑ 返回父目录，Alt+← 和 Alt+→ 前后导航。方向键移动选区，Shift 扩选，Home、End 到首尾，Ctrl+Shift+N 新建文件夹。排满桌面后可用滚轮横向浏览。

同目录复制自动命名为「副本」。跨目录粘贴遇到重名，可整批取消或保留两者。Ctrl+Z、Ctrl+Y 撤销或重做改名、复制、移动、删除和还原。每台电脑最多保留 50 次操作，读档或永久删除后清空。撤销复制会把副本移入回收站，重做时还原原文件编号。副本后来有写入时，清除可能移走新内容的历史。文本编辑器拥有自己的撤销。

## 双皮肤音乐播放器（2.3）

无动作脚本启动时，在 D 盘 → 家庭档案 → 旧录音，双击爸爸唱歌.wav。XP 为千千静听风格，Win11 为深色媒体播放器。自动收集所在目录的 WAV、MP3、OGG、FLAC，实际格式支持取决于 Edge 和 FFmpeg。已验证 WAV。双击列表行切歌，最小化继续播放，关闭停止。

- 使用 npm aplayer 1.10.1 的 dist/APlayer.min.js 和 LICENSE，离线放在 vendor/aplayer（MIT）。studio/music.js 提供共用控制逻辑，studio/music.css 定义两套外观。
- 控件名为 music.play、music.stop、music.prev、music.next、music.seek、music.volume、music.mute、music.track.0 等。desktop.music.state() 查询当前曲目和位置。
- F10 与自动录制均通过 tools/music_track.py 按播放事件和原音频混音。music.json 记录有效片段，时间按浏览器单调时钟计算，独立于剧情日期。所有仍在播放的电脑都参与混音，切系统不会自动静音。QQ 语音与 GPT 波形播放器共用独立于音乐的片段通道。不会录制麦克风、宿主系统声音或键鼠声。无播放片段时保持无声。
- 以下命令分别验证手动录制链路，以及从 Win11 远程操作 XP 播放、暂停和续播。

```powershell
python -X utf8 film/tools/music_check.py
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-music.json --xp-time 2008-10-23T20:20:00 --w11-time 2026-10-23T21:17:00
```


## 摄影机与跳切（2.4）

统一桌面以全景操作，鼠标照常点击真实控件。录制结束后才按镜头表合成成片，预览窗口不会跟着缩放。没有 camera 动作时保持原有全景。示例见 [studio-camera.json](../stories/studio/studio-camera.json)。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-camera.json --xp-time 2008-10-23T20:20:00 --w11-time 2026-10-23T21:17:00
```

| 动作 | 作用 |
|---|---|
| `{"camera":"cut","target":"files.item.D","zoom":1.7}` | 直接切换，之后保持固定 |
| `{"camera":"cut","label":"旧录音","zoom":2,"offset":[100,40]}` | 按可见文字精确定位，中心向右下偏移，单位为全景 CSS 像素 |
| `{"camera":"move","point":[640,360],"zoom":2,"duration":1.4}` | 平滑推近，秒为单位。默认等镜头停稳再执行动作，waitForMove 为 false 时允许操作同时发生 |
| `{"camera":"hold"}` | 在当前构图停住尚未结束的移动 |
| `{"camera":"wide"}` 或 `{"camera":"move","zoom":1,"duration":1.6}` | 直接回全景或平滑拉远 |
| `{"camera":"skip"}` 到 `{"camera":"resume"}` | 其间操作实际执行，成片同步剪去画面和声音。不可嵌套 |

target 和 label 均以当前操作电脑为准，远程目标自动映射到主机上的显示区域。匹配多处可指定从 0 开始的 index，剧情层文字加 story 为 true。point 始终是全景坐标。目标只取一次位置，移动倍率 1 到 6，靠近边界会自动限制取景范围。高倍率会损失文字锐度。

使用 --auto 或 --record 配合动作脚本。带镜头的录制目录保留 wide.mp4（带原音轨）、camera.json（源帧号及本条素材的 fps）和 take.mp4。离线调整时直接改 keys 的 frame、frames、from、to 或 omit，不必重新操作桌面。from 和 to 依次是归一化的左、上、裁切比例，cue 只记录原动作。omit 使用左闭右开帧区间。以下命令重剪并检查带音乐的样片。

```powershell
python -X utf8 film/tools/studio_camera.py <录制目录>
python -X utf8 film/tools/camera_check.py <录制目录>
```

## 2.5.1 应用与文件关联

每台虚拟电脑都有自己的 `desktop.apps`。手动双击文件与脚本的 `system.open` 共用文件关联。文件夹交给资源管理器，WAV、MP3、FLAC、OGG 交给播放器，TXT 在新桌面默认打开记事本，其余类型按注册表分派。没有候选应用的文件显示属性。音频解码取决于浏览器。双击播放器里正在播放的曲名，可以返回目录并选中文件。

```json
[
  {"app":"system","verb":"list"},
  {"app":"system","verb":"open","data":{"path":"D:/晚安.wav"},"expect":"music"},
  {"app":"music","verb":"state"},
  {"app":"music","verb":"reveal"}
]
```

示例假定文件已存在。完整的自动拍摄示例会自行载入项目音频。在仓库根目录运行以下命令。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-apps.json
python -X utf8 film/tools/apps_check.py
```

- `app` 省略 verb 时调用 launch。重复启动播放器或远程桌面会置前，任务栏按钮仍可切换最小化。应用指令直接调度，不产生鼠标轨迹。镜头需要表现点击时使用 target。新脚本用 `{"target":"desktop.qq","double":true}` 启动，已运行时点 `task.qq` 切换。旧脚本首次点击未运行的应用会自动改为双击对应桌面图标。快捷方式被窗口遮住时先移开窗口。输入法演出保留脚本首选项，不足五项时按内置词表补足，未收录的拼音按首字母补齐。
- 在应用安装阶段调用 `desktop.apps.register(id,{label,extensions,actions})`。动作以同步函数实现，收发可复制数据。扩展名不带点、忽略大小写，冲突会报错。用 `desktop.apps.send(id,verb,data)` 调用，用 `desktop.apps.subscribe(fn)` 监听成功动作，返回取消订阅函数。成功调度不代表媒体已加载，播放情况查 music.state。
- 文件可传入 `{path}` 或通过 `desktop.apps.reference(file)` 生成的 `{ref}` 内层引用。引用随文件改名移动，文件进回收站后失效。跨电脑显式使用 transfer 或开启远程共享后拖放，在目标盘上重新取引用。远程窗口打开后仍须用 remote 指令选择操作目标。
- 音乐支持 play、pause、stop、seek（data.seconds）、state、reveal。QQ、GPT 等剧情窗口目前只接入启动。系统外壳原生窗口仍沿用原控件。

## 2.5.2 虚拟 QQ 私聊

[双向私聊演示](../stories/studio/studio-qq.json)使用同一个 Studio 页面里的两个虚拟账号，仅作技术测试。以下命令从仓库根目录运行。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-qq.json --xp-time 2008-10-23T20:17:00 --w11-time 2026-10-23T20:31:00
python -X utf8 film/tools/qq_check.py
```

手动试用时将 --auto 换为 --preview，示例播完后可以自己操作。只想手动体验，可复制示例的前两个动作组成 JSON 数组，打开两端 QQ，分别用回车发送。F9 只切换桌面。远程桌面断开后，两台电脑仍在运行，QQ 是否在线单独控制。

每份动作表最多一个 qqAccounts，启动时生效。w11 和 xp 分别配置 id、name 和非空 contacts 数组。账号和联系人 id 使用字母、数字、下划线或短横线。只有互相列为联系人的两个已配置账号可跨机投递。单端虚拟联系人由剧本安排 incoming，不会自动回复。省略 qqAccounts 时沿用原预览的联系人，各机独立。联系人可设置 signature、avatar 和初始 messages，初始消息使用 text、mine、time，at 省略或不大于零。正时间的消息由动作表安排。

| 动作 | 用途 |
| --- | --- |
| `{"app":"qq","verb":"open","data":{"id":"dad"}}` | 切到指定私聊、置前并清除该会话未读 |
| `{"app":"qq","verb":"draft","data":{"text":"到了"}}` | 立即替换当前草稿，不模拟打字 |
| `{"app":"qq","verb":"send"}` | 发送当前草稿，也可传 data.text |
| `{"app":"qq","verb":"incoming","data":{"from":"mom","uid":"m1","text":"到家了吗"}}` | 剧本来信。同一发件人重复 uid 只收一次 |
| `{"app":"qq","verb":"online","data":{"value":false}}` | 离线保留草稿，恢复 true 后按序补收 |
| `{"app":"qq","verb":"state"}` | 读取当前账号、会话、草稿、历史、未读数与待收数量 |
| `{"qqWait":{"id":"dad","count":2}}` | 等当前电脑指定会话至少有两条消息，含初始和自己发的，超时 5 秒 |

跨机投递是异步的。脚本操作远程 XP 前切到 remote xp，返回主机使用 remote host。QQ 和微信在发出时记下虚拟时间，离线补收时保留，消息按到达顺序排列。未读依据桌面是否显示、QQ 是否置前、是否当前会话判断，未精确计算远程遮挡。单独的磁盘快照不含聊天。使用角色或 saveSession 同时保存聊天、草稿与待接收附件。不接入真实 QQ。

在 QQNT 和微信里，首条有时间的消息和距离上一条至少 5 分钟的消息上方出现时间。时钟走动不会修改旧消息。历史稿仅给 `HH:mm` 的按分钟精度处理，跨午夜按下一天判断。XP 保留旧式逐条时间。

QQNT 右键会话可置顶、标记已读或未读。手动标记不会发通知。私聊可直接切免打扰。群聊进入「群消息设置」后选择「允许消息提醒」或「接收消息但不提醒」。有数字群号或 QQ 号时可复制到虚拟剪贴板。群成员栏的放大镜在原位切换为搜索框，Esc 退出。窗口最大化保持侧栏和字体尺寸。实物与复测见[界面核对](DESKTOP_AUDIT.md#深色-qqnt-群聊复测--2026-12-23)。

## 2.5.3 A · 群聊投递

[开发任务书](../../计划与建议/引擎/2.5.3_QQ_DeepSeek开发任务书.md)定义 A 至 D 四批。当前两端均有群成员和公告栏。XP 点击好友列表，展开分组并双击会话。QQNT 可搜索、右击本人文字撤回。右击会话可分别切换「置顶」和「消息免打扰」，也可在角色的联系人或群上写 `pinned` 和 `muted`。置顶整行浅灰、选中有圆角高亮。普通未读为红底，免打扰未读为灰底，读完后才显示划线铃铛。导航栏只合计普通未读。

在 qqAccounts 的每个账号下增设 groups 数组。可只配群，不要求群成员互为好友。各端分别声明自己加入的群，群 id 和本人账号、私聊 id 不能重名。相同群里的两台电脑必须都列出对方。群结构示例为

```json
{"id":"family","name":"家庭群","members":[{"id":"a","name":"甲"},{"id":"b","name":"乙"},{"id":"c","name":"丙"}]}
```

通过 qq.open 选择 family 后发送，群内虚拟成员用 `{"app":"qq","verb":"incoming","data":{"groupId":"family","from":"c","uid":"c1","text":"收到"}}`。验收用 `node film/engine/tests/qq-groups.mjs` 和 `python -X utf8 film/tools/qq_group_check.py`。

## 联系人、附件和语音

- 用 `qq.contact` 传 `{id,name}` 新增、恢复或改名，传 `{id,remove:true}` 隐藏联系人并保留历史。单独用 `qq.clear` 传 `{id}` 清空消息。跨机收件账号及群成员在启动时由 qqAccounts 确定，新增本地联系人不会自动配对远端。
- XP 点击「传文件」，QQNT 点击输入栏上方的文件夹。选择器只列本机虚拟磁盘。选择后点取消不发送。QQNT 麦克风按钮选择现有 WAV，不采集麦克风。XP 收到语音显示音频文件。点击 QQNT 语音气泡播放或暂停，切换消息会结束上一段。
- 脚本可用 `{"app":"qq","verb":"sendFile","data":{"path":"D:/晚安.wav"}}`，语音用 `sendVoice`。发送时复制字节。返回附件 id 与消息 uid。收件端用 id 执行 accept、reject、openFile、reveal。accept 在 XP 默认保存到桌面，Win11 保存到虚拟用户的 Downloads 文件夹。同名会拒绝，传 path 可另存。拒收不写盘。
- QQNT 点击文件卡右侧下载图标，等「已下载」出现后把文件卡拖入 GPT 主区。请预先打开 GPT 并露出部分对话区。蓝色高亮表示可放下，松开后检查输入框上方的附件，可点 × 删除。可依次拖入多个文件，重复拖入同一文件会定位已有附件。每个附件可单独移除。发送只保留文件卡或缩略图。需要波形时由剧本显式调用 `inspectAudio`。脚本示例见[完整动作](../stories/studio/studio-qq-file.json)，其中 `{"target":"qq.file.dad-1","dragTo":"gpt","duration":1.14}` 走实际指针按下、移动和松开。

## GPT 和波形分析

Win11 虚拟桌面默认使用 ChatGPT。右击桌面空白处选择「GPT 界面换为 Codex」，再次右击可换回。两种外观共用本机对话和草稿。界面实物依据、两张尺寸对照及脚本控制详见 [GPT 实测](GPT_VIEW.md)。

`gpt.ask` 和 `gpt.reply` 接受 text，回复默认每秒 72 字符，可指定 cps 和 delayMs。stop 停止输出，newChat 新建对话并保留上个会话。无在线模型调用。下列动作会计算真实数据，剧本单独提供对白。

```json
[
  {"app":"gpt","verb":"inspectAudio","data":{"path":"D:/收到.wav"}},
  {"target":"gpt.audio.1"},
  {"app":"gpt","verb":"compareRanges","data":{"ranges":[[3.5,4],[4,4.5]]}}
]
```

inspectAudio 支持本机 path 或 ref，也可传 `{"lastAttachment":true}` 读取上批已发送附件里的最后一个 WAV。读取标准 PCM WAV 的 8、16、24、32 位整数采样，绘制波形。点击波形跳转。compareRanges 使用最近一次读取的音频，以秒划定两个区间，采样帧四舍五入，含起点不含终点，取所有声道的最大绝对振幅。显示的 dBFS 为峰值，静音显示 −∞，返回 db 为 null。峰值差不能证明录音被剪辑。

## 跨机录制

仓库根目录运行以下命令。演示使用已有 dad2008 七秒录音，未修改正片剧本。输出在 film/out/studio/studio-时间戳，take.mp4 为成片，wide.mp4 为全景，camera.json 和 music.json 可核对切镜及音轨。

```powershell
python -X utf8 film/tools/studio.py --auto --actions film/stories/studio/studio-qq-file.json --xp-time 2008-10-23T20:17:00 --w11-time 2026-10-23T20:31:00
node film/engine/tests/qq-groups.mjs
node film/engine/test.mjs
foreach ($case in 'qq_check','remote_check','qq_group_check','qq_ui_check','qq_file_check','qq_voice_check','gpt_audio_check') {
    python -X utf8 "film/tools/$case.py"
    if ($LASTEXITCODE) { throw $case }
}
```

## 桌面图标

每台电脑在原生桌面内挂载一个图标网格。[桌面桥接](studio/desktop_bridge.js) 读取系统入口，隐藏原框架的图标容器，保留 React 和 Svelte 的启动事件。系统入口与[应用快捷方式](studio/story_layer.js) 共用注册表。[资源管理器](studio/explorer.js) 读取注册表和 ZenFS 桌面目录，统一渲染、排列、选中和分派操作。桌面文件仍由磁盘订阅更新。窗口按原生层级覆盖图标。XP 回收站随网格换列。

给已经注册 launch 动作的应用添加入口时，可传入独立的 img 或 svg 节点。注册会立即刷新桌面，返回的函数可注销该入口。应用入口的右键菜单提供打开，回收站额外提供清空，文件操作由文件类型决定。

```js
const unregister = desktop.icons.register({
  id: 'reader', name: '阅读器', icon: readerIcon,
  launch: () => desktop.apps.send('reader', 'launch')
})
```

上例生成录制目标 `desktop.reader`。id 在同一台电脑上必须唯一，grid 和 item. 前缀分别留给网格和磁盘条目。

运行 `python -X utf8 film/tools/desktop_icons_check.py`。结合 explorer_check.py 和 drag_check.py 验收两个系统、两种分辨率、系统入口和应用启动、文件增删、右键菜单以及窗口覆盖后点击和拖放。保留现有 desktop.* 录制目标。

## 系统拖放

每台虚拟电脑各有一个 [desktop.drag](studio/drag.js)。脚本和手动操作共用指针捕获、命中检测、高亮与取消。先露出来源和接收区域，再拖动。Esc 取消。跨机可使用 QQ、微信、显式 transfer，或在远程窗口开启共享后双向拖放。

```json
[
  {"dragFrom":"files.item.爸爸唱歌.wav","dragTo":"gpt.composer"},
  {"dragFrom":"desktop.item.测试.wav","dragTo":"music.list"},
  {"dragFrom":"desktop.item.说明.txt","dragTo":"desktop.item.归档","effect":"move"}
]
```

这些是独立示例。省略 `effect` 就按实际拖放预览执行。脚本明确指定 `"effect":"copy"` 会在按下后模拟 Ctrl，`"effect":"move"` 模拟 Shift。多指针脚本可在相应的 move 和 up 动作中分别传 `ctrlKey` 或 `shiftKey`。两个指针竞争移动同一文件时，先完成的移动生效，另一只不会把文件再次移走。旧脚本的 target 和 dragTo 值 gpt 继续可用。录制器松开前会核对目标和操作类型。目标被挡住或拒收时脚本报错。

| 应用 | 拖出 | 接收 |
| --- | --- | --- |
| 桌面、资源管理器 | desktop.item.文件名、files.item.文件名 | desktop.grid、files.grid 或相应的 item.目录名。同盘移动、跨盘复制，Ctrl 复制，Shift 移动。桌面图标拖到桌面空白处仍为排布。应用提供的文件只另存副本，远程跨机始终复制。拒绝覆盖同名文件，保留剪贴板 |
| QQ | qq.file.消息编号，需有本机文件 | qq.composer 对应输入区，预选附件，确认发送后才投递 |
| 微信 | wechat.file.消息编号，需有本机文件 | wechat.composer，预选附件后确认发送，接收方用 wechat.accept.消息编号下载 |
| GPT | gpt.file.文件名，输入框中的草稿附件 | gpt.composer 对应主区，去重并等待发送 |
| 播放器 | music.track.从零开始的序号 | music.list 对应播放器主区，只接受关联音频，追加去重，不打断播放 |

接入新应用时，在元素上设置唯一的 data-control 供脚本定位。使用 desktop.drag.file(element, getRef) 提供本机文件引用，getRef 返回 desktop.apps.reference(file)。使用 desktop.drag.target(element, key, {accept, drop}) 注册接收区。accept(data, event) 返回 copy、move 或 false，drop(data, effect) 在松开后同步处理。可选 hover(on) 自绘高亮。文件数据包含 kind、ref、name 和 movable，接收方用 desktop.apps.lookup(data) 取当前文件。注册方法返回注销函数。其他数据可用 desktop.drag.source(element, provide) 自定义 kind 和 name，并由接收方声明支持。多选时取 refs 数组，经 desktop.transfer.resolve 统一解析，接收方按自身能力校验整组。

运行 `python -X utf8 film/tools/drag_check.py` 复测。测试只使用临时虚拟磁盘。

## 选择、布局和剪贴板

桌面和资源管理器可用 Ctrl 增减选中项、Shift 连选、Ctrl+A 全选和左键框选。右键已选中的文件保留整组选区。批量删除先进回收站，还原和永久删除支持多选。复制、移动或还原前按整批检查重名、嵌套和目标路径。剪切在粘贴成功后才清空。选区包含系统入口时禁用磁盘操作。

桌面空白处右键切换自动排列、网格对齐、排序与重置。默认可手动拖动，拖到桌面空白处只改位置，拖到目录沿用文件传递规则。位置按文件 ID 保存，重命名后保留。saveLayout 和 restoreLayout 包含图标位置。录制可使用 modifiers 组合按键，也可用 files.position 设定图标中心。以下各项需要对应的文件和窗口已存在。

~~~json
[
  {"target":"desktop.item.一.txt"},
  {"target":"desktop.item.二.txt","modifiers":["Control"]},
  {"key":"Control+c"},
  {"target":"gpt.input"},
  {"key":"Control+v"},
  {"app":"files","verb":"position","data":{"targets":["desktop.qq"],"x":500,"y":320}}
]
~~~

[交互服务](studio/interaction.js) 提供每台电脑独立的虚拟剪贴板，不读写宿主剪贴板。文本通过可编辑控件选区操作，文件与图片使用虚拟文件引用。用 clipboard.text 设置文字，clipboard.copy 接受 paths 和 cut，clipboard.paste 接受 path，clipboard.clear 清空。单文件保留原有 ref，多项使用 refs。应用通过 desktop.transfer.resolve 解析整组，拖放和粘贴共用接收区。磁盘存档保留文件剪贴板，不保存文本。

desktop.menu.bind(element, scope, getItems) 绑定菜单，desktop.menu.register(scope, provider) 追加上下文命令，均返回注销函数。菜单项包含 id、label、run，可选 hint、icon、disabled、checked。桌面与资源管理器可分别扩展 desktop 和 files，回调可读 item 与 selection。旧 files.menu.* 控件继续有效。回归运行 python -X utf8 film/tools/interaction_check.py。
