# 桌面操作引擎

## 同一引擎下的两个系统

双击 [桌面引擎](../桌面引擎.cmd) 默认预览 Win11，F8 原地切换 XP，再按切回。F11 全屏，关闭窗口退出。两套桌面保留各自的窗口和输入内容，关闭后重置。切换只改变显示与焦点，后台时钟继续走，文件不互通。以下命令在仓库根目录运行，依赖 Edge、Python Playwright 和其 ffmpeg 组件。

```powershell
python film/tools/studio.py --record
python film/tools/studio.py --actions film/stories/studio/studio-switch.json --auto
python film/tools/studio.py xp --actions film/stories/studio/studio-shared.json --auto
python film/tools/studio.py w11 --actions film/stories/studio/studio-shared.json --auto
python film/tools/studio.py w11 --actions film/stories/studio/studio-gpt.json --auto
```

手动录制用 --record，F9 保存。自动录制用 --auto，在[同一份脚本](../stories/studio/studio-switch.json)里用 `{"system":"xp"}` 或 `{"system":"w11"}` 切换。输出到 film/out/studio/模式-时间/，包含原始 WebM、去启动段的无声 take.mp4（1280×720）和 take.json（动作与检查点）。旧命令显式指定 xp 或 w11 时仍默认录制，--preview 仅预览。旧版单独用 ping 配 studio-w11.json，xp-port 配 studio-xp.json。w11-cn 为 w11 的兼容别名。

### 引擎分工

- [XP 挂载](studio/xp.html) 直接加载 [win32.run](https://github.com/ducbao414/win32.run) 9ca31a7 的 Svelte 桌面、磁盘、应用和任务栏。保留 references/clone/win32-run-clone/build/client，模块指纹与这个构建绑定。jQuery 3.6.1、jQuery UI Dist 1.13.2 来自 npm 同版本包，已校验 SHA-512，MIT 声明在 vendor 各子目录。XP 部分中文化，外部插件未加载。
- [Win11 挂载](../tools/clone_preview.py) 使用 [Win11React_CN](https://github.com/inwinter04/win11React_CN) d82256e 的本地 references/clone/win11-clone-cn/build，保留中文深色与不透明开窗动效。两个上游仓库都需要保留，未修改其源文件。
- [系统控件映射](studio/desktop_bridge.js) 统一常用文件管理器和记事本目标。[剧情窗口层](studio/story_layer.js) 复用 film/site/桌面预览.html、原有状态机与输入控件。XP 用经典 QQ 私聊和双框候选，Win11 用 QQNT、现代候选、GPT、扫描、清仓。点击原生窗口时剧情窗口会收起，点击对应任务栏按钮恢复。QQ、GPT 只在本地模拟。
- 编排示例见 [跨系统动作](../stories/studio/studio-shared.json)。target 使用控件名，double、right 控制双击、右键，dx/dy 与 duration 为拖动像素和秒数。wait 单位毫秒，at 表示相对此次脚本起点的最早执行秒数，text 直接输入，compose 从空草稿逐字显示脚本指定的拼音与候选、提交首选。check 等待真实页面状态满足条件，snapshot 保存检查点。
- 同一页面初始化一次 `studio = Studio(page, SYSTEMS)`，反复调用 `run_actions(page, actions, studio=studio)`，用 `studio.current().evaluate("desktop.snapshot()")` 读当前系统、可见目标、窗口矩形、记事本文字及剧情状态。完整系统走实时录制，尚不支持任意时刻精确倒放、系统音轨或不同应用完全共享文件系统。旧版剧情的帧定位接口见下文。

### 开发顺序

1. 统一两端控件 ID、状态快照和可见目标查询，让 AI 能读状态、执行一步、检查结果。手动模式供检验。制作流程不要求观看、接管、录入或修正个人轨迹。
2. 普通移动自动套用样本校准的节奏。只在剧情需要时安排停顿、误点或折返。脚本支持逐步回放和指定时刻恢复，用前后跳转与顺播画面对照验收。
3. 复用 web-xp 的文件操作和窗口组件，打通文件夹、播放器与分析窗。XP 全拼，Win11 深色、保留调好的输入法。同步事件音轨与高分辨率输出，再做 Win7、Win10 适配评估。

### 普通指向动作

数据来自 Findlater 与 Zhang（2020）[鼠标与触摸输入实验](https://github.com/leahkf/mouseandtouchinput/tree/376fbd0640d99f1ae89d6384a42d51966e4a04f5)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取 Git 树前 24 份桌面 Pointing 第二组文件，放入系统临时目录 xgram-motion，可运行 [calibrate.py](../../research/xp-port/calibrate.py) 复算。仅保留汇总，不采集用户日常鼠标。

排除误点、离群、过短、过长、绕行等样本后剩 673 次。按运动时长等分十段，取每段沿起终点方向的进度中位数，再平滑插值。运动时长中位数 587 ms，最后移动至按下中位数 61 ms。时长公式和轻弧线为近似，实验只覆盖 250/500 px 距离、32/64/96 px 宽度，其他尺寸为推算。目标尺寸取控件短边。Win11 固定时间轴优先保证点击时间，间隙不足时压缩移动。拖拽沿用原曲线以保持抓点同步。试听 02（sid 28）为默认占位声线。

### 本地中文试听

使用 [sherpa-onnx 的 AISHELL-3 VITS](https://github.com/k2-fsa/sherpa/blob/master/docs/source/onnx/tts/pretrained_models/vits.rst)，CPU 三线程。模型和独立 Python 环境在 %LOCALAPPDATA%/Xgram/tts。迁移时将[模型压缩包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-icefall-zh-aishell3.tar.bz2)解到该目录，在其 env 虚拟环境安装 sherpa-onnx 2.0.4、numpy 2.5.5。

```powershell
& "$env:LOCALAPPDATA/Xgram/tts/env/Scripts/python.exe" film/tools/voice_test.py --sid 0 28 90 --text "我到家了。你呢？到了给我回个消息。"
```

同一编号的试听会覆盖 film/out/studio/voices 下的同名 WAV。先做占位和节奏测试，未经表演验收不增加配音量。波形、环境音和停顿承担证据时单独制作。

## Win11 原有预览

用 Edge 打开[桌面预览](../site/桌面预览.html)，默认可操作。F8 自动自检，Esc 返回。自检使用程序生成的动作，不读取或记录用户轨迹。QQ 与 GPT 仅在本页模拟。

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

用 desktop.stop() 停止播放，用 desktop.manual() 清空脚本并重新开始手动操作。F8 内置自检另行保存窗口位置和文字，返回时恢复。自动时钟可静默跳转，声音事件供后期混音。手动播放走本地 WAV。尚未统一 XP 远程桌面、旧片基准和未实现的菜单功能。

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
