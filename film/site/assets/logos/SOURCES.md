# 桌面图标来源（2026-12-21 更新）

| 文件 | 来源 | 许可/备注 |
| --- | --- | --- |
| `qqnt.png` | 本仓旧引擎 `legacy/studio/apps/studio/src/assets/icons/qq.png`，据 `legacy/prototypes/assets/ASSET_SOURCES.md` 来自 QQNT 客户端 `resources/app/resource/512x512.png` | 透明底原图，用于 Win11 的 QQ 入口与运行中按钮。品牌归原权利人 |
| `qq-classic.png` | 本仓 `legacy/实验/rebuild60/assets/qq.png` | 旧工程透明底企鹅，用于 XP。原始发行版本与授权未核实 |
| `edge.svg` | Iconify `logos:microsoft-edge`（https://api.iconify.design/logos/microsoft-edge.svg） | 品牌 logo，仅作片中合理展示；已把 width/height 改成 64 保持 viewBox |
| `openai.svg` | Iconify `logos:openai-icon`（https://api.iconify.design/logos/openai-icon.svg） | 同上；加了 `fill="#ffffff"`（原为黑色）用于深色任务栏/桌面 |
| `pc.svg`（此电脑） | GitHub `rizonesoft/impossible-os` → `resources/icons/src/computer.svg` | 仓库 GPL-3.0；48×48 viewBox 矢量 |
| `recycle.svg`（回收站） | 同上 → `resources/icons/src/recycle_bin_empty.svg` | GPL-3.0 |
| `folder.svg`（旧硬盘备份） | 同上 → `resources/icons/src/folder_closed.svg` | GPL-3.0 |

> 旧的 `assets/w11/w11_*.png` 是参考视频帧抠图（低清），桌面侧已不再引用；保留文件做备份。
> `w11_wallpaper_dark.jpg` ← `references/win11React/public/img/wallpaper/dark/img0.jpg`。
> 若后续要公开分发且不想受 GPL-3.0 约束：把 `pc.svg / recycle.svg / folder.svg` 换成自绘或 MIT/CC0 图标即可（文件名不变）。
