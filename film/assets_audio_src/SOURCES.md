# 音效素材来源 / 授权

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
