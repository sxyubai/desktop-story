# 《陨星之茫 · 报平安》三集工作样片

[十二稿](../../作品/陨星之茫/报平安/剧本/陨星之茫_报平安_十二稿.md) · [逐段审片定位](审片定位.md) · [审稿处理和试拍复核](../../作品/陨星之茫/报平安/制作/十二稿_试拍复核.md)

| 集 | 时长 | 优先审看 |
|---|---|---|
| [01 八月十二号](报平安_01_八月十二号_工作样片.mp4) | 07:07 | 01:59 寻人启事，03:12 XP 接听，05:01 截图，06:12 周恪提到学校 |
| [02 他也在找你](报平安_02_他也在找你_工作样片.mp4) | 07:29 | 01:35 只传右鞋，01:41 小眉剪，03:50 裁切与第 31 格 |
| [03 报平安](报平安_03_报平安_工作样片.mp4) | 09:35 | 03:55 旧报和脱险消息，06:02 试听，06:13 门外叠声，06:28–08:04 童谣 |

三集为 1920 × 1080、30 fps、48 kHz 的桌面预演，可连续审剧情和时间。第一集前 90 秒使用原浏览器引擎，其余由 Python 桌面时间轴绘制，动作以 12 fps 采样，接入段 15 fps。窗口、光标与打字尚未全部达到开头的细度。第三集是按时间放置的合成试读，尚未正式演唱。无新增第二集人声。公开使用前仍要复核素材和人声授权。

## 单独对比

- [v04 七秒试拍，原始 2560 × 1440](报平安_01_v04_七秒试拍.mp4) · [十八帧](七秒_v04_十八帧.jpg) · [v03](报平安_01_v03_七秒试拍.mp4)
- [试拍 B，接听到截图 109 秒](报平安_01_B_XP接入_109秒.mp4) · [八帧](XP对照/接入八帧.jpg) · [批注局部](XP对照/批注01.png)
- [短通知原图](XP对照/实拍短通知_1920.png) · [短通知缩图](XP对照/实拍短通知_1024.jpg) · [长版模拟原图](XP对照/模拟长通知_1920.png) · [长版模拟缩图](XP对照/模拟长通知_1024.jpg)

v04 将七次运镜收为四次。移除固定弧线，光标先到位再点，切窗采用 140 毫秒淡变。剧本的未发送句仍以临时字幕出现。两格胶片和周遥手持童年照用 OpenAI 图像生成工具制作，分别位于 film/site/ping/proof.png、portrait.png，后者使用项目已有虚构头像 yao.png 作参照。

## 从项目根目录复现

Windows，Edge、Playwright、NumPy、SciPy、Pillow、项目内 FFmpeg、系统中文语音。开头复用已保存的 dad、off、fm 干声。如果要重做，先运行 film/tools/ping_voice.ps1。全量渲染会重写工作输出和工作样片，历史 v01 至 v03 副本不变。

```powershell
python -m pip install --target film/out/ping/series/lib pypinyin==0.55.0
node film/engine/test.mjs
python film/tools/ping.py --check
python film/tools/ping.py
python film/tools/ping_check.py
Copy-Item film/out/ping/v04/七秒_试拍04.mp4 样片/报平安/报平安_01_v04_七秒试拍.mp4
Copy-Item film/out/ping/v04/check.jpg 样片/报平安/七秒_v04_十八帧.jpg
python film/tools/ping_xp.py
Copy-Item film/out/ping/series/xp.mp4 样片/报平安/报平安_01_B_XP接入_109秒.mp4
& ./film/tools/ping_scratch.ps1
python film/tools/ping_edit.py before after ep2 ep3
python film/tools/ping_join.py
Copy-Item film/out/ping/series/ep2.mp4 样片/报平安/报平安_02_他也在找你_工作样片.mp4
Copy-Item film/out/ping/series/ep3.mp4 样片/报平安/报平安_03_报平安_工作样片.mp4
python film/tools/ping_cues.py
python film/tools/ping_verify.py
```

快速检查用 `python film/tools/ping_xp.py --check` 和 `python film/tools/ping_edit.py before after ep2 ep3 --check`。第三集试音、双轨、单轨及 96 秒歌曲写到 film/out/ping/series/。第一集拼接先合并精确长度的 PCM，再统一压成 AAC，避免分段编码引入的额外静音。

---

## 留档 v03

[少人声版](报平安_01_v03_七秒试拍.mp4) · [QQ 语音校样](QQ语音校样.mp4) · [当前必要人声清单](../../作品/陨星之茫/报平安/制作/必要人声清单.md)

旧选角单和 v01、v02 台本仅供对照，暂停按旧版约音。

母亲交代改为文字，许满结尾只显示字幕。键鼠减弱。仅证据录音和回放保留临时合成人声。暂未更改十稿原文。当时渲染输出七秒_试拍03.mp4，校验中每三帧检查一次文字框居中。QQNT 新私聊组件使用同一行排列头像与气泡，按内容撑开气泡。独立校样用合成的妈妈旧台词，执行 python film/tools/ping_voice_preview.py 可复现。波形从实际 WAV 分段取峰值。用户录屏只用来观察播放样式，未引用其声音、消息和画面。校样未演示拖动、切换语音或群聊。

## 留档 v02

[七秒第二版](报平安_01_v02_七秒试拍.mp4) · [第二版九帧](七秒_v02_九帧.png) · [QQ 会话数据](../../film/stories/ping_01_qq.json)

只保留妈、遥哥。QQNT 私聊列表按数据生成，按最新消息重排，聊天对象用 id 选择。新增或删除会话改数组，删除正在使用的 id 时也要调整 open.js 的切换时间。原始 UI 图集和声音沿用 v01。原版视频保留。

- 时长和原声不变，镜头改为 7 次缓动，停镜约 65 秒。现代输入各段缩短约 12%，同步重排按键声。GPT 从 78.50 秒分块显示，79.53 秒显示完整。
- 55 项单测通过，抽查成片，2700 帧解码，443 帧候选栏边界检查通过。临时配音、收条停留时间、素材授权等限制沿用第一版。XP 全拼只做了引擎测试，尚未拍到 XP。
- 重渲命令见下方。运行校验请等待合成完成。生成文件 film/out/ping/七秒_试拍02.mp4。

## 留档 v01

[90 秒审片 MP4](报平安_01_v01_七秒试拍.mp4) · [成片九帧](七秒_九帧.png) · [导演分镜](../../作品/陨星之茫/报平安/制作/第01集_导演分镜.md)

v01，技术试拍。2560×1440、30 fps、H.264、48 kHz 双声道 AAC，当前混音左右相同。开头复用 film 的 Win11 深色桌面、QQNT 绘制器和现代搜狗模板。清仓、扫描、文件拖入和 GPT 分析为本片专用演出代码，暂未接通 JSON 编译器。输入法候选词为预编排。GPT 判断按十稿演出，波形和回放读取实配 WAV。

## 审片记录

- 现有引擎 54 项单测通过，独立试拍代码另查。2700 帧解码通过，510 帧候选栏没有越过画面或缺选项。68.5 秒整段原声、76.4 秒局部回放与对应 PCM 的相关系数分别为 0.9986 和 0.9984。仅做抽帧人工看图和程序检查，未逐帧目视或完成真人听审。
- 本版从原试排 109 秒压至 90 秒。看 12–20 秒是否读完母亲和遥哥两条消息，49–56 秒最后回复、画笔和收条过得快。清仓页、扫描软件和 GPT 都是简化的仿真窗口。部分切窗、输入缩写和聊天栏状态仍需打磨。收条是道具，缺底片袋细节和光盘末曲特写。
- Windows 语音 Huihui、Kangkang、Yaoyao 本机合成占位。父亲和周恪共用一个男声作变速区分，儿歌只是按乐句变速试读。正式配唱、角色分声、广播表演与公开使用许可待处理。暂未添加 BGM。
- film/site/ping 下 class.png 和 yao.png 为本次通过 OpenAI 图像生成制作的虚构毕业照及周遥头像。QQ 图集沿用项目截图组件，其他图标随引擎；尚未逐项复核对外发布授权。键鼠来自现有用户录音库和 take3 混合，见[声音来源](../../film/assets_audio_src/SOURCES.md)。扫描、环境、消息音代码合成。

## 旧版复现说明（对应提交 f4d5e1a）

Windows 项目根目录，安装 Edge、PowerShell、Python、Playwright、NumPy、SciPy 和 Pillow。沿用 film/tools/bin/ffmpeg.exe、现有引擎的 site/index.html 和中文语音包。语音脚本要求上述三个语音名。重新渲染写 film/out/ping，不覆盖此处审片副本。

```powershell
node film/engine/test.mjs
New-Item -ItemType Directory -Force film/out/ping
& ./film/tools/ping_voice.ps1
python film/tools/ping.py --check
python film/tools/ping.py
python film/tools/ping_check.py
```

[演出代码](../../film/site/ping/open.js) · [渲染混音](../../film/tools/ping.py) · [配音](../../film/tools/ping_voice.ps1) · [核验](../../film/tools/ping_check.py)

以上为 v03 时期的记录。
