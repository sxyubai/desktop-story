# 桌面引擎技术选型 · 评审稿

本轮仅做技术验证，未改动 film 或上游项目。先做一个能拍摄的跨系统播放器，再决定哪些原生窗口值得迁移。不给总工期和复用比例作无数据估算。

[选型讨论全文](#选型讨论全文) · [推荐决策](#推荐决策) · [本地源码审查](#本地源码审查) · [GitHub 组件取舍](#github-组件取舍) · [最小试拍和淘汰条件](#最小试拍和淘汰条件) · [复跑验证](#复跑验证)

## 选型讨论全文

> 以下保留当时的答复，调整了标题层级和本地链接。表中的「直接复用」是拟定方案，✅ 表示独立测试通过。正式整合进度以实际代码为准。

技术选型做完了。这次我检查了本地三个开源项目的源码，搜索了 GitHub 上的相关项目，还在现有 XP 和 Win11 引擎中实际运行了部分候选组件。

**结论比我之前预想的更乐观。我们甚至不需要自己从头编写窗口管理器和虚拟文件系统。**

[查看完整技术选型报告](#推荐决策)

### 一、本地项目有哪些值得保留

| 项目 | 技术栈 | 最值得复用的部分 |
|---|---|---|
| Win11React_CN | React + Redux | 桌面、任务栏、开始菜单、资源管理器、窗口动画 |
| win32.run | Svelte | 文件管理、复制粘贴、另存为、程序关联、经典应用 |
| winXP | React | 经典窗口、图标、Webamp 音乐播放器 |

其中有两个值得注意的发现。

**XP 的文件系统比 Win11 完善。** 它已经实现了大量文件操作，甚至有 IndexedDB 本地存储、文件选择器、播放器、图片查看器等功能。

Win11 的优势主要在视觉还原和桌面交互，文件管理部分目前更多是目录导航。

另外，我们本地第三个 XP 项目已经集成了 Webamp，可以直接研究它的播放器接入方式。

这三个项目都值得保留，但我依然不建议选择其中任何一个作为整个引擎的底座。

### 二、GitHub 上找到的可复用组件

#### 1. 窗口管理器 —— wmkit ⭐

[GitHub · wmkit](https://github.com/Surdeddd/wmkit)

这是本次最让我惊喜的发现。它提供独立于界面框架的窗口状态管理，支持 React、Svelte、原生 JavaScript，可以完全自行设计窗口外观。

已经具备：

- 窗口拖动、八方向缩放
- 最大化、最小化、还原
- 窗口层级与焦点
- 窗口吸附
- 多工作区
- 窗口状态保存与恢复
- 撤销与重做
- 自定义窗口外观

这与我们的需求高度吻合。

**我已经在 XP 和 Win11 两边测试了它的状态管理功能。** 最大化、最小化、保存、恢复以及改变分辨率后的尺寸计算均通过。

它的缺点是项目规模还比较小，因此建议锁定版本，保留替换能力。

#### 2. 虚拟文件系统 —— ZenFS ⭐

[GitHub · ZenFS](https://github.com/zen-fs/core)

它提供一套可以在浏览器运行的文件系统，支持内存盘、写时复制、IndexedDB 等存储方式。

其中我尤其看重的是 **Copy-on-Write（写时复制）**。

这对我们的桌面剧非常有用。

```text
                 基础素材库
              歌曲、图片、文档
                      │
          ┌───────────┴───────────┐
          │                       │
      A宇宙电脑                B宇宙电脑
      Win11                    XP
          │                       │
      删除录音                 保留录音
      修改文档                 未修改文档
```

我们可以让多台剧情电脑引用同一份基础素材，只分别保存发生过的修改。

以后重拍、恢复现场、切换角色电脑都会方便很多。

我也测试了另一个候选 [memfs](https://github.com/streamich/memfs)，但它当前版本在默认浏览器打包配置下遇到了 Node.js 依赖问题。ZenFS 顺利通过了测试，因此优先选择 ZenFS。

#### 3. 音乐播放器 —— APlayer ⭐

[GitHub · APlayer](https://github.com/DIYgod/APlayer)

已有能力包括播放列表、歌词、进度控制等。

我实际测试后确认，它可以在隐藏默认界面的情况下运行播放功能。这意味着我们可以尝试在它外面制作自己的千千静听和现代播放器界面。

不过它的内部逻辑依然有一部分依赖自身界面，需要做一层隔离。

其他可以复用的音频项目：

| 项目 | 用途 |
|---|---|
| [Webamp](https://github.com/captbaritone/webamp) | 高还原度 Winamp 2 播放器 |
| [Howler.js](https://github.com/goldfire/howler.js) | 音效、音量、播放控制 |
| [WaveSurfer.js](https://github.com/katspaugh/wavesurfer.js) | 波形显示、音频分析画面 |
| [SPlayer](https://github.com/SPlayer-Dev/SPlayer) | 现代播放器、桌面歌词、频谱表现参考 |

千千静听目前找到的是 [5.7.9 Windows 发布包](https://github.com/Jin-Yanhong/TTPlayer)，还没有找到能够直接嵌入浏览器的完整复刻。因此它的外观仍可能需要我们自己适配。

### 三、有没有可以直接拿来当整个内核的项目？

有两个值得考虑。

| 项目 | 优势 | 我的判断 |
|---|---|---|
| [OS.js](https://github.com/os-js/OS.js) | 完整 Web 桌面框架、文件系统、应用接口、窗口管理 | 参考架构 |
| [daedalOS](https://github.com/DustinBrett/daedalOS) | 功能丰富，文件系统、应用、拖放等完成度高 | 优先研究和提取功能 |

我不建议整体引入它们，因为我们已经有两套视觉完成度不错的桌面，再引入第三套完整桌面的生命周期和窗口管理，会增加整合工作。

不过 **daedalOS 值得长期放进我们的参考项目库**。以后需要添加某项软件功能，可以优先看它有没有现成实现。

### 四、我实际做了哪些测试

我将候选组件临时加载到我们目前的双系统引擎中，运行了同一份测试代码。

| 测试项目 | Win11 | XP |
|---|:---:|:---:|
| 创建虚拟目录 | ✅ | ✅ |
| 写入中文文件名 | ✅ | ✅ |
| 复制、重命名、删除文件 | ✅ | ✅ |
| 文件内容逐字节校验 | ✅ | ✅ |
| 两台电脑存储隔离 | ✅ | ✅ |
| 播放虚拟盘内的录音 | ✅ | ✅ |
| 切换播放列表 | ✅ | ✅ |
| 跳转至指定播放进度 | ✅ | ✅ |
| LRC 歌词同步 | ✅ | ✅ |
| 窗口状态序列化与恢复 | ✅ | ✅ |
| 分辨率变化后的窗口计算 | ✅ | ✅ |

使用的是我们项目中现有的七秒录音，两个系统运行了相同的播放器代码。

[查看可复跑的验证脚本](probe.py)

这些测试验证了技术兼容性。正式播放器界面、资源管理器联动、真实窗口遮挡及带声音的视频录制仍待实现。

### 五、最终推荐架构

```text
                 星茫桌面引擎
                       │
    ┌──────────────────┴──────────────────┐
    │                                     │
  导演系统                              共用内核
    │                                     │
  AI 操控                          wmkit 窗口管理
  鼠标模拟                         ZenFS 文件系统
  运镜控制                         APlayer 播放器
  剧情时间轴                       音频与输入法
  视频录制                         软件注册与状态
    │                                     │
    └──────────────────┬──────────────────┘
                       │
                  系统适配层
                       │
    ┌─────┬─────┬──────┼──────┬─────┬─────┐
   XP    Win7  Win10  Win11  Linux  Kali  2042
```

#### 哪些需要我们自己开发？

| 模块 | 策略 |
|---|---|
| 窗口状态管理 | 直接复用 wmkit |
| 虚拟文件系统 | 直接复用 ZenFS |
| 文件缓存 | 复用 idb-keyval |
| 音乐播放 | 优先复用 APlayer |
| 系统桌面 | 复用现有开源项目 |
| 音频波形 | 复用 WaveSurfer |
| 鼠标模拟 | 继承现有引擎 |
| 软件注册与统一接口 | 自研 |
| 系统适配与路径映射 | 自研 |
| 全局剧情时间轴 | 自研 |
| AI 导演与录制 | 继承并完善现有引擎 |

我们真正需要长期维护的是连接这些组件的规则，以及桌面剧特有的制作能力。

### 六、建议的正式开发顺序

这次选型之后，我建议稍微调整之前的开发顺序。

#### 第一阶段：统一窗口管理

先解决目前最大的底层问题。

现在 QQ 等剧情应用与开源桌面原生窗口仍然存在层级隔离，点击原生窗口时剧情窗口会自动收起。

先实现资源管理器、QQ、播放器三个窗口能够正常互相遮挡、切换焦点、最小化和恢复。

#### 第二阶段：统一文件系统

让桌面、资源管理器、QQ、播放器使用同一套虚拟文件服务。

#### 第三阶段：跨系统音乐播放器

制作两套皮肤，共用一套功能。额外测试在 Win11 上运行经典播放器，确认软件没有与系统绑死。

#### 第四阶段：导演与录制

完成带声音的录制、存档恢复、AI 操作和跨系统脚本验证。

最终用下面这段操作作为验收：

> QQ 收到一首歌，另存到桌面，打开资源管理器，将歌曲拖入播放器，播放至指定位置，暂停，打开歌词，切回 QQ。

同一份剧本，在 XP 和 Win11 两个系统分别自动执行并录制。

---

**我的最终意见是采用组件组合式架构。** 这次找到的 wmkit 和 ZenFS，已经让我们有机会省掉相当一部分底层开发工作。

本轮只做了研究和临时技术验证，没有修改正式引擎，也没有修改三个开源项目。等你确认这个方向，再开始正式整合。

---

## 推荐决策

**保留两套现成桌面，统一应用接口，使用已有库做文件、窗口和媒体。** 首先复用代码，每台虚拟电脑各自实例化这套代码。系统决定路径、桌面、任务栏与窗口习惯，软件版本单独决定播放器外观和可用控件。拍摄时禁止通过后台接口完成本应让观众看见的动作。

```text
Studio / Playwright   选择电脑、校准鼠标、镜头、事件时间与录制
  ├─ 电脑 A    Win11 桌面适配器 + 独立文件盘、窗口状态、应用实例
  └─ 电脑 B    XP 桌面适配器    + 独立文件盘、窗口状态、应用实例
两者加载同一份应用代码
  music   打开文件、队列、播放、暂停、进度、歌词、快照
    ├─ 经典皮肤   主窗 + 歌词 + 列表
    └─ 现代皮肤   单窗 + 内嵌歌词和列表
```

用 machineId 区分剧情电脑，不能用系统名作唯一键。同为 XP 的两台电脑也应有各自的文件和时钟。同一首歌只放一份源素材，两边用不同的虚拟文件引用它。换皮不清空播放队列。F8 切换电脑时保留现场，默认只监听前台，后台是否走时由剧本指定。此为目标行为，现阶段仅切显示和焦点。

## 本地源码审查

| 项目与代码 | 复用内容 | 边界 |
|---|---|---|
| [Win11React_CN d82256e](../../references/clone/win11-clone-cn/src/reducers/apps.js) · CC0 1.0 | 深色桌面、菜单、任务栏、Explorer、窗口外观和动效 | Redux 用图标作窗口键。[files.js](../../references/clone/win11-clone-cn/src/reducers/files.js) 从目录 JSON 初始化，处理导航。[Bin](../../references/clone/win11-clone-cn/src/utils/bin.js) 随机生成 ID，不能直接用于跨拍次定位。[Spotify](../../references/clone/win11-clone-cn/src/containers/applications/apps/spotify.jsx) 已有 ReactPlayer 与队列，可借控件布局。 |
| [win32.run 9ca31a7](../../references/clone/win32-run-clone/src/lib/fs.js) · MIT | 文件选择、另存为、回收站、复制粘贴、XP 窗口和 [Media Player Classic](../../references/clone/win32-run-clone/src/routes/xp/programs/media_player_classic.svelte) 的音视频交互 | fs.js 依赖 Svelte store、硬盘节点、剪贴板、idb-keyval。[窗口](../../references/clone/win32-run-clone/src/lib/components/xp/Window.svelte) 自管层级。保留现有表现，逐项改接文件和窗口接口。[Svelte 5 后继版](https://github.com/ducbao414/win32.run.cf) 暂不整体升级。 |
| [winXP 856bb55](../../references/clone/win-xp-clone/src/WinXP/apps/Winamp/index.js) · MIT | 已有 Webamp 的渲染、关闭、最小化接法 | 对应 Winamp。示例歌单有外链，须换本地素材。只在剧本指定 Winamp 时启用。 |
| [现有 Studio](../../film/tools/studio.py)、[桌面桥](../../film/engine/studio/desktop_bridge.js)、[剧情层](../../film/engine/studio/story_layer.js) | 保留 F8、录制、输入法、标记控件、动作检查、快照及鼠标曲线 | 两个系统各在一个独立来源的 iframe 内。剧情应用又在整块上层 iframe 内，点原生窗口会收起剧情窗口。单改 z-index 无法让一块 iframe 内的多个窗口分别穿插在外部窗口之间。 |

仓库许可证标识仅用于追溯，图标、皮肤、曲目等另记来源。

## GitHub 组件取舍

| 候选 | 建议 |
|---|---|
| [wmkit](https://github.com/Surdeddd/wmkit) 0.15.0 · MIT | 优先试状态核心。支持布局序列化和自定义外观。先不引入它的整套 DOM 交互或系统主题。小项目，锁版本并保留契约测试。 |
| [ZenFS](https://github.com/zen-fs/core) 3.0.0 · LGPL-3.0-or-later | 先用内存盘，路径映射留给系统适配器。只在落盘有需求时再试 CopyOnWrite 和 IndexedDB。版本取本机 npm 实测值。 |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval) 6.3.0 · Apache-2.0 | 复用 XP 已用的库做临时缓存。当前每次启动新建浏览器上下文，跨会话存档必须写到项目文件，由 Studio 导入导出。 |
| [APlayer](https://github.com/DIYgod/APlayer) 1.10.1 · MIT | 使用现成播放列表、音频、LRC。可隐藏默认 UI，但[列表](https://github.com/DIYgod/APlayer/blob/v1.10.1/src/js/list.js)和[歌词](https://github.com/DIYgod/APlayer/blob/v1.10.1/src/js/lrc.js)依赖模板。封装一处，皮肤只读播放器状态。若要反复操作内部 DOM 才能换皮，退回原生 Audio 和独立歌词解析器。 |
| [OS.js](https://github.com/os-js/OS.js)、[daedalOS](https://github.com/DustinBrett/daedalOS) | 前者可参考应用注册与文件服务，后者可借鉴[文件系统分层](https://github.com/DustinBrett/daedalOS/blob/main/contexts/fileSystem/functions.ts)。引入完整桌面增加另一套窗口和应用生命周期。 |
| [WinBox](https://github.com/nextapps-de/winbox)、[interact.js](https://github.com/taye/interact.js) | 前者备用独立窗口方案，后者仅在现有拖动缩放不足时用。避免多个库绑定同一标题栏。 |
| [memfs](https://github.com/streamich/memfs) 4.80.1 | 用默认入口和 esbuild 浏览器目标时，node:path、node:events、node:buffer 等未解析。可能通过额外配置解决，本轮不优先。 |
| [Webamp](https://github.com/captbaritone/webamp)、[千千静听 5.7.9](https://github.com/Jin-Yanhong/TTPlayer)、[7.css](https://github.com/khang-nd/7.css) | Webamp 是 Winamp 2 复刻。此次找到的千千静听是 Windows 发布包，未运行，也未确认有可直接嵌入的 Web 复刻。7.css 留待 Win7 控件适配。 |
| [WaveSurfer](https://github.com/katspaugh/wavesurfer.js)、[Howler](https://github.com/goldfire/howler.js)、[Playwright Clock](https://playwright.dev/python/docs/clock) | 波形分析、复杂音效、页面定时器测试分别按需启用。先沿用 [音效库](../../film/tools/audio.py) 和 [混音逻辑](../../film/tools/ping.py)。不能靠暂停 JS 定时器保证媒体精确对帧。 |

## 最小试拍和淘汰条件

1. **窗口先行。** 先在每个系统的桌面文档内挂一个独立播放器窗口，和资源管理器交错。保留旧层作兼容，抽一扇 QQ 窗参与验收。要么接入各系统现有窗口容器，要么拆成每窗一个可单独排序的容器。不要整块抬高剧情层。每扇窗只有一个状态写入方。先验证焦点、遮挡、最小化、任务栏还原、不同缩放。如果原生窗口抢回层级，先解决适配，暂停迁移其他软件。
2. **文件只接一个目录。** 在两端的音乐目录映射同一套文件服务，Explorer 的列表由它投影。测试复制、改名、双击、拖放、同名冲突及中文路径。Windows 忽略大小写并保留原名，Linux 可区分大小写。虚拟路径不直接访问用户磁盘。外部素材引用稳定 assetId，副本有独立 fileId。
3. **一套播放器，两种布局。** XP 分体，Win11 一体，另外让 Win11 临时加载经典皮肤，验证软件没有绑死系统。用同一段 openFile → music.seek → pause → showLyrics 测试。控件名称相同，操作路径和坐标可不同。脚本校验进度与歌词，不能只检查函数返回。手动操作和自动点击走相同业务逻辑。
4. **录制与恢复。** 从真实 playing、seeked、pause、volumechange 等事件采集片源起点、镜头时间、音量和前后台策略，离线用 FFmpeg 合成。记录实际随机播放顺序。存档要同时包括布局、文件变更、歌单、进度和剧情时间。重启回读，比较歌词、窗口位置与声音起点。目标在 25fps 下同步误差不超过一帧，尚未实测。当前 Studio 的 MP4 仍为无声。

## 复跑验证

在仓库根目录执行。需要现有两套构建、Edge、Python Playwright、npm、Windows x64 和 film/out/ping/爸爸唱歌_2008.wav。依赖装在临时目录，测试脚本只向本次页面注入临时包。使用直接依赖固定版本，未固定所有传递依赖。

```powershell
$work = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("xgram-probe-" + [guid]::NewGuid()))
npm.cmd install --prefix $work.FullName --ignore-scripts --no-audit --no-fund "@zenfs/core@3.0.0" "@surdeddd/wmkit@0.15.0" idb-keyval@6.3.0 aplayer@1.10.1 esbuild@0.28.2
python -X utf8 research/desktop-selection/probe.py $work.FullName
```

[probe.py](probe.py) 在 Edge 159.0.4402.55 实测。两个系统用同一段脚本校验 672044 字节 WAV 的复制、改名、删除副本、逐字节一致性和隔离。播放列表两项引用同一段 7 秒录音，切换至索引 1，跳至 3.1 秒并等待歌词更新后暂停，Win11 3.257 秒，XP 3.255 秒。两套窗口模型均能从最小化快照恢复焦点和最大化状态，工作区缩小后为 1024×720。该验证覆盖库与两套运行环境的兼容性。没有通过资源管理器点击，没有做正式播放器皮肤、实际窗口遮挡、跨进程恢复或音轨导出。
