## 桌面引擎

[统一启动](桌面引擎.cmd) · F9 切换 Win11 / XP · F10 开始或结束录制 · [自动操作与录制](engine/DESKTOP.md)

## 常用预览

[QQ 窗口](out/qq-preview/sheet.png) · [浏览器](out/browser-preview/review.png) · [XP 输入法](out/ime-preview/classic-live.png) · [第三版样片说明](out/take3/README.md) · [项目归类](../README.md)

以下为早期样片的技术记录，后续开发见 [路线图](ROADMAP.md)。

# film/ — 《离线十年》样片工程（轻管线）

> 当前状态（2026-12-17）：60 秒样片已出（`out/样片_离线十年_60s.mp4`）。
> 完整剧本 v1.0（2026-12-18）见 `../作品/离线十年/离线十年_分场剧本.md`（全片约 7:15，11 幕 + 片尾；目前拍了 0:00–1:00 这一段，外加输入法演示）。
> 引擎（2026-12-18 MVP）：`engine/` 已跑通「剧本 JSON → 校验 → timeline.js + sfx_events.json」；60 秒样片的剧本源在 `stories/ep01_first60.json`。详见 `engine/README.md` 与 `engine/STORY_GUIDE.md`。

## 一、这是什么

用「**网页舞台 + 确定性时间轴 + 无头浏览器逐帧截图 + ffmpeg**」做桌面电影：
每一帧都等于 `window.__setTime(t)` 的一次纯函数求值，所以任意时刻可单独渲染、可复现。

```
stories/ep01_first60.json   剧本源：动作清单（52 个 beat）——以后改字幕/台词/时间改这里
        │  engine/make.mjs（validate + compile）
        ▼
site/js/timeline.js（自动生成）+ out/compiled/sfx_events.json（音效事件表）
        │
        ▼
site/index.html + css/*.css   场景模板（Win11 桌面、QQ、ChatGPT、XP、QQ2009、IME、特效层）
        │  window.__setTime(t)（site/js/app.js）
        ▼
tools/shot.mjs 或 tools/render*.mjs   →  无头 Edge 逐帧 PNG  →  tools/bin/ffmpeg.exe
        │
        ▼
out/样片_离线十年_60s.mp4  +  out/sfx.wav（tools/audio.py 读 sfx_events.json 合成）
```

## 二、目录

| 路径 | 内容 |
| --- | --- |
| `site/index.html` | 1920×1080 舞台：`#world-w11`（Win11 桌面 / QQ 通知 / 现代 QQ 窗 / ChatGPT 窗 / 搜狗候选框）、`#world-xp`（XP 桌面 / QQ2009 主面板 / 聊天窗 / XP 输入法）、效果层（噪声、扫描线、闪白、黑场、字幕、光标） |
| `site/css/base.css` | 舞台、字幕、光标、特效层 |
| `site/css/win11.css` | Win11 浅色桌面、任务栏、toast、现代 QQ 窗口 |
| `site/css/gpt.css` | ChatGPT 窗口（侧栏/线程/输入框） |
| `site/css/xp.css` | XP 任务栏、QQ2009 主面板、聊天窗口 |
| `site/css/ime.css` | 搜狗候选框（两行极简）+ XP 老式状态条/候选框 |
| `site/js/timeline.js` | **编译产物（自动生成，别手改）**：`subs`、`typing`、`ime`、`reply1/2`、`xpMsgs`、`T`、`mouse`、`clicks` 等；字段速查见 §四 |
| `site/js/app.js` | `__setTime(t)`：查表/插值/流式/噪声/输入法合成 → 设置 DOM 状态 |
| `engine/make.mjs` `validate.mjs` `compile.mjs` | **引擎 MVP**：`node film/engine/make.mjs` 校验并编译剧本 → `site/js/timeline.js` + `out/compiled/sfx_events.json`；`test.mjs` 回归测试（8 项）；`STORY_GUIDE.md` 给豆包的一页说明书 |
| `stories/ep01_first60.json` | **60 秒样片的剧本源**（52 个 beat；从旧手写 timeline 反向生成的等价版本） |
| `site/assets/` | `w11_wallpaper.jpg`（win11React 的浅色 bloom）、`xp_bliss.png`（参考帧修补的 XP 桌面底图）、任务栏贴图（xp_start/xp_quick/xp_tray/xp_task_qq）、`avatars/chenyu.svg`、`w11/*.png`（桌面图标） |
| `tools/shot.mjs` | 截图工具：`node film/tools/shot.mjs --times 17.95,33.3` → `out/shots/shot_*.png` |
| `tools/render.mjs` | 单路逐帧渲染 + 编码。参数：`--from 帧 --to 帧 --fps 25 --port --profile --no-encode --no-clear --keep --audio --no-audio --out` |
| `tools/render_parallel.mjs` | 4 路并行渲染 + 编码（整片 60s 约 150 秒） |
| `tools/audio.py` | 音效轨合成（numpy）→ `out/sfx.wav`；读 `out/compiled/sfx_events.json`（引擎产出，见 §五） |
| `tools/make_sample_banks.py` | 切样本：用户键盘录音 → `assets_audio_src/user_keys/k_00..k_69.wav`；鼠标（packs.rs 的 down+up）→ `mouse_keys/m_00..m_13.wav` |
| `tools/build_xp_wall.py` | 从参考帧 t025 克隆修补出 `site/assets/xp_bliss.png`、任务栏贴图、中文开始按钮 |
| `tools/extract_assets.py` | 从参考帧 t010 抠 Win11 桌面图标 → `site/assets/w11/*.png` |
| `tools/bin/ffmpeg.exe` | 自带 ffmpeg（原从旧工程 node_modules 的 ffmpeg-static 拷来，79MB） |
| `out/` | `样片_离线十年_60s.mp4`、`sfx.wav`、`previews/`（预览图 + 试听）、`shots/`（调试截图，忽略） |
| `assets_audio_src/` | 音频源：`user_typing.mp3/.wav`（用户提供）、`user_keys/`（70 个单键）、`mouse.opus/.wav` + `mouse_keys/`（14 个点击：按下+回弹）、`packs.rs`（切片区间）、`_alternates/`（备选机械轴 mechanical/deep）、`SOURCES.md` |
| `../作品/离线十年/离线十年_分场剧本.md` | 完整剧本 v1.0（2026-12-18）：11 幕 + 片尾；逐镜时间码、聊天原文、字幕、音效、素材清单、伏笔回收、全片字幕总表 |
| `../作品/离线十年/离线十年_全季大纲.md` | 全季 8 集大纲（纯桌面剧）：EP02–EP08 的屏幕动作、结尾钩子、跨集伏笔、新界面/素材预算、制作顺序 |

> 运行 `shot.mjs` / `render*.mjs` 会在 `film/` 下生成 `.edge-profile*/` 缓存目录（已忽略），可随时删除。

## 三、常用命令（在 `桌面故事/` 根目录执行）

```powershell
# 浏览器预览（自动循环 60 秒）；?t=秒 定格；?still=1 停住
start film\site\index.html

# 引擎：改剧本（film/stories/ep01_first60.json）→ 校验/编译 → 重出音效
node film\engine\make.mjs --check          # 只校验
node film\engine\make.mjs                  # 写 timeline.js + out/compiled/sfx_events.json
node film\engine\test.mjs                  # 回归测试
python film\tools\audio.py                 # 读 sfx_events.json → out/sfx.wav

# 截单帧（验收界面改动）
node film\tools\shot.mjs --times 17.95,33.3,53.8

# 只渲染某一段（帧号 = 秒 × 25）：例如 32.5s–34.5s
node film\tools\render.mjs --from 812 --to 863 --out film/out/clip.mp4 --no-audio

# 整片重渲（4 路并行）
node film\tools\render_parallel.mjs

# 重新合成音效轨
python film\tools\audio.py

# 只换音轨、不重渲画面（音效改动时最快）
film\tools\bin\ffmpeg.exe -y -i film\out\样片_离线十年_60s.mp4 -i film\out\sfx.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart film\out\_remux.mp4
Move-Item film\out\_remux.mp4 film\out\样片_离线十年_60s.mp4 -Force
```

（当前 ffmpeg 版本：ffmpeg-static 5.3.0；编码参数：libx264、crf 16、preset medium、yuv420p、25fps、1920×1080、AAC 192k、+faststart。）

## 四、timeline.js 字段速查（编译产物，app.js 读的就是它）

> 不要手改 `site/js/timeline.js`；改 `film/stories/ep01_first60.json` 里的 beat，然后重跑 `node film/engine/make.mjs`。两边的对应关系、动作词表见 `engine/README.md`。

| 字段 | 形状 | 作用 |
| --- | --- | --- |
| `fps` / `duration` | 25 / 60 | 帧率、时长（秒） |
| `subs` | `[t0, t1, '文本']` | 底部字幕；0.14s 淡入淡出 |
| `typing` | `[target, start, iv, text]` 或 `[…, text, times[]]` | 直接打字（不经过候选）；`target`：`qq`（现代 QQ 输入框）/ `gpt`；第 5 元素 `times` 是逐键绝对时间表（**长句已用**，2026-12-18 放慢后的 v2：逗号后停 0.30s，其余 90–140ms 浮动） |
| `eraseQQ1` / `send1` / `send2` / `qqSend2` | 7.30 / 11.65 / 20.28 / 33.95 | 退格清空、三次发送（回车）时刻（v2 修订后） |
| `ime` | 对象数组 | 输入法：`scheme`（`sogou` 现代 / `legacy` XP）、`target`、`start`、`iv`、`pinyin`、`groups`、`showAt`（候选出现）、`selectAt`（选词上屏）、`candidates`、`commit`、`tail`（选词后标点）、`end`（发送清空；legacy 无 end → 留在输入框） |
| `imeLegacyStateOn` | 53.00 | XP 输入法状态条出现时刻 |
| `reply1Start/reply1`、`reply2Start/reply2` | `[{t0,t1,text}]` | ChatGPT 流式回答的段落流；`think2b=[24.45,26.41]` 是中途“正在思考”停顿 |
| `chenOnline` / `msg1` / `typingInd1/2` | 5.60 / 6.40 / … | 陈屿头像点亮（在线）、第一条消息、对方正在输入…的区间 |
| `xpMsgs` | `[出现时刻, 谁, 时间戳, 文本]` | 2009 QQ 聊天记录逐条出现 |
| `T` | 单时刻字典 | toastIn 2.60、toastClick 4.90、qqOpen 4.95、gptOpen 8.05、gptClick 8.85、qqBackClick 32.20、glitch 35.00、flashWhite 35.85、black 36.22、xpOn 36.50、xpFull 37.00、panelIn 37.60、chatIn 38.10、fadeOut 58.90、fadeUntil 59.85 |
| `mouse` | `[t, x, y]` 关键帧 | easeInOut 插值；不在关键帧时静止 |
| `clicks` | `[4.90, 6.85, 8.05, 8.85, 32.20, 32.80]` | 鼠标点击时刻（音效事件由编译器同步生成） |

样例（输入法，搜狗「陈屿」段）：

```js
{ scheme:'sogou', target:'qq', start:33.00, iv:0.11, pinyin:'chenyu',
  groups:['chen','yu'], showAt:33.34, selectAt:33.72,
  candidates:['陈屿','沈昱','尘雨','沉鱼','晨雨','沈瑜','陈宇','辰宇','晨宇'],
  commit:'陈屿', tail:{at:33.82,text:'？'}, end:33.95 }
```

## 四·五、镜头 camera（缩放 / 平移 / 聚焦，2026-12-18 新增）

- `TL.camera` = 关键帧数组 `[{at, zoom, focus}]`（`story.camera` 编译而来；空 = 1 倍广角）。`app.js` 在每一帧的 `__setTime(t)` 最后一步：把 `#camera` 的 transform 先重置 → 用 `getBoundingClientRect` 量出 focus 锚点的中心 → 按 `screen = translate(tx,ty) scale(z)` 计算（把焦点放到画面中心，再把 tx/ty 夹在 `[1920−1920z,0] × [1080−1080z,0]` 防露黑）→ 写回 transform。
- 关键帧之间 `easeInOut` 插值（zoom 与焦点位置一起过渡）；**想停住看一会儿，就写两个相同的 `{zoom, focus}` 关键帧**；推近时机：打字开始前 0.5–0.7s，拉回：打完/发完后约 1s。
- 焦点锚点名（`app.js` 的 `CAM_ANCHORS`）：`center`、`toast`、`gpt.window`、`gpt.compose`、`gpt.input`、`gpt.thread`、`qq.window`、`qq.compose`、`qq.input`、`qq.messages`、`xp.chat`、`xp.chatlog`、`xp.chatinput`、`xp.panel`、`ime.modern`、`ime.legacy`。锚点隐藏时自动退回 `center`。
- **镜头外的层**：`#subtitle`（字幕）、`#fx-flash`（闪白）、`#blackout`（黑场）、`#fx-scan/#fx-noise` 不随镜头动；`#cursor` 在 `#camera` 里，随镜头一起放大。
- 样片当前 20 个关键帧（`film/stories/ep01_first60.json → camera`，v2 修订后）：8.25–8.85 推近 GPT 输入框 1.5×（8.95 起长句打字）→ 11.75–12.55 拉回；18.35–18.85 推近 1.6×（18.80 搜狗「离线消息」）→ 20.35–20.95 拉回；32.35–32.90 推近 QQ 输入区 1.5×（33.0 打字）→ 34.15–34.75 拉回（35.0 故障转场保持广角）；40.1–40.8 轻推 1.22× 到 QQ2009 聊天记录 → 52.4–53.0 推近输入区 1.6×（老输入法「别去」）→ 54.6–55.35 拉回广角收尾。
- 校验：`camera` 的 `at` 递增、`zoom` 0.8–3、`focus` 必须在白名单里。

## 五、音效系统（audio.py）

- 采样率 48kHz、16-bit、立体声，时长 60.0s，输出 `out/sfx.wav`（**不含 BGM、没有旁白**）。
- **键盘**：`assets_audio_src/user_keys/k_00..k_69.wav`（来自主人提供的 `user_typing.mp3`，`make_sample_banks.py` 以 5ms RMS 包络切出 70 个单键，保留原录音的轻重起伏；按“峰值×时长”取最强 5 个作空格/回车/退格，其余轮换为字母键）。`add_key_sample(t, gain, kind, rng)`。
- **鼠标**：`assets_audio_src/mouse_keys/m_00..m_13.wav`（CC0 cap mouse.opus；每个 = down 按下 + up 回弹，按原录音 40–70ms 的时隙拼起来，回弹约 70% 音量）。`add_mouse_sample(t, gain, rng)`。样片 6 次点击用到的样本：m_03、m_08、m_00、m_02、m_07、m_04。
- **合成音效**：QQ 提示音（two-tone）、上线提示、故障噪声/低频 hum/thump（34.50–36.40）、类 XP 开机上行和弦（36.00）、心跳（53.30 起渐入）、AI 流式轻响。函数：`make_qq`、`make_glitch`、`make_boot`、`make_heartbeat`。
- **音效事件表**：由 `film/engine/make.mjs` 从剧本编译到 `out/compiled/sfx_events.json`（**115 条**：key 97 / mouse 6 / qq_msg 8 / …；**AI 流式轻响 ai_tick 已取消**）。`audio.py` 只遍历这张表，键位/时间不再手抄；同一剧本 → 同一 `sfx.wav`。事件抽取顺序见 `engine/README.md`。当前 60 秒样片（v2）对应的时间（**v3 已改为逐词输入法、时间又整体平移，下表仅作历史记录，以 story JSON 为准**）：
  - 直接打字：`？` 7.00；长句 22 字（8.950 … 11.450，逗号后 0.30s、其余 0.09–0.14s）；退格 7.30；回车 11.65 / 20.28 / 33.95。
  - 搜狗 IME：`lixianxiaoxi` 12 字母 18.80 起 ×0.085 → 空格 19.98 → `？` 20.07 → 发送 20.28；`chenyu` 6 字母 33.00 起 ×0.11 → 空格 33.72 → `？` 33.82 → 发送 33.95。
  - XP 老式 IME：`bie` 53.00/53.16/53.32 → 空格 53.72；`qu` 53.84/54.00 → 空格 54.35。
  - 鼠标点击：4.90、6.85、8.05、8.85、32.20、32.80。
- 改剧本后的流程：`node film/engine/make.mjs` → `python film/tools/audio.py` → 画面没变就 ffmpeg remux 换音轨，画面变了再 `render_parallel.mjs`。

## 六、素材与来源

- `w11_wallpaper.jpg` ← `references/win11React/public/img/wallpaper/ThemeD/img0.jpg`（浅色 bloom）。
- `xp_bliss.png` / `xp_start.png` / `xp_quick.png` / `xp_tray.png` / `xp_task_qq.png` ← 参考视频 25.0s 帧（经 `build_xp_wall.py` 克隆修补字幕/日期条/多余图标；托盘时间重绘为 19:47）。参考帧副本在 `references/ref_frames/extracted/`（t010/t025/t035.png）。
- `w11/*.png` ← 参考帧 10.0s 抠图（`extract_assets.py`）。`chenyu.svg` 手绘 SVG。
- 音频来源/授权详见 `assets_audio_src/SOURCES.md`：键盘=主人录音；鼠标=CC0（Freesound ApeinCave #855467，经 cap 仓库）；其余自合成。

## 七、已知问题 / 技术债

1. **模板还没 props 化**：`site/index.html` 里的界面文案（QQ 会话列表、ChatGPT 侧栏/用户气泡、XP 图标、输入法候选词是 JS 数据驱动的有；聊天消息里的文字有的仍是静态）仍写死；剧本里改了 `title/cast` 或消息文字，画面上的对应静态字不会跟着变。引擎目前只驱动"时间轴 + 音效事件"，**文字/模板的 props 驱动是下一步**（见 `engine/README.md` 边界）。
2. **长句打字目前是“直接出中文”**（不走输入法候选）；只有短词段（离线消息/陈屿/别去）演示了输入法。若要“打错字再退格重打”的剧情：在 `typing`/`ime` 的时间表里加退格事件并同步画面文本逻辑。
3. **鼠标坐标是写死的像素**（剧本顶层的 `cursor` 关键帧），界面布局一挪就要重调；`click.target` 目前只决定 T 字段与音效、不负责移动鼠标。下一步做锚点寻址。
4. **渲染速度**：单路 ~0.3s/帧（1500 帧 468 秒）；4 路并行 148 秒。可再优化：JPEG 中间帧 / 去掉每帧 rAF 等待 / 只重渲变化段。
5. **字体依赖本机**：Microsoft YaHei / SimSun / Tahoma（Windows）。换系统/机器需确认字体。
6. **全片只做了 0:00–1:00 样片**；1:00–7:15（第四幕～第十一幕 + 片尾）未制作；照片类素材（IMG_0612.JPG、XP 图片查看器、30 岁陈屿）、ToDesk、KOOK 未做。
7. **BGM 未合入**（主人负责）；`out/sfx.wav` 可单独用。
8. `film/` 目前是 git untracked（旧工程在 `legacy/` 里，仓库历史仍可追）。

## 八、下一步（待主人吩咐）

- 按完整剧本 v1.0 继续拍 1:00–7:15（第四幕～第十一幕 + 片尾，需先定素材：IMG_0612.JPG、XP 图片查看器、30 岁陈屿照片等）；
- 新场景模板：XP 图片查看器、ToDesk 风远程窗口（内嵌 guest XP 桌面：同 DOM + transform scale + 锚点寻址）、KOOK 客户端（模板注册制）；
- 引擎 MVP 已做：剧本 JSON → 校验 → timeline + sfx 事件（`engine/`）。下一步：模板 props 化 + 模板注册 + 锚点寻址 + 新界面模板（图片查看器、浏览器、群聊…）+ 给豆包的校验-修复回路；目标：让豆包这类弱模型只写「动作清单 + 台词」也能出片。
