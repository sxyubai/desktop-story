# 给写剧本的 AI：一页说明书（MVP）

> 你只需要写 **一个 JSON 文件**。不要写 HTML / CSS / JS，不要改 `timeline.js`（那是编译产物），不要改 `film/site/`。
> 你的剧本的完整样板：`film/stories/ep01_first60.json`（60 秒样片，52 个 beat）。**先把它整个读一遍**，照它的结构改写。

## 1. 怎么开工

```
1) 复制 film/stories/ep01_first60.json 为你自己的文件
2) 改里面的文本字段（字幕 / 聊天消息 / GPT 回复 / 输入法候选…）与需要的时间
3) 运行：node film/engine/make.mjs --story film/stories/你的文件.json --check
4) 把输出的中文错误逐条改掉，直到 ✓ 校验通过
5) 去掉 --check 重新运行（写出 timeline.js 与 sfx_events.json）
6) python film/tools/audio.py（重合成音效）
7) （需要看画面时）node film/tools/shot.mjs --times 8.9,33.3 或 render_parallel.mjs
```

## 2. JSON 的骨架

```json
{
  "meta": { "id": "我的剧本", "title": "标题", "fps": 25, "duration": 60 },
  "cast": { "bei": { "name": "顾北" }, "chen": { "name": "陈屿" } },
  "cursor": [ [0, 1240, 600], [2.3, 1240, 600], … ],
  "beats": [
    { "act": "subtitle", "at": 0.5, "until": 3.0, "text": "字幕文本" },
    …
  ]
}
```

- `at` = 动作发生的秒数（0 ≤ at ≤ duration）。`beats` 会按 `at` 升序编译。
- `cast`：`bei` 的 `qqName`/`name` 决定自己的气泡与默认昵称（默认「北」），`chen` 是对方；更多界面文案用 `props`。`meta.title` 只作元数据（不进画面）。
- **鼠标可以完全不写 `cursor`**：编译器按 `click.target` 对应的锚点自动生成走位（`autoCursor=true`、`cursorStart` 可设起点 `[x,y]`）；也可以继续手写关键帧 `cursor: [[t,x,y],…]`。

## 3. 动作词表（写 `act` 只能用这些）

| act | 你需要写的字段 | 说明 |
| --- | --- | --- |
| `subtitle` | `at, until, text` | 底部字幕；一条不超过 24 字（30 字硬上限）；至少 0.8 秒 |
| `type` | `target(qq/gpt), at, iv, text`（可选 `times` 逐键时间数组、`eraseAt` 退格时刻） | 直接打中文（不经过候选）；`times` 的个数必须 = 字数且递增 |
| `send` | `target(gpt/qq), at` | 回车发送；`target:"qq"` 时把当前会话输入框里的草稿发成自己气泡（草稿按会话隔离） |
| `ime` | `scheme(sogou/legacy), target(gpt/qq/xpqq), at, iv, pinyin, groups, showAt, selectAt, candidates[], commit, tail?{at,text}, end?` | 输入法：敲拼音（at 起每 iv 一个字母）→ showAt 出候选 → selectAt 选词上屏 → commit；`groups` 拼起来必须等于 `pinyin`；`end` 是发送清空时刻（legacy 可不写，留在输入框） |
| `gpt_reply` | `at, segs:[{t0,t1,text}]` | ChatGPT 回复（流式）；一条回复里可多段；可写多条（`TL.gptReplies` 数组驱动渲染；旧字段只保留前两条） |
| `gpt_think` | `at, until` | 「正在思考…」停顿 |
| `toast` | `at, title, body` | QQ 通知（可写多条：每条显示到下一条通知或最多 4 秒，点 toast 可提前关掉当前这条） |
| `online` | `at, who` | QQ 好友上线（可写多条；`online:false` 表示下线） |
| `msg` | `chat(qq/qq2009), at, from, text`；qq2009 还要 `time`；现代 qq 可选 `kind / src / dur / avatar / session` | 一条聊天消息；`from` 写 "北" 表示自己发的（不出提示音）。现代 QQ：`kind:"image"` 需 `src` 图片路径（可带 `text` 说明）；`kind:"voice"` 需 `dur` 秒（可带 `text`）；`kind:"system"` 居中提示（可省 `from`、不出声）；`avatar` 给联系人首字或图片路径（`chen` 或叫「陈屿」沿用旧头像）；`session` 指定会话（缺省=当前会话） |
| `typing_indicator` | `at, until, chat?` | 「对方正在输入…」（可写多段；`chat` 给所属会话名——现代 QQ 只在当前会话匹配时显示） |
| `qq_chat` | `at, chat` | 切换现代 QQ 当前会话（例 `"chat":"高三(7)班"`）；只显示该会话消息与草稿，左侧 active 与当前会话预览跟着变 |
| `click` | `at, target` | 鼠标点击；内置 target：`toast / qq.input / gpt.input / taskbar.qq / taskbar.gpt`；S6 新增：`image_viewer.prev/next`、`qq_history.close`、`browser.tab1`、`qq_group.send`、`notepad.close`、`video_player.play`、`gallery.prev/next` |
| `open` | `at, app` | app：内置 `qq / gpt / qq2009 / qq2009.chat`；S6 窗口模板 `image_viewer / qq_history / browser / qq_group / notepad / video_player / gallery`（→ `TL.appEvents`） |
| `close` | `at, app` | 关闭 S6 通用窗口（app 取 7 个新模板 id 之一）；内置 QQ/GPT 窗口不能 close |
| `window_drag` | `at, until, target, dx, dy` | 拖动窗口平移；target：`gpt.window / qq.window / xp.chat / xp.panel`，S6 起还有 `app.<模板id>`（如 `app.browser`） |
| `world_switch` | `at, to:"xp"\|"w11", fx:{glitchAt,whiteAt,blackAt,fullAt}, bootDur?, crossfade?` | 世界切换（可多次）：`to:"xp"` 切到 XP，`to:"w11"` 切回现代；`fx` 时间顺序同前，每次切换自带故障/闪白/黑场/淡出与 glitch+boot 音效（glitch 音的形状跟随 `fx`；`bootDur` 可选，覆盖开机和弦时长，默认 3.6s；`crossfade` 可选秒数：`at → at+crossfade` 新旧世界叠化） |
| `fade` | `at, until` | 结尾淡出到黑 |
| `heartbeat` | `at, gain?, dur?, beats?, interval?, fadeFrom?` | 心跳声；可选总时长 `dur`（默认 6.0s）/ 次数 `beats`（默认 6）/ 间隔 `interval`（默认 0.95s）/ 起始音量比例 `fadeFrom`（默认 0.25，渐入到 1.0） |

**体检是按需的**（v1.18 起）：`make.mjs` 编译完做的是结构体检（数组、时间、事件形状是否自洽），不再要求必须出现 toast / online / click / open / world_switch / fade 等固定动作——只有 `subtitle` + `fade` 的最小故事也能过 `make --check`（样例：`film/engine/tests/fixtures/minimal_story.json`）。想拍更完整的戏，从 `ep01_first60.json` 复制仍是最快起点。

## 3.5 镜头 camera（缩放/聚焦，可选）

`beats` 之外顶层可以写一个 `camera` 数组：**每个元素 = 一个镜头关键帧**（缩放在关键帧之间自动缓动；`focus` 的位置也一起滑过去）：

```json
"camera": [
  { "at": 0,     "zoom": 1,   "focus": "center" },
  { "at": 8.25,  "zoom": 1,   "focus": "center" },
  { "at": 8.85,  "zoom": 1.5, "focus": "gpt.compose" },
  { "at": 11.75, "zoom": 1.5, "focus": "gpt.compose" },
  { "at": 12.55, "zoom": 1,   "focus": "center" }
]
```

- 想「到某处停住看一会儿」：在开始时间与结束时间各写一条同样 `zoom/focus` 的关键帧（上面 8.85 与 11.75 就是停在 GPT 输入区）。
- `zoom`：0.8–3（常用 1–2；1 = 原广角）。
- `focus`（S5 起更宽松）：可填内置锚点名（下列）或 `"px:960,540"` / `{"x":960,"y":540}` / CSS 选择器（如 `"#qq-modern"`、`".gpt-thread"`）——选择器焦点实时量，节点隐藏时退回 center。内置：`center`、`toast`、`gpt.window`、`gpt.compose`、`gpt.input`、`gpt.thread`、`qq.window`、`qq.compose`、`qq.input`、`qq.messages`、`xp.chat`、`xp.chatlog`、`xp.chatinput`、`xp.panel`、`ime.modern`、`ime.legacy`。
- `blur`（可选，0–24 像素）：景深模糊，随关键帧一起缓动；只糊世界+光标，字幕/闪白/黑场不受影响。
- 世界叠化：给 `world_switch` 加 `"crossfade": 1.2`（秒），切换后 1.2s 内新世界淡入/旧世界淡出，光标随之渐隐；`fx` 仍照常走。
- 规则：`at` 递增；第一条最好 `at:0, zoom:1, focus:"center"`；想让「打字时放大到打字的地方」，就在打字开始前推近到 `gpt.compose` / `qq.compose` / `xp.chatinput`，打完拉回 `center`。
- 不写 `camera` = 全程 1 倍广角。
- 字幕、闪白、黑场不受镜头影响（始终全屏居中）；光标会跟着镜头放大。

## 3.6 props（模板文字：可选）

`props` 是顶层对象，把「界面上的固定文字」交给剧本控制（模板 HTML 里对应 `data-prop` 的节点会被覆盖）：

```json
"props": {
  "toast.title": "陈屿", "toast.body": "北哥，在吗。",
  "qq.meName": "小北", "qq.contact": "陈屿",
  "gpt.title": "旧硬盘恢复", "gpt.project": "小北的资料", "gpt.userName": "小北",
  "xp.chatTitle": "与 陈屿 聊天中", "xp.sign": "离高考，还有 361 天", "xp.infoLine": "陈屿：暑假还剩好多天 ^_^"
}
```

- 值必须是字符串；改这些键，通知标题/现代 QQ 联系人名/ChatGPT 标题/QQ 签名等会跟着变（不用改 HTML）。
- 没列在表里的文字（其他会话、其他好友、侧栏其他条目…）仍是写死的，改了也不会变。
- **现代 QQ 的消息气泡与会话预览不走 props**：来消息的 `from` / `text` 取自 `msg(chat:"qq", …)`；自己发的气泡取自 `send(qq)` 时输入框里已上屏的内容（`type` 或 `ime` 的 `commit`+`tail`）。原来的 `qq.firstMsg` / `qq.reply` 两个 props 已移除；要改聊天内容就改对应的 `msg` / `type` / `ime` 文本。
- 体检告警：`props` 里写了已登记、但装配后的模板 HTML 里没有对应 `data-prop` 节点（且 JS 也不消费）的键 → 「未使用 props」警告；`camera.focus` / `click.target` 指向的锚点在模板 HTML 里没有节点、或注册表里的锚点 / `data-anchor` 找不到对应元素 → 「孤立锚点」警告；模板片段的 `data-prop` 与 `TEMPLATES.props` 声明不一致 → 「模板归属不符」警告；重复 `id` / selector 命中多个元素 → 应唯一告警。运行时 `dom_audit.mjs` 还会按帧采样整段 duration：整段都量不到（隐藏/零尺寸）的锚点会失败退出（CI 会跑）。体检告警只是警告，不拦截编译；运行时审计失败会拦 CI。
- 另外：`subtitle` 的 `until` 可以省略，编译器按时长自动算（每字 0.17 秒，1.4–4.2 秒之间；写了 `until` 就用你的）。

## 3.7 鼠标与注册表（v0.4）

- **`cursor` 可以整个删掉**：不写 `cursor` 数组时自动进入「锚点寻址」模式——编译器把每个 `click` 的 `target` 收集成 `TL.clickTargets`，`app.js` 按注册表里的 `CLICK_POINTS`（`toast / qq.input / gpt.input / taskbar.qq / taskbar.gpt`）自动走位；可选 `"cursorStart": [x, y]` 设起点（默认 `[1240,600]`）。
- `props` 可用键的名单/默认值在 `film/engine/templates.mjs` → `PROP_DEFAULTS`（16 个模板组件、**92 个键**：原 66 + S6 新窗口 26）；写了未登记的键会在校验里得到警告。**会话 / 好友条目用 `lists` 而不是 props**：`qq.s2..s5.*`、`xp.friend1..9` 已在 v1.21 移除（原来会被 `applyData()` 的 lists 渲染覆盖）；要改会话名/时间/预览或好友名请改 `story.lists["qq.sessions"]` / `story.lists["xp.friends"]`。
- 例：`"props": { "toast.title": "陈屿", "qq.contact": "陈屿", "gpt.placeholder": "询问任何问题", "xp.group.friends": "我的好友 (9/12)" … }`

## 3.8 自动排时间（可选）与 lists/images

- 顶层写 `"autoSchedule": true`，beats 可以**不写 `at`**：按顺序自动排（上一 beat 结束 + gap；`gap` 可在 beat 上覆盖）。可省略：`subtitle.until`、`ime.showAt/selectAt/tail.at/end`、`gpt_reply.segs` 可写 `["一句话", {"text":"两句话","dur":1.2}]`、`gpt_think/typing_indicator.until`、`world_switch.fx`、`fade.until`；`meta.duration` 可写 `"auto"`。当前 ep01 样片仍是显式时间轴。
- `"lists": { "qq.sessions": [{name,time,preview,avClass,avText}], "xp.friends": [{name,initial,avClass,active}] }` —— 会话列表/好友列表由数据渲染（可增删改）。
- `"images": { "toast.avatar": "assets/avatars/chenyu.svg", "win11.wall": "assets/w11_wallpaper.jpg", "xp.wall": "assets/xp_bliss.png" }` —— 换头像/壁纸只改路径。

## 3.9 S6 通用窗口模板（新：图片查看器 / 消息管理器 / 浏览器 / 群聊 / 记事本 / 播放器 / 相册）

- 打开：`{"act":"open","at":10,"app":"browser"}`；关闭：`{"act":"close","at":18,"app":"browser"}`。
- 世界归属：**XP 世界**有 `image_viewer`（XP 图片查看器，占位照片）、`qq_history`（消息管理器）、`qq_group`（高三 7 班群聊天，占位消息）、`notepad`（记事本）；**Win11 世界**有 `browser`（浏览器新闻页）、`video_player`（播放器占位画面）、`gallery`（相册网页，6 格占位缩略图）。要看到 XP 世界里的窗口，剧本得先 `world_switch` 到 `xp`。
- 可点的部件（`click.target`）：`image_viewer.prev/next`、`qq_history.close`、`browser.tab1`、`qq_group.send`、`notepad.close`、`video_player.play`、`gallery.prev/next`（只出鼠标点击声）。
- 文案用 props 改：`img.*`（图片标题/说明/信息）、`hist.*`（消息管理器）、`browser.*`（网页）、`group.*`（群）、`notepad.*`、`video.*`、`gallery.*`（默认值见 `templates.mjs`）。
- 镜头可以 `"focus":"app.browser"` 或 `"focus":"#app-browser"`；`window_drag` 用 `"target":"app.browser"`。
- 这些模板的正文是**程序合成的占位版式**（没有真实照片/视频/新闻素材）；换真实素材要等素材到位后替换模板/CSS 或图片路径。

## 4. 常见改法

- **改一句字幕**：找到对应的 `{"act":"subtitle", ...}`，改 `text`（必要时改 `until`）。别让两条字幕时间重叠。
- **改陈屿的一句话**：找 `chat:"qq2009"` 的 `msg`，改 `text`（短一点，别超过 40 字）；时间戳在 `time`。现代 QQ 的在 `chat:"qq"`，`from` / `text` 直接决定气泡与会话预览；自己发的气泡由 `send(qq)` 时输入框内容决定（例：样片的 `ime` 上屏「陈屿？」后 `send`）。
- **改 ChatGPT 的回答**：找 `gpt_reply` 的 `segs`；每段是一句（或一小段）。`t0→t1` 决定打出来的快慢；别让段之间重叠。可以写多条 `gpt_reply`。
- **改输入法**：找 `ime`。例：`pinyin:"chenyu", groups:["chen","yu"], candidates:["陈屿","沈昱",…], commit:"陈屿"`。`groups` 用单引号分组（空格的显示位置）；`commit` 是上屏的字。
- **改打字快慢**：`type` 的 `iv`（每字秒数）；或给 `times`（每个字的绝对时刻，递增）。
- **改时间**：改 `at`；同时看 `until`、`t0/t1` 这些相关字段别跨错。`make --check` 会告诉你哪里不合理。

## 5. 校验器会报的错（都是中文，按条改就行）

| 报错关键词 | 意思 / 怎么改 |
| --- | --- |
| 未知动作「x」 | `act` 不在词表里；只能选上表里的 |
| 缺少数字 at | 该 beat 没有写 `at` |
| 超出 0–60 | `at` 大于 duration |
| 字幕太长 | 一条字幕超过 30 字（>24 会警告）；拆成两条 |
| until 必须大于 at | 结束时间没晚于开始 |
| times 的个数必须等于 text 的字数 | `type.times` 数组长度不对 |
| groups 拼起来必须等于 pinyin | `ime.groups` 连起来要和 `pinyin` 一模一样 |
| 未知 click target「x」 | `click.target` 只能用 `CLICK_TARGETS` 里的：内置 5 个 + S6 新模板的 9 个（见动作表） |
| 未知 app「x」 / close.app | `open.app` 取内置 4 个或 7 个窗口模板 id；`close.app` 只能是 7 个窗口模板 id |
| fx 时间顺序应为 glitchAt < whiteAt < blackAt ≤ at < fullAt | `world_switch` 的 fx 时间顺序错了 |
| 编译产物缺少数组 / worldSwitches[i].fx 无效 / qqMsgs[i] 需要 … | `validateCompiled` 的结构体检报错（v1.18 起按需，不再要求固定动作清单） |
| 未使用 props / 模板归属不符 / 孤立锚点 / 重复 id | `domlint` 警告（不拦截编译）：按提示修 `props`、模板 `data-prop` 或锚点；整段采样都量不到的锚点会让 `dom_audit` 在 CI 里失败 |
| 字幕时间重叠 | 两条字幕的时间重合了 |

## 6. 一条完整的小路子（不要省）

- `node film/engine/make.mjs --story film/stories/ep01_first60.json --check` ✓
- `node film/engine/make.mjs --story film/stories/ep01_first60.json` 写出 `site/js/timeline.js` + `out/compiled/sfx_events.json`
- `python film/tools/audio.py` 写出 `out/sfx.wav`
- 看画面：`node film/tools/shot.mjs --times 17.95,33.3`（截帧）；要整片：`node film/tools/render_parallel.mjs`（4 路并行 ~150 秒）。

> 记住：**你只碰 `film/stories/` 里的 JSON**。界面（`film/site/`）和渲染/音效脚本是"模板/舞台"，由工程师改。

### XP 输入法切换与 Edge 收藏夹

在剧本每条 xpqq 输入动作中设置 scheme。legacy 保留原来的白底候选条和状态条，classic 使用独立拼音框、红色光标和灰色候选条。两者共用拼音、候选、提交及键声时间。现代输入仍用 sogou。

预览可直接打开 site/index.html?t=54.1&xpIme=classic 或 site/index.html?t=54.1&xpIme=legacy。省略 xpIme 时使用剧本设置。运行 python film/tools/check_ime_switch.py 检查切换和回退。

Edge 新标签页预览接受 data.bookmarks 字符串数组，未提供时显示《离线十年》示例文件夹。运行 python film/tools/browser_preview.py 生成静帧。浏览器预览尚未绑定剧本时间轴。

### XP 中文输入

XP 会话的 ime 动作使用完整拼音，groups 逐字拆分。例如“回家”填写 pinyin 为 huijia，groups 为 ["hui","jia"]。现代搜狗允许 hj。校验按音节表和汉字数进行，不判断多音字及每字读音是否正确。输入中途可以显示尚未敲完的拼音，选词时要敲全。
