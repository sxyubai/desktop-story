# 音效素材来源 / 授权

## 《报平安》第一集试音

[实际选用的声音与混音参数](../../作品/陨星之茫/报平安/制作/第01集_七秒试音.md) · [模型和一键包来源](../../research/desktop-selection/语音模型链接.txt) · [源文件](报平安/)。当前试拍使用 Qwen3-TTS 三个预置音色。BertVITS2pp 的 AISHELL-3 权重只用于内部同句比较。旧“黄豆黄豆”另存为怪谈备选。商用发布前另核人声、音效、画面和权重的使用条件。

## XP 工作台可选音效

由 [import_xp_pack.py](../tools/import_xp_pack.py) 在本机生成 `xp/local/effects/`，单声道、48 kHz、16 位。输入文件与摘要见 [xp-assets.json](../../research/desktop-selection/xp-assets.json)。本地素材目录已排除出版本控制。

| 用途 | 录音及出处 | 本地处理 |
| --- | --- | --- |
| 风扇 | dklon 的 [Broken Fan Loop](https://opengameart.org/content/broken-fan-loop)，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 从 [cheeryeee 选集](https://github.com/cheeryeee/millennium-desktop-video/blob/8bc05c5372970a3cfef0fbcb5e93b011e9e2e24f/story-video/SFX-SOURCES.md) 取样，归一化、衰减、循环、淡入淡出。有风扇声的成片目录会写出 `XP声音署名.txt`，发布时请带上署名。 |
| 键盘 | unicaegames 的 [Keyboard Soundpack #1](https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes)，[CC0](https://creativecommons.org/publicdomain/zero/1.0/) | 同一选集，截取 6 个单键和 1 个重键，去掉头尾静音 |
| 鼠标 | OwlishMedia 的 [Sound Effects Pack](https://opengameart.org/content/sound-effects-pack)，[CC0](https://creativecommons.org/publicdomain/zero/1.0/) | 同一选集，截取 3 对按下、弹起声 |
| XP 系统 | [bartekl1/windows-ui-assets](https://github.com/bartekl1/windows-ui-assets/tree/main/Sounds/Windows%20XP)，微软原素材 | 从 9 个 WAV 转码并统一电平 |
| QQ 消息 | [mengkunsoft/QQ2006](https://github.com/mengkunsoft/QQ2006/tree/master/sound) 的 msg.mp3，腾讯原素材 | 转码并统一电平 |

最后两组用于本地还原研究，随仓库的代码许可不代表已取得原声音的商业使用许可。B 站键鼠素材缺原视频地址，未列为本次实用来源。

## 当前使用（2026-12-17 更新）

- **键盘敲击**：用户提供的录音 `user_typing.mp3`（6.95s）。由 `film/tools/make_sample_banks.py` 用 5ms 能量包络切出 **70 个单键样本** → `user_keys/k_00.wav … k_69.wav`；保留原录音的轻重起伏（按峰值压缩），字母键随机轮换，最重/最长的 5 个作空格/回车/退格。
- **鼠标点击**：`capsoftware/cap` 仓库 `crates/editor/assets/input-sounds/mouse.opus`（CC0，Freesound ApeinCave "Computer Mouse Clicks" #855467）→ 按 `packs.rs` 的 MOUSE `Stroke`：**down（按下）+ up（回弹）** 按原录音里的相对时间（约 40–70ms）拼成 **14 个完整点击样本（含回弹）** → `mouse_keys/m_00.wav … m_13.wav`；回弹增益为按下的 ~70%。
- 旧的 `mechanical.opus` / `deep.opus`（cap 仓库）保留但不再用于样片。
- 合成音效（保留）：QQ 消息提示音、上线提示音、故障转场噪声、类 XP 开机上行和弦、心跳低频。
- 打字节奏：`timeline.js` 的 `typing` 第 5 个元素可放逐键时间表（长句已用：逗号后停 0.215s，其余长短不一）；`audio.py` 的 `GPT_LONG_TIMES` 与之同步。

## 备选：机械键盘（先前使用，已换掉）

- 文件：`mechanical.opus`（原始）→ 解码为 `mechanical.wav`（48 kHz mono）
- 来源：[capsoftware/cap](https://github.com/capsoftware/cap) 仓库 `crates/editor/assets/input-sounds/mechanical.opus`（commit `1b89588d682b88610aa8cc0055f41ca6ce0f2f41`）
- 原始录音：[Freesound — AdrianoAnjos, "mechanical keyboard.wav" #404298](https://freesound.org/people/AdrianoAnjos/sounds/404298/)
- 授权：[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)（可与商业作品一起分发、修改、无需署名；此处仍保留出处）
- 切片：按 `packs.rs` 中的 `down: (start, len)` 区间（48 kHz 帧）切出 26 个独立的按键按下样本（来自 `crates/editor/src/input_sounds/packs.rs`）
- 使用：`film/tools/audio.py` 的 `load_mech_samples()` / `add_key_sample()`；字母键随机轮换，最长的 3 个样本作回车/退格/空格

> `deep.opus`（线性轴键盘，Sadiquecat / Freesound #789628）也一并下载了，但当前未使用；若觉得机械轴太吵可换这一组。

## 合成音效（无外部素材，全部由 `film/tools/audio.py` 生成）

- 鼠标点击、QQ 消息提示音、上线提示音、故障转场噪声、类 XP 开机上行和弦、心跳低频
台词外的键盘声 take3/key.mp3 和 take3/enter.mp3 来自 legacy/实验/rebuild60，原样片说明记录为 G.M_Isaac，Freesound 860241 和 860239，CC0。
