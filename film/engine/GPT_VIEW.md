# Win11 的 ChatGPT 与 Codex 拍摄界面

2026-12-23 实测。适用星茫桌面引擎的 Win11 角色桌面。所有操作都在虚拟电脑内进行。

## 从工作台进入

在 Win11 桌面打开 ChatGPT。右击桌面空白处，选择「GPT 界面换为 Codex」可切换。右击再选「GPT 界面换为 ChatGPT」可换回。切换保留当前会话、草稿与附件。会话存档记录外观和侧栏收起状态。旧存档默认 ChatGPT。只保存磁盘不会保存会话。

- [普通聊天首页](../out/studio/gpt-screen/chatgpt-start.png) · [添加 WAV](../out/studio/gpt-screen/chatgpt-draft.png) · [发出后](../out/studio/gpt-screen/chatgpt-thread.png)。短文本单排，长文本或附件展开。新建、切换、搜索、停止和复制回复可操作。复制只写入虚拟剪贴板。
- [Codex 窗口化](../out/studio/gpt-screen/codex-window.png) · [按参考图最大化尺寸](../out/studio/gpt-screen/codex-2560x1368.png) · [引擎内最大化](../out/studio/gpt-screen/codex-max.png)。双排输入区，正文和输入框居中对齐。看图、操作记录和右侧工作区由剧本给出，图片可展开收起，切回普通聊天隐藏这些记录。
- 音频从虚拟 QQ 下载后拖入，或通过加号选择。只发附件也会保留文件卡。要测量时显式调用 [音频工具](DESKTOP.md#gpt-和波形分析)。工具读取虚拟磁盘的 WAV 数据。普通交谈不会自行播放音频或弹出波形。
- 对话和操作日志由剧本提供。模型、权限、麦克风、部分工具图标和菜单栏是画面道具。引擎不会据此执行命令、调用模型、使用真实项目、发送文件到网上或录制麦克风。界面不能作为真实软件功能的说明。独立网页的早期演示数据与工作台分开。

## Codex 推理强度复核（2026-12-24）

点击输入框右下角的模型名。拖动时面板预览档位，松开才更新底部标签。Esc 放弃拖动。左上闪电切换加速，右下 ∞ 进入 Persistent，再点一次返回之前的档位。会话保存 level、previous、model 和 fast，缺少 fast 的旧存档按关闭处理。闪电只改变拍摄画面。

| 参考素材 | 复核内容 |
| --- | --- |
| `D:/User/Downloads/QQ20261224-145107-HD.mp4` | 六个停点、拖动预览、切换持续模式后约两秒的临时提示 |
| `D:/User/Downloads/QQ20261224-150238-HD.mp4` | 约 3 秒的闪电提示、15 至 23 秒的 Ultra、24 至 33 秒的 Max 和极高。普通蓝色轨道关闪电显示刻度，开闪电在已填充区显示粒子 |
| `%TEMP%/codex-clipboard-eb9d588e-6cc7-4654-85a6-18b74575b154.png` | [Ultra 实渲](../out/studio/gpt-effort/studio-ultra.png) 在 2560 × 1440 下为 381 × 180，蓝紫渐变，白色粒子主要向左移动 |
| `%TEMP%/codex-clipboard-1d25d9f1-d5ab-4d12-a3c6-2a559c174192.png` | [Persistent 实渲](../out/studio/gpt-effort/studio-persistent.png) 为 381 × 144，深紫轨道延伸至 ∞，浅紫粒子双向移动 |

两种模式的轨道同高。根据录屏取样重绘渐变和粒子，单个粒子的轨迹、相位、字体抗锯齿未做逐帧等同验证。系统开启减少动态效果时保留静态画面。

运行 `python -X utf8 film/tools/gpt_effort_check.py` 检查源码。在项目根目录用 PowerShell 7 运行下面的命令重建正式版并在临时角色里验证嵌入资源、动效和存档。保留项目配套运行时及桌面素材。开发时可用 `--source` 读取工作区文件。

```powershell
pwsh -NoProfile -File film/tools/build_workbench.ps1 -Engine
$env:XINGMANG_TEST = 'effort'
Start-Process -FilePath '.\星茫桌面引擎.exe' -ArgumentList '--check' -WindowStyle Hidden -Wait
Get-Content film/out/studio/workbench-check.log -Tail 12 -Encoding UTF8
```

## 参考片式 Codex 外观

Codex 黑色外观支持项目分组、项目会话切换、附件卡、操作记录、工作区代码和终端、推理强度面板与 Persistent 状态。gpt.projects 接收一组项目和会话，gpt.workspace、gpt.activity、gpt.output 可以在同一条会话中持续更新。工作区可在 GPT 后台更新，前台微信不会被抢焦点。

拖放由 host.drag 的真实命中区域处理。Codex 空项目高亮整个工作区，已有会话从微信接图时只高亮输入框。拖放完成会返回 target 和 effect，拍摄脚本可以把它作为验收条件。

## 两个窗口的对照

实物为用户提供的中文深色桌面截图。仅记录尺寸和来源文件名，画面用虚构角色与照相馆项目。表中数值是最终输出像素，坐标相对应用左上角。源桌面为 2560 × 1440。

| 参考截图 | 侧栏实测 | 正文和输入区宽度 | 输入框左上角与高度 |
| --- | ---: | ---: | --- |
| 1631 × 1212 窗口 | 388 | 1104 | 左 458，上 1043，高 147 |
| 2560 × 1368 最大化参照 | 388 | 1104 | 左 923，上 1199，高 147 |
| 2560 × 1392 引擎最大化 | 388 | 1104 | 左 923，上 1223，高 147 |

两张参考图的输入框左缘约在 459 和 924，顶边约在 1044 和 1197。虚拟任务栏高 48，真实截图在桌面底边留了 72。核验时另用窗口停靠取得相同高度。真实账号、会话标题和原图不入库。图标轮廓、字形、页脚和悬浮状态仍有差别。小尺寸自适应未获实物逐项确认。

- 窗口版原图位于 `%TEMP%/codex-clipboard-97dd9a7e-961e-4592-a054-c48535e96715.png`，最大化版位于 `%TEMP%/codex-clipboard-9c593e57-3767-4630-9e58-6e40c4f7dc1d.png`。这两个临时文件可以过期。
- 普通 ChatGPT 的文件入口和附件卡对照 [OpenAI 上传示例](https://chatgpt.com/use-cases/chat-with-pdfs/)，深色输入栏和侧栏对照 [TestingCatalog 的实机截图](https://www.testingcatalog.com/openai-tests-memory-search-as-gpt-5-2-launch-rumors-grow/)，回复区对照 [Cybernews 对话截图](https://cybernews.com/ai-tools/chatgpt-5-2-my-first-impressions/)。[Windows 客户端截图](https://gagadget.com/en/531527-the-chatgpt-app-for-windows-is-now-available-to-everyone-for-free/)只用于核对窗口边框。来源版本不同，未把它们当作同一版客户端的完整录屏。

## 导演动作和验收

### 可复用的 GPT、微信、文件交互动作

参考片式的界面复刻使用引擎自己的状态机，不把一段录屏写死在样片里。GPT、微信和资源管理器都提供可组合动作，任何故事可以换角色、文件、文字和时序后重用同一套界面。

```json
[
  {"app":"gpt","verb":"appearance","data":{"mode":"codex"}},
  {"app":"gpt","verb":"newChat"},
  {"app":"gpt","verb":"rename","data":{"title":"复刻千禧"}},
  {"app":"gpt","verb":"attach","data":{"path":"D:/千禧复刻/AI_正面.png"}},
  {"app":"gpt","verb":"ask","data":{"text":"我想复刻千禧，先按参考图做这一段。"}},
  {"app":"gpt","verb":"activity","data":{"text":"已查看 1 张图像","path":"D:/千禧复刻/AI_正面.png"}},
  {"app":"gpt","verb":"workspace","data":{"title":"终端","tab":"更改","code":"const scene = { image: 'AI_正面.png' };","terminal":"PS D:\\千禧复刻> gpt run scene.js","status":"✓ 已生成 scene.js"}},
  {"app":"gpt","verb":"reply","data":{"text":"图片里的人脸出现了异常模糊。","cps":30}},
  {"app":"wechat","verb":"open","data":{"id":"nightcat"}},
  {"app":"wechat","verb":"sendFile","data":{"path":"D:/千禧复刻/AI_正面.png"}},
  {"app":"files","verb":"revealPath","data":{"path":"D:/千禧复刻/AI_正面.png"}}
]
```

`attach`、`sendFile` 和 `revealPath` 使用虚拟磁盘中的文件引用，所以文件卡、预览图、文件名、大小和后续打开行为来自同一份状态。这样可以把 GPT 上传、微信发送和资源管理器查看连接成真实的交互链，换文件后仍保持同一套界面与操作反馈。

```json
[
  {"app":"gpt","verb":"appearance","data":{"mode":"codex"}},
  {"app":"gpt","verb":"newChat"},
  {"app":"gpt","verb":"rename","data":{"title":"核对毕业照"}},
  {"app":"gpt","verb":"ask","data":{"text":"照片下沿的小字能留下吗？"}},
  {"app":"gpt","verb":"activity","data":{"text":"已查看 1 张图像","path":"D:/毕业照.png"}},
  {"app":"gpt","verb":"reply","data":{"delayMs":800,"cps":16,"text":"可以。最后一个数字贴着黑边，右边要多留一点。"}}
]
```

示例需先在虚拟 D 盘准备照片。切回普通聊天时传 `{"mode":"chatgpt"}`。回复中可使用段落、标题、粗体、列表、行内代码和代码块。上滚阅读期间不强制跟随新字。停止时保留已输出的内容。未输出任何文字时不会留下空白消息。

在仓库根目录运行 `python -X utf8 film/tools/gpt_view_check.py` 重新生成上面的实拍图及 [尺寸数据](../out/studio/gpt-screen/geometry.json)。[成套操作](../tools/gpt_view_check.py)使用临时电脑，不接入角色库。相关实现见 [界面](../site/ping/gpt_view.js)、[样式](../site/ping/gpt_view.css)、[会话](studio/conversations.js) 和 [附件与回复](studio/gpt_tools.js)。
