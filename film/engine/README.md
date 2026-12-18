# film/engine/ — 剧本引擎（MVP）

> 2026-12-18 落地。目标：把「剧本 JSON（动作清单）」经校验、编译，产出画面时间轴与音效事件表，交给现有渲染管线出片。

## 一句话

```
film/stories/ep01_first60.json   （人 / AI 写的动作清单）
        │  validateStory()        错误/警告用中文，指出第几条 beat、怎么改
        ▼
    compileStory()
        ├─▶ film/site/js/timeline.js            （app.js 读它：window.__setTime(t) 纯函数投影）
        └─▶ film/out/compiled/sfx_events.json   （tools/audio.py 读它：合成 out/sfx.wav）
```

## 现在的状态（MVP 已跑通）

- 已把**已拍 60 秒样片**从旧手写 `timeline.js` 反向抽成 `film/stories/ep01_first60.json`（52 个 beat）。
- `make.mjs` 编译出的 timeline 与旧手写版**逐字段相等**（唯一新增 `T.fadeUntil`）。
- sfx 事件 **115 条**（key 97 / mouse 6 / qq_msg 8 / qq_online 1 / glitch 1 / boot 1 / heartbeat 1）；`audio.py` 从事件表重合成 `out/sfx.wav`。2026-12-18 按主人反馈修订后：**AI 流式轻响取消（不再生成 ai_tick）**、打字放慢、旁白 15→4 条。
- 渲染器未改；`app.js` 只把黑场结束时间从写死的 `59.85` 改为读 `T.fadeUntil`。
- 冒烟：`shot.mjs --times 17.95,33.3` 截出来的两帧与编译前完全一致（文件字节数相同）。
- 回归测试：`node film/engine/test.mjs` → **17 项全过**。
- **引擎 v0.4（2026-12-19 晚）**：① **props 全量化**：89 个键 / 89 个 `data-prop` 节点（桌面图标/天气、现代 QQ 全部会话、ChatGPT 全部侧栏条目 + placeholder/thinking/thought、QQ2009 全部好友/分组/按钮/工具条、聊天窗工具条等）；② **模板注册表** `templates.mjs`：9 个模板组件（win11.desktop/toast/qq/gpt、xp.desktop/qq-panel/qq-chat、ime.modern/ime.legacy）+ `PROP_DEFAULTS` + `ANCHOR_NAMES` + `CLICK_POINTS`；校验器对未登记 props 键发警告，测试校验注册表与 app.js 同步；③ **自动鼠标寻址**：剧本省略 `cursor` → `autoCursor=true` + `clickTargets`；`app.js` 的 `autoMouseAt` 按 `click.target` → `CLICK_POINTS` 自动走位（起点 `cursorStart`，提前 0.5–0.9s easeInOut 到位）；④ GPT 流式稍快（reply1 16.70–20.30、reply2 23.93–30.28、think 26.13–27.58）；打字再放慢（iv .085，8.95→15.60，后续顺延；回复段压缩保持 60s）。
- **引擎 v1.14（A1 续）**：`world_switch` 数组化 —— `TL.worldSwitches` 每条 `{at, to, fx}`，`to` 可为 `xp`（切到 XP）或 `w11`（切回现代），可多次来回切换（不再限制 1 次）；`app.js` 按数组逐条渲染故障抖动 / 闪白 / 黑场 / 淡出，当前世界取最后一条 `at ≤ t` 的切换；旧 `T.glitch/flashWhite/black/xpOn/xpFull` 只保留第一次切换的值作兼容。测试 24 项。
- **引擎 v1.15（A1 续）**：**现代 QQ 通用消息流** —— 编译产出 `TL.qqMsgs`（`{at, self, from, text}`）：`msg(chat:"qq")` 进来一条（`from` 是 `cast.bei.qqName/name` 即自己 → `self:true`、不出提示音，否则配 `qq_msg` 音效）；`send(qq)` 把编译器模拟的输入框草稿（`type` / `ime` 上屏，`eraseAt` / `ime.end` 清空）发成一条 `self:true` 气泡。`app.js` 用这份数据渲染气泡列表与左侧会话预览（`typing_indicator` 插在最近一条对方消息之后），模板删除写死的 `#qqm-msg1` / `#qqm-msg2` 两块；`TL.msg1` / `TL.qqSend2` 仅保留兼容。被数据取代的 `qq.firstMsg` / `qq.reply` 两个 props 移除（89→87）。测试 26 项。
- **引擎 v1.16（B2 余项）**：新增 `engine/domlint.mjs` 的 `lintTemplateDom(story, html)`（`make.mjs` 模板体检在 `buildStage()` 之后调用；纯函数可单测）：① 未登记 `data-prop` 报错；② **未使用 props 告警** —— 模板侧（`PROP_DEFAULTS` 里有但 HTML 无 `data-prop` 节点且不在 `JS_PROP_KEYS`）、注册表侧（键不属于任何模板也不在 `JS_PROP_KEYS`）、剧本侧（`story.props` 设置了但 HTML 无节点、JS 也不消费）；③ **孤立锚点告警** —— `ANCHOR_SELECTORS` / `CLICK_ANCHOR_SELECTORS` 的节点在装配后 HTML 找不到、`CLICK_ANCHORS` 映射没有 selector、HTML 里 `data-anchor` 未在 `CLICK_ANCHOR_SELECTORS` 登记、`camera.focus` / `click.target` 引用到没有 DOM 节点的锚点；④ 模板 selector 找不到。测试 31 项。
- **引擎 v1.17（C3 收尾）**：`audio.py` 的 `make_glitch / make_boot / make_heartbeat` 参数化 —— 编译器把参数写进 `sfx_events.json`：`glitch` 带 `dur / whiteAt / blackAt / switchAt`（包络关键点与白闪光「嘣」跟随该段 `world_switch.fx`，`dur = fullAt − glitchAt`）；`boot` 带 `dur`（默认 3.6s，可由 `world_switch.bootDur` 覆盖）；`heartbeat` 带 `dur / beats / interval / fadeFrom`（默认 6.0s / 6 下 / 0.95s / 0.25，可由对应 beat 字段覆盖）。`audio.py` 收进 `main()`（import 不再合成/写盘）；旧参数下三个函数与旧硬写公式逐样本一致。已用 `make --audio` 重合成 `out/sfx.wav`（未重渲画面，diff 只在 36.50–37.00s 的 glitch 尾音）。测试 35 项。
- **引擎 v1.18（S1 通用化）**：`validateCompiled` 改为**按需结构体检**（检查数组/时间/事件形状自洽，不再要求 ep01 的固定 `T.*` 清单与旧 `eraseQQ1/send1/qqSend2/msg1`）；这样「只有 subtitle + fade」的最小新故事也能过 `make --check`（fixture：`engine/tests/fixtures/minimal_story.json`）。同时解除 `gpt_reply`、`typing_indicator` 的 ≤2 限制：`TL.gptReplies` / `TL.typingIndicators` 可任意条，旧字段 `reply1/reply2`、`typingInd1/typingInd2` 只保留前两段。测试 38 项。
- **引擎 v1.19（S2 音轨通用化）**：`sfx.meta` 新增 `fadeOut / fadeUntil`；`audio.py` 的 WAV 长度由 `meta.duration` 决定（不再写死 60s），`fadeOut→fadeUntil` 做全片主音量淡出。支持 `--events <json> --out <wav>` 自定义输入/输出；新增事件 `ambient`（程序合成 `wind / rain / hiss` 环境声，`dur/flavor/fadeIn/fadeOut/gain`）与 `bgm / voice / clip`（外部音频，`src` 相对 `film/`，用 `film/tools/bin/ffmpeg.exe` 解码任意格式；`fadeIn/fadeOut/loop/dur/gain`）。`test.mjs` 增加 ep01 音频 golden：重合成 `sfx.wav` 的 sha256 对照 `engine/tests/expected_sfx_sha256.txt`。测试 42 项。
- **引擎 v1.20（S3 现代 QQ 增强）**：`TL.qqMsgs` 条目新增 `chat`（会话）与可选 `kind / src / dur / avatar`：`kind` 支持 `text`（默认）/ `image`（需 `src`，可带图片说明 `text`）/ `voice`（需 `dur` 秒）/ `system`（居中提示，无头像不出声）；`avatar` 可为 `chen`、图片路径（相对 `site`）或文本首字，`from==="陈屿"` 且未指定时沿用旧头像。新增动作 `qq_chat`（`{act:"qq_chat", at, chat}`）切换当前会话 → `TL.qqChatSwitches`；`TL.qqDefaultChat` 默认会话取 `story.qq.activeChat > props["qq.contact"] > cast.chen.qqName > "陈屿"`；各会话草稿分开模拟；`typingIndicators` 条目第三项为会话名（`[at, until, chat]`），只有当前会话匹配时才显示，system/自己消息不出提示音；左侧会话 active 与当前会话预览随切换更新。测试 44 项。
- **引擎 v1.21（S4 清理与体检补强）**：① **死 props 清理**：`qq.s2..s5.name/time/prev`（12）+ `xp.friend1..9`（9）共 21 个键被 `story.lists`（`qq.sessions` / `xp.friends`）的 `applyData()` innerHTML 覆盖而从不生效，已从 `PROP_DEFAULTS` / `TEMPLATES` / `ep01.props` / 模板片段的 `data-prop` 属性中移除（静态默认文字保留，无 lists 时照常显示）；props 87→66，data-prop 84→63。② **domlint 补强**（`domlint.mjs`，`make.mjs` 传入各模板片段）：模板归属校验（`TEMPLATES[id].props` ↔ `<id>.html` 的 `data-prop`，`JS_PROP_KEYS` 豁免）、重复 `id` 告警、锚点/模板 selector 多命中告警（`countSelector`）。③ **运行时锚点审计** `engine/dom_audit.mjs`（接入 CI）：Edge headless 读 `window.__auditAnchors()`，按 1/fps 采样整个 duration，报告缺失/零尺寸锚点；`app.js` 对启动时隐藏的锚点（IME 候选条等）做懒测量（可见后补进 `ANCHOR_POINTS`）。测试 48 项。CI 现多一步运行时锚点体检。
- **引擎 v1.22（S5 镜头能力）**：`camera.focus` 不再限于内置锚点：新增 `"px:x,y"` / `{x,y}` 像素坐标（0–1920 × 0–1080）与任意 CSS 选择器（`#id`、`.class`、`[attr]`…，每帧在 `camera.transform='none'` 后实时量、隐藏/0 尺寸退回 center）；camera 关键帧新增可选 `blur`（0–24 像素，景深模糊，easeInOut 插值后作用于 `#camera` 的 CSS `filter: blur()`，不糊字幕/闪白/黑场，0 不写内联 filter）；`world_switch` 新增可选 `crossfade`（秒）：`at → at+crossfade` 内新旧世界叠化（XP 层透明度 0→1 或 1→0，光标随旧世界渐隐），结束后清除内联 opacity。测试 50 项。
- **引擎 v1.23（S6 新模板 + 通用窗口）**：① **通用窗口机制**：`TL.appEvents`（`{at, app, open}`）驱动任意 `[data-app]` 模板根元素显隐（淡入 0.25s）；新增 `open` 的 7 个 app 与 `close` 动作；`window_drag` 支持 `app.<模板id>`；新模板也注册了 `app.<id>` 相机锚点与 9 个通用点击锚点（`image_viewer.prev/next`、`qq_history.close`、`browser.tab1`、`qq_group.send`、`notepad.close`、`video_player.play`、`gallery.prev/next`，点击只出鼠标声+进 `TL.clicks`）。② **7 个新模板**（`film/templates/*.html` + `film/site/css/apps.css`，共 7+9=16 个模板 / 92 props / 90 data-prop）：`image_viewer`（XP 图片查看器）、`qq_history`（QQ2009 消息管理器）、`browser`（Win11 浏览器）、`qq_group`（QQ2009 群聊天）、`notepad`（XP 记事本）、`video_player`（Win11 播放器）、`gallery`（Win11 相册网页）；前 4 个在 XP 世界、后 3 个在 Win11 世界（需先 `world_switch` 到对应世界才看得到）。模板正文是**程序合成的占位界面/示意图**（没有真实 IMG_0612.JPG 等素材），文字可用 props 覆盖。测试 53 项。
- **引擎 v1.24（S7 展示故事视觉基准 + null 守卫）**：新增 `film/stories/showcase_engine.json`（33 beats / 26s，演示多会话 QQ、群聊、图片/语音/system 消息、blur、选择器焦点、crossfade、7 个新模板的 open/close）与 `engine/ci_showcase.mjs`：临时把 showcase 编译成 `site/js/timeline.js`（finally 恢复 ep01 timeline），用 shot 截 11 帧对照 `engine/golden_showcase/`，接入 `ci.mjs` 作为第 5 步。顺手修了 app.js 的 null 守卫：新故事没写 `open gpt/qq2009` 时 `T.gptOpen/T.panelIn/T.chatIn` 为 null，旧代码 `t >= null` 为真会从 0 秒显示 GPT/QQ2009 窗口；`fadeOut` 为 null 时黑场会从 0 渐黑——现在 null 一律视为「从未发生/无淡出」。测试 53 项（CI 现额外跑 11 帧展示故事视觉回归）。
- **2026-12-18 样片 v2 修订（按主人反馈）**：放慢打字（长句 8.95→11.45、搜狗字母 ×0.085/×0.11、老输入法 ×0.16）→ 后续时间整体重排；字幕 15→4 条；取消 AI 流式轻响；占位符「询问任何问题」只在未聚焦时显示、聚焦/有字后消失；QQ toast 重做为现代 QQ 提示框 · 浅色主题（左上小 logo+QQ、右上 … ✕、下方圆头像+昵称+内容）；XP 任务栏按钮顶部不再悬空、颜色变浅。回归测试 10 项全过。
- **2026-12-19 引擎 v0.3（props 化）**：`story.props`（13 个键）→ `TL.props`；模板里 18 个文本节点加了 `data-prop="key"`，`app.js` 启动时 `applyProps()` 用 props 覆盖文字（`window.__applyProps()` 可手动重绑）。实测把 `props["toast.title"]` 改成「测试·陈屿」、`props["qq.contact"]` 改成「测试联系人」后，通知标题与现代 QQ 联系人名同步变化（见 `out/previews/props测试_改toast标题.png`）。另外：`subtitle` 的 `until` 现在可省略 → 编译器按字数自动估时长（每字 0.17s，夹在 1.4–4.2s；`dur` 优先）。测试 13 项全过。
- **引擎 v1.4–v1.6（Max 轮）**：C1 锚点启动时实测 DOM（ANCHOR_POINTS / REG.clickAnchors）；gptSends/gptReplies/gptThinks/userTexts/typingIndicators 通用数组；meta.theme 切 dark/light；windows + window_drag；模板必需 props 契约；字幕重叠/阅读速度/事件超 duration lint；TL.selfXpName；可选模板装配；autoSchedule：type.times 相对偏移、beat focus 自动镜头、overlap 重叠；测试 21 项、CI 8/8。
- **引擎 v1.1（2026-12-19）**：① **自动排时间 `autoSchedule`（flow 模式）**：`story.autoSchedule=true` 后 beat 可省略 `at`，编译器按「上一 beat 结束 + gap」顺序排程；自动派生 `subtitle.until`（按字数）、`ime.showAt/selectAt/tail.at/end`、`gpt_reply.segs`（可写字符串或 `{text,dur}`）、`gpt_think/typing_indicator.until`、`world_switch.fx`、`fade.until`；`meta.duration:"auto"` 自动向上取整。当前 ep01 仍是显式 `at`（精确控制）；`autoSchedule` 为可选模式。② **列表/图片 props**：`story.lists = { "qq.sessions":[…], "xp.friends":[…] }` → `TL.lists`，`app.js applyData()` 渲染 `#qqm-sessions-extra` / `#qqp-friends`（不再写死在模板里）；`story.images = { "toast.avatar", "win11.wall", "xp.wall" }` → `[data-image]` 节点（`<img>` 改 src，其它改 backgroundImage）。测试 **20 项全过**。
- **引擎 v1.0 收尾（2026-12-19）**：**模板组件化落地** —— `film/templates/stage.html`（壳）+ 9 个模板片段 `film/templates/<id>.html`（win11.desktop / win11.toast / win11.qq / win11.gpt / xp.desktop / xp.qq-panel / xp.qq-chat / ime.modern / ime.legacy），`engine/build_stage.mjs` 按 `{{id}}` 占位符装配 → `film/site/index.html`（自动生成，别手改；改界面去改 `film/templates/*.html`）。`make.mjs` 先装配再体检：占位符没有注册/模板缺失 → 报错。**自动校验-修复回路** —— `node film/engine/loop.mjs --story <剧本> [--max N]`：调 `make --json` → 失败时写 `out/compiled/feedback.json` + `feedback.md`（逐条带 beats 定位）→ 若设置环境变量 `FIXER_CMD`（支持 `{story}` `{report}` 占位符，另有 STORY_FILE / FEEDBACK_JSON / FEEDBACK_MD）则自动调修复器再校验；通过后自动编译并清理 feedback。
- **引擎 v0.5（2026-12-19）**：**单一来源** —— `templates.mjs` 的 `ANCHOR_SELECTORS` / `CLICK_POINTS` / `PROP_DEFAULTS` 由 `make.mjs` 生成 `site/js/registry.js`（`window.REG = {anchors, clickPoints, props}`），`app.js` 与 `validate.mjs` 都从注册表取（不再各处手抄）；`make` 新增**模板体检**：HTML 里的 `data-prop` 未登记 → 报错，`templates.mjs` 的 selector 在 HTML 找不到 / 登记了但没节点 → 警告；新增 `--json` 模式输出机器可读报告（`{ok, story, errors, warnings, info}`）——给豆包 / 自动校验-修复回路用。
- **2026-12-19 v3 修订**：GPT 长句不再直接打中文——改成搜狗**逐词输入法**（10 个词 = 10 个 `ime` beat，拼音→候选→选词→下一个词；音效事件 115 条）；用户气泡文本由编译器派生为 `TL.userText1/2`，`gptThreadHTML` 改读它。QQ2009 聊天：自己昵称/时间绿色、别人蓝色（`qqc-meta.self`）；XP 任务栏快捷启动与窗口按钮之间加竖向分隔线；主面板/聊天窗向 QQ2008 参考界面靠拢（左栏图标、QQ好友条、无签名、蓝渐变标题）。
- **镜头（camera）已支持**（2026-12-18 晚）：`story.camera` 关键帧 `{at, zoom, focus}` → `TL.camera`；`app.js` 按关键帧做 easeInOut 插值，自动测量 `focus` 锚点的位置并把该点移向画面中心（带边界夹取，不会露黑）；`#camera` 包住两个世界与光标，字幕/闪白/黑场在镜头外保持不动。样片已加 20 个镜头关键帧（打字/输入法时推近到 1.5–1.6×）。

## 文件

| 文件 | 作用 |
| --- | --- |
| `make.mjs` | 入口：校验 → 编译 → 写 `site/js/timeline.js` + `out/compiled/sfx_events.json`。选项：`--story <路径>`、`--check`（只校验）、`--out-timeline`、`--out-sfx` |
| `validate.mjs` | `validateStory(story)` 校验（词表/字段/时间/长度）；`validateCompiled(tl)` 编译产后体检（缺字段 → 报缺哪个动作） |
| `compile.mjs` | `compileStory(story)` → `{ timeline, sfx }`；`timeline` 形状 = 旧 `window.TL`；`sfx.events` = 音效事件表 |
| `test.mjs` | 回归测试（样例通过、与旧时间轴深度相等、产物构成、坏剧本被拦截） |
| `tests/expected_ep01_first60.json` | 旧手写时间轴快照（回归基准，不含旧 `sfx` 字段） |
| `../stories/ep01_first60.json` | 60 秒样片的**剧本源**（以后改字幕/台词/时间改这里，不再手改 timeline.js） |

## 用法（在 `桌面故事/` 目录下）

```powershell
node film\engine\make.mjs                    # 编译默认剧本 → site/js/timeline.js + out/compiled/sfx_events.json
node film\engine\make.mjs --check            # 只校验、不写文件
node film\engine\make.mjs --story film\stories\xxx.json
node film\engine\test.mjs                    # 回归测试

python film\tools\audio.py                   # 从 out/compiled/sfx_events.json 重合成 out/sfx.wav（画面没变时 remux 即可）
node film\tools\shot.mjs --times 33.3        # 单帧验收
node film\tools\render_parallel.mjs          # 整片重渲（约 150 秒）
```

> `film/site/js/timeline.js` 现在是**编译产物**（文件头写着 AUTO-GENERATED），别再手改；改 `film/stories/ep01_first60.json` 然后重跑 `make.mjs`。

## 剧本 JSON 结构

```json
{
  "meta": { "id": "ep01_first60", "title": "…", "fps": 25, "duration": 60 },
  "cast": { "bei": {"name":"顾北"}, "chen": {"name":"陈屿"} },
  "cursor": [[0, 1240, 600], [2.3, 1240, 600], …],   // 鼠标关键帧 [t, x, y]
  "beats": [ { "act": "subtitle", "at": 0.5, "until": 3.0, "text": "…" }, … ]
}
```

`beats` 按 `at`（秒）升序执行/编译；同一时刻保持书写顺序。`cast`、`meta.title` 目前只做登记（界面文案还没 props 化）。

## 动作词表（beat.act）

| act | 关键字段 | 作用 → 编译到 |
| --- | --- | --- |
| `subtitle` | `at, until, text` | 底部字幕 → `TL.subs` |
| `type` | `target: qq\|gpt, at, iv, text, times?, eraseAt?` | 直接打字（不经过输入法）→ `TL.typing`；按 `iv` 或 `times` 逐键出真实键盘音效；`eraseAt` → `TL.eraseQQ1` + 退格声 |
| `send` | `target: gpt\|qq, at` | 回车发送出回车声。gpt：第 1/2 次 → `send1/send2`，并进 `TL.gptSends`；qq：把此刻输入框里已上屏的草稿（`type`/`ime`）作为一条 `self:true` 消息推进 `TL.qqMsgs`（空草稿不发气泡），旧字段 `TL.qqSend2` 仍记录最后一次发送时刻 |
| `ime` | `scheme: sogou\|legacy, target: gpt\|qq\|xpqq, at, iv, pinyin, groups, showAt, selectAt, candidates, commit, tail?, end?` | 输入法：拼音 → 候选 → 空格选词上屏 → `TL.ime`；自动出每个字母 + 空格/标点的键声（legacy 的状态条时刻自动取最早 legacy start） |
| `gpt_reply` | `at, segs: [{t0,t1,text}]` | ChatGPT 流式回复第 1/2 段 → `reply1Start/reply1`、`reply2Start/reply2`；自动生成流式轻响 |
| `gpt_think` | `at, until` | 中途「正在思考…」停顿 → `TL.think2b` |
| `toast` | `at, title, body` | QQ 通知 → `TL.toasts`（多条按时间逐条显示，每条最多 4s 或点击提前关）+ QQ 提示音；旧 `T.toastIn` 记第一条时刻 |
| `online` | `at, who, online?` | 好友上线（`online:false` 表示下线）→ `TL.onlineEvents` + 提示音；旧 `T.chenOnline` 记第一次上线 |
| `msg` | `chat: qq\|qq2009, at, from, text, time?, kind?, src?, dur?, avatar?, session?` | `chat:"qq"` → `TL.qqMsgs` 一条 `{at, self, from, text, chat}`；可选 `kind: text\|image\|voice\|system`、图片 `src`、语音 `dur`（秒）、`avatar`（`chen`/图片路径/首字文本）、`session`（会话名，缺省=当前会话）；`from` 等于自己名字 → `self:true`；`system` 与自己消息不出提示音，其它对方消息配 QQ 提示音；旧 `TL.msg1` 仍记最后一次来消息时刻。`chat:"qq2009"` → `TL.xpMsgs`（`time` 形如 `19:47:08`） |
| `typing_indicator` | `at, until, chat?` | 「对方正在输入…」→ `TL.typingIndicators` 每条 `[at, until]` 或 `[at, until, 会话名]`（旧字段 `typingInd1/2` 只留前两段）；现代 QQ 只在当前会话匹配时显示，位置在最近一条对方消息之后（system 之后、自己消息之前；还没有对方消息则排最前） |
| `qq_chat` | `at, chat` | 现代 QQ 切换当前会话（只影响窗口显示哪个会话的消息与输入框草稿；旧消息保留在各自会话）→ `TL.qqChatSwitches` 每条 `{at, chat}` |
| `click` | `at, target` | 鼠标点击：`toast`→`toastClick`；`qq.input`（第 1/2 次）→`qqClick/qqClick2`；`gpt.input`→`gptClick`；`taskbar.qq`→`qqBackClick`；`taskbar.gpt` 只出鼠标声；S6 起还可用 `image_viewer.prev/next`、`qq_history.close`、`browser.tab1`、`qq_group.send`、`notepad.close`、`video_player.play`、`gallery.prev/next`（通用锚点只出鼠标声）。每次点击进 `TL.clicks` + 鼠标点击音效 |
| `open` | `at, app` | 内置 `qq / gpt / qq2009 / qq2009.chat` → `T.qqOpen / gptOpen / panelIn / chatIn`；S6 新增 `image_viewer / qq_history / browser / qq_group / notepad / video_player / gallery` → `TL.appEvents` 一条 `{at, app, open:true}`（通用窗口显隐，淡入 0.25s） |
| `close` | `at, app` | 关闭 S6 通用窗口（app 取 7 个新模板 id）→ `TL.appEvents` 一条 `{at, app, open:false}`；内置 QQ/GPT 窗口不支持 close |
| `window_drag` | `at, until, target, dx, dy` | 拖动窗口位移 → `TL.windowMoves`；target 可取 `gpt.window / qq.window / xp.chat / xp.panel`，S6 起也可取 `app.<模板id>`（如 `app.browser`） |
| `world_switch` | `at, to: "xp"\|"w11", fx: {glitchAt, whiteAt, blackAt, fullAt}, bootDur?, crossfade?` | 世界切换（可多次）：`to: xp` 切到 XP，`to: w11` 切回现代 → `TL.worldSwitches` 数组每条 `{at, to, fx}`（有 `crossfade` 时带该字段）；`crossfade` 可选（秒）让新旧世界在 `at → at+crossfade` 叠化；每次配 glitch + 开机和弦（`bootDur` 可选，覆盖开机和弦时长，默认 3.6s）。旧 `T.xpOn/glitch/flashWhite/black/xpFull` 仅保留第一次切换的值作兼容 |
| `fade` | `at, until` | 结尾淡黑 → `T.fadeOut` / `T.fadeUntil` |
| `heartbeat` | `at, gain?, dur?, beats?, interval?, fadeFrom?` | 心跳音效事件 → sfx `kind: heartbeat`，参数随事件写入：默认 `gain 0.30 / dur 6.0s / beats 6 / interval 0.95s / fadeFrom 0.25`（音量从 fadeFrom 渐入到 1.0） |

顶层 `cursor`: 鼠标关键帧 `[t, x, y]`，直接写入 `TL.mouse`；目前**仍是手写像素坐标**。

## 音效事件表（`out/compiled/sfx_events.json`）

```json
{ "meta": { "fps": 25, "duration": 60, "title": "…" },
  "events": [
    { "kind": "key", "at": 7.0, "gain": 0.8, "pool": "letter", "tag": "type:qq" },
    { "kind": "mouse", "at": 4.9, "gain": 0.72, "tag": "click:toast" },
    { "kind": "qq_msg", "at": 2.6, "gain": 0.30, "tag": "toast" },
    … ] }
```

- `kind`: `key`（`pool`: `letter` 字母键 / `long` 空格·回车·退格）、`mouse`、`qq_msg`、`qq_online`、`ai_tick`（已取消，不再生成）、`glitch`（附 `dur / whiteAt / blackAt / switchAt`）、`boot`（附 `dur`）、`heartbeat`（附 `dur / beats / interval / fadeFrom`）。C3 起这三个音效的时长/相位/次数全部以事件字段为准，`audio.py` 不再写死样片的绝对时间。
- `audio.py` 只认这张表；随机样本轮换的 RNG 顺序由事件顺序固定（同一剧本 → 同一 `sfx.wav`）。键盘/鼠标的抽样顺序：direct keys → erase → enter → 搜狗 IME → 旧输入法字母 → 旧输入法选词 → 鼠标 → 其它。
- **S2 扩展**：`sfx.meta` 现在是 `{ fps, duration, title, fadeOut, fadeUntil }` —— `duration` 决定输出 WAV 长度（`48kHz × duration × 2ch × 2byte`），`fadeOut → fadeUntil` 是写在混音最后的主音量线性淡出。除上面合成的 kind 外，还认：
  - `ambient`：`{ kind:"ambient", at, dur, gain?, flavor?: "wind"|"rain"|"hiss", fadeIn?, fadeOut? }` 程序合成环境声；
  - `bgm` / `voice` / `clip`：`{ kind:"bgm", at, src:"assets_audio_src/bgm.wav", gain?, fadeIn?, fadeOut?, loop?, dur? }` 外部音频（wav/mp3/ogg 等由 ffmpeg 解码为 48k 单声道，`loop:true` 时循环铺满 `dur`）；`src` 相对 `film/`。
  - 这些新 kind 目前直接写进 `sfx_events.json`（或由编译器的 `otherEvents` 扩展）——还没有对应的 beat 动作。
- `python film/tools/audio.py [--events <sfx_events.json>] [--out <wav>]`；默认读 `film/out/compiled/sfx_events.json`、写 `film/out/sfx.wav`。
- 改画面时间后 `audio.py` 跑一遍；只改音效可用 ffmpeg `-c:v copy` 换音轨（见 `film/README.md`）。

## 镜头 camera（缩放 / 平移 / 聚焦 / 景深 / 叠化）

`story.camera` 是顶层数组（和 `cursor` 平级），元素 `{at, zoom, focus}`：

```json
"camera": [
  { "at": 0, "zoom": 1, "focus": "center" },
  { "at": 8.25, "zoom": 1, "focus": "center" },
  { "at": 8.85, "zoom": 1.5, "focus": "gpt.compose" },
  { "at": 11.75, "zoom": 1.5, "focus": "gpt.compose" },
  { "at": 12.55, "zoom": 1, "focus": "center" }
]
```

- 关键帧之间用 easeInOut 插值：`zoom` 在 0.8–3 之间（建议 1–2），`focus` 的**位置也参与插值**（从上一个锚点的位置平滑滑到下一个）。想“到点后停住”，就连续写两个一样的 `{zoom, focus}`（见样例）。
- `focus` 可用锚点（`app.js` 的 `CAM_ANCHORS`，校验器同步白名单）：
  `center`(960,540) / `toast` / `gpt.window` / `gpt.compose` / `gpt.input` / `gpt.thread` / `qq.window` / `qq.compose` / `qq.input` / `qq.messages` / `xp.chat` / `xp.chatlog` / `xp.chatinput` / `xp.panel` / `ime.modern` / `ime.legacy`。
  - **S5**：也可以写像素坐标 `"px:960,540"` 或对象 `{"x":960,"y":540}`（0–1920 / 0–1080），或任意 CSS 选择器字符串（`"#qq-modern"`、`".gpt-thread"`、`"[data-anchor=\"taskbar.qq\"]"`）。选择器焦点在每次 `__setTime` 里 `camera.style.transform='none'` 之后实时 `querySelector` 量取（含窗口显隐变化）；元素不存在/隐藏（0 尺寸）时退回 `center`。注册锚点名仍走启动时测量缓存（隐藏的 IME 锚点在可见后懒测量补入）。
- **blur（景深模糊，S5，可选 0–24 像素）**：关键帧 `{at, zoom, focus, blur}`，`blur` 与 zoom/focus 一起 easeInOut 插值；应用到 `#camera` 的 `filter: blur(Xpx)`（只糊世界+光标，字幕、闪白、黑场不受影响）。`blur` 为 0 或不写时不写内联 filter（样片像素不变）。
- **叠化（`world_switch.crossfade`，S5，可选秒数）**：在切换的 `at → at+crossfade` 期间，新世界淡入旧世界之上/之下：`#world-xp` 是上层——`w11→xp` 时 xp 的 opacity 0→1（w11 保持 1），`xp→w11` 时 xp 的 opacity 1→0（w11 垫底 1）；叠化期间光标随旧世界渐隐（w11→xp 时 1→0）；结束时清掉内联 opacity。`fx` 的抖动/闪白/黑场/淡出照常按时间走。
- 计算：`screen = translate(tx,ty) scale(z)`，让焦点 `(fx,fy)` 落向画面中心 `(960,540)`：`tx=960−z·fx`，`ty=540−z·fy`，并夹到画面边界 `tx∈[1920−1920z, 0]`、`ty∈[1080−1080z, 0]`（焦点靠边时优先不出黑边，焦点会被夹到可视范围边缘而不是居中）。
- 每次 `__setTime(t)` 最后一步：先 `camera.style.transform='none'` → 懒量隐藏锚点（IME 候选条等可见后补测）→ 计算 → 设 transform 与 filter。锚点找不到/宽度为 0 时退回 `center`。
- `#camera` 包着 `#world-w11`、`#world-xp` 和 `#cursor`；字幕 `#subtitle`、闪白 `#fx-flash`、黑场 `#blackout`、噪声 `#fx-scan/#fx-noise` 在镜头外，保持全屏不动。光标随镜头一起放大。
- 没有 `camera` 字段 → `TL.camera=[]` → 默认 1 倍广角（等价旧行为）。
- 样例镜头表（60s 样片，v2 修订后）：8.25→8.85 推近到 GPT 输入框 1.5×（8.95 开始打字）→ 11.75→12.55 拉回；18.35→18.85 推近 1.6×（18.80 搜狗拼音「离线消息」）→ 20.35→20.95 拉回；32.35→32.90 推近 QQ 输入区 1.5×（33.0 打字）→ 34.15→34.75 拉回（35.0 故障转场保持广角）；40.1→40.8 轻推 1.22× 到 QQ2009 聊天记录 → 52.4→53.0 推近到输入区 1.6×（53.0 老输入法）→ 54.6→55.35 拉回 → 广角收尾。

## 模板 props（data-prop 绑定）

`story.props` 是 `{ "key": "文字" }` 对象；`HTML` 里写 `<span data-prop="key">默认文字</span>`；`app.js` 启动时对每个 `[data-prop]` 用 `TL.props[key]` 覆盖 `textContent`。

完整名单 / 默认值 / 所属模板见 `engine/templates.mjs` 的 `PROP_DEFAULTS` 与 `TEMPLATES`（当前 **92 个键**，覆盖 16 个模板：桌面图标/天气、现代 QQ 全部会话、ChatGPT 侧栏与输入区、QQ2009 好友/分组/按钮/工具条、7 个 S6 新窗口等）；`make.mjs` 会把它们同步进 `site/js/registry.js`。另有 6 个键由 `app.js` 运行时写入，不要求有静态 `data-prop` 节点：`JS_PROP_KEYS = qq.online / qq.offline / qq.typing / gpt.placeholder / gpt.thinking / gpt.thought`。**会话列表 / 好友列表的名字不归 props 管**：`qq.s2..s5.*`、`xp.friend1..9` 已移除（v1.21），要改这些条目请改 `story.lists["qq.sessions"]` / `story.lists["xp.friends"]`（`applyData()` 会用 lists 重写列表容器，原来同名的静态 props 本就不生效）；不用 lists 时模板里的静态默认文字仍会显示。

已改由剧情数据驱动、不再走 props 的文案：

- **现代 QQ 消息气泡 + 左侧会话预览**：`TL.qqMsgs`（见下）。原来写死的 `qq.firstMsg` / `qq.reply` 两个 props 已移除（v1.15 时 87 键；v1.21 清理后 66 键）；预览显示当前会话最新一条已出现消息的 `text`，还没有消息时显示 `…`。
- ChatGPT 用户气泡 / 回复 / 思考：`type`/`ime` 上屏 + `gpt_reply` / `gpt_think`。
- QQ2009 聊天记录：`msg(chat:"qq2009")` → `TL.xpMsgs`。

`story.lists`（`qq.sessions` / `xp.friends`）与 `story.images`（`toast.avatar` / `win11.wall` / `xp.wall`）另行覆盖模板里的列表与图片资源。

## 现代 QQ 通用消息流（A1）

`TL.qqMsgs` 是数组，每条 `{ at, self, from, text }`（按 `at` 稳定排序）：

- `msg(chat:"qq")` 进来一条；`from` 等于自己（`cast.bei.qqName || cast.bei.name || '北'`）→ `self:true` 且不出提示音，否则 `self:false` 并出 `qq_msg` 音效。
- `send(target:"qq")` 把输入框草稿发成一条 `self:true` 气泡。草稿由编译器内的 `qqDraftAtSends()` 按时间模拟：`type(target:"qq")` 的 `text`、`ime(target:"qq")` 的 `commit`（`selectAt` 上屏）与 `tail.text`（`tail.at` 上屏）依次追加；`eraseAt` / `ime.end` 清空；同刻顺序为「上屏 → send 读取 → 清空」（所以 `ime.end == send.at` 也能取到完整文本）。空草稿的 send 不发气泡。
- `app.js` 的 `qqThreadHTML(t)` 按 `t >= at` 渲染：对方气泡带发送者名与头像，自己气泡右对齐；`typing_indicator` 活跃时插在最近一条对方消息之后（没有对方消息就排最前）。样片的 `msg1 → typing → msg2` 旧 DOM 顺序与视觉逐像素一致。
- 兼容：`TL.msg1` / `TL.qqSend2` 仍然输出（各自记录最后一次来消息 / 自己发送的时刻），但渲染器不再读取它们，`validateCompiled` 也不再要求它们非空（v1.18 起按需结构体检）。
- **S3 增补**：每条 `qqMsgs` 都有 `chat`（会话名）；`TL.qqDefaultChat` 是默认会话，`TL.qqChatSwitches`（`qq_chat` 动作）按时间切换当前会话；`type / ime / send`（target `qq`）的输入框草稿按会话隔离。`kind`：`text` 默认；`image` 需 `src`（相对 `film/site`）、可带 `text` 作说明；`voice` 需 `dur` 秒（可选 `text`）；`system` 居中灰字（无头像、不出声）。其它联系人默认显示首字头像（`avatar` 可给首字文本或图片路径，`chen`/陈屿沿用旧头像）；emoji 表情用 `text` 原样显示。`typingIndicators` 第三项为会话名：只有当前会话匹配时才显示；`system` 与自己消息不出提示音。

## 通用窗口模板（S6）

| app / 模板 id | 世界 | 根元素 | 说明 / 可点锚点 | props 前缀 |
| --- | --- | --- | --- | --- |
| `notepad` | xp | `#app-notepad` | XP 记事本（当年留言）；`notepad.close` | `notepad.title/body/status` |
| `image_viewer` | xp | `#app-image_viewer` | XP 图片查看器（CSS 画的占位照片，无真实 IMG_0612.JPG）；`image_viewer.prev/next` | `img.title/caption/info` |
| `qq_history` | xp | `#app-qq_history` | QQ2009 消息管理器（占位聊天记录）；`qq_history.close` | `hist.title/search/summary` |
| `qq_group` | xp | `#app-qq_group` | QQ2009 群聊天窗口（高三 7 班占位消息）；`qq_group.send` | `group.title/topic/members/hint` |
| `browser` | w11 | `#app-browser` | Win11 浏览器（标签页/地址栏/新闻页示意）；`browser.tab1` | `browser.title/url/pageTitle/lead/body` |
| `video_player` | w11 | `#app-video_player` | Win11 视频播放器（占位画面）；`video_player.play` | `video.title/name/time/info` |
| `gallery` | w11 | `#app-gallery` | Win11 相册网页（6 格占位缩略图）；`gallery.prev/next` | `gallery.title/album/caption/note` |

用法：`{"act":"open","at":10,"app":"browser"}` 打开，`{"act":"close","at":18,"app":"browser"}` 关闭；每个 app 维护自己的最近一条事件（`TL.appEvents` 取 `at ≤ t` 的最后一条 `open`）。相机 `focus` 可用 `app.browser` 锚点名或选择器 `#app-browser`；`window_drag` 用 `app.browser`。模板的根元素 CSS 默认可见（方便启动时量锚点），`app.js` 在 `__setTime` 里按 `TL.appEvents` 隐藏/显示；ep01 没有 appEvents，所以 7 个窗口在样片里全部隐藏（8 帧视觉不变）。

## 现状边界 / 已知限制（v1.23 后，已按代码核实）

1. **剧本输入**：`at` 仍要写，或顶层 `"autoSchedule": true` 让编译器按顺序自动排（省略 at、自动估 `subtitle/ime/gpt_reply/gpt_think/typing_indicator/fade` 等时长，`meta.duration:"auto"`）；`type` 逐键只认 `iv` 或 `times`（autoSchedule 下 times 写相对偏移）。
2. **模板**：16 个模板组件（原 9 个样片模板 + S6 的 7 个新窗口），由 `build_stage.mjs` 从 `film/templates/*.html` 装配；文字/文案走 92 个 props（会话/好友条目走 `story.lists`）。**S6 新窗口正文是程序合成的占位版式**：`image_viewer` 的照片、`video_player` 的录像、`browser` 的新闻页、`qq_history/qq_group` 的聊天记录都是示意内容，没有真实素材（`IMG_0612.JPG` 只是 CSS 示意图）。ToDesk 嵌套、KOOK、更多界面与第一集 1:00–7:15 整段戏的剧本/素材仍未做。
3. **鼠标**：省略 `cursor` 即自动锚点寻址（`autoCursor=true` + `clickTargets`，按 `click.target` → `CLICK_ANCHORS` → 启动量到的 `ANCHOR_POINTS` 走位）；仍可手写 `cursor` 关键帧。点击只出鼠标声 + 进 `TL.clicks`（S6 新模板的「上一张/发送/关闭」按钮只是可点锚点，不会真的切图/关闭，关闭窗口要写 `close` beat）。
4. **世界与窗口**：世界只有 `w11` / `xp` 两个；S6 通用窗口用 `open/close` + `TL.appEvents`（每个 app 独立显隐、淡入 0.25s），`window_drag` 支持 `app.<模板id>`。没有第三世界、多窗口并排布局或真实多屏。
5. **现代 QQ**：`TL.qqMsgs` 支持多会话（`qq_chat` 切换、草稿按会话）、群聊多发送者、`kind: text/image/voice/system`（emoji 用 text 原样显示）、自定义头像（`chen`/图片路径/首字）；只有一个现代 QQ 窗口，不能同时并排多个会话窗口。
6. **镜头**：`{at, zoom, focus, blur?}`；`focus` 支持内置锚点（含 S6 的 `app.<id>`）、`px:x,y` / `{x,y}` 像素、任意 CSS 选择器（实时量）；`blur` 0–24px 作用于 `#camera`（整屏景深模糊，无逐物体景深）；`world_switch.crossfade` 世界叠化；无多镜头并行画面/3D；焦点被夹到画面边界后不保证居中。
7. **音轨**：`audio.py` 采样率固定 48k/16-bit/stereo；默认输出 `film/out/sfx.wav`，可用 `--events/--out`，长度由 `sfx.meta.duration` 决定，`fadeOut/fadeUntil` 主淡出；`ambient`（wind/rain/hiss 合成）与 `bgm/voice/clip`（外部音频经 ffmpeg 解码）已支持——**没有内置 BGM/旁白素材**，且这些新 kind 还没有对应的 beat 动作（目前直接写进 `sfx_events.json` 或由编译器 `otherEvents` 扩展）。基础音色仍是代码里的固定设计。
8. **兼容与校验**：`validateCompiled` 只做结构体检（不再要求 ep01 固定动作清单）；`gpt_reply` / `typing_indicator` 已无 ≤2 限制（`TL.gptReplies` / `TL.typingIndicators` 数组；旧 `reply1/reply2`、`typingInd1/2` 只保留前两段）。旧 `T.glitch/flashWhite/black/xpOn/xpFull`、`TL.msg1/qqSend2`、`send1/send2` 等仍输出但仅兼容，不参与体检。自动修复回路为 `loop.mjs` + `fixer_http.mjs`（需自行配置 OpenAI 兼容端点的环境变量，无内置模型 key）。
9. **体检/CI**：`make.mjs` 模板体检（`domlint.mjs`）报未登记 data-prop（错误）与未使用 props / 模板归属不符 / 重复 id / selector 多命中 / 孤立锚点（警告）；CI 含 `make --check`、单测、运行时锚点审计（`dom_audit.mjs`，按 1/fps 采样整段 duration）、ep01 8 帧 + 展示故事 11 帧视觉回归（`golden/`、`golden_showcase/`）；音频有 ep01 golden sha256（`tests/expected_sfx_sha256.txt`）。CI 不重渲整片。

## 下一步（建议，按优先级）

1. **素材与内容**：把 S6 占位窗口换成真实素材/更贴近实际软件的界面；写并拍第一集 1:00–7:15 的剩余戏（需要剧本正文与照片/录像/聊天记录素材）；ToDesk 式远程控制、KOOK 等新界面。
2. **把新音效接进 beats**：给 `ambient / bgm / voice` 加动作（或让 `autoSchedule` 支持），让剧本直接写环境声/BGM/旁白，而不是手改 `sfx_events.json`。
3. **进一步通用化**：第三世界、更多窗口并排、逐物体景深/多镜头合成、QQ 多窗口并列；`make --audio` 是否默认跑、`audio.py` 采样率可配。
4. **给写剧本的 AI**：继续用 `STORY_GUIDE.md`（本版已更新到 S6），新能力示例见 `film/stories/showcase_engine.json`。
