# XP 桌面复用试验

## GitHub 复用清单

新功能先找已有实现和素材，再检查许可与回放适配。能原样调用就原样调用，其次做薄适配。仅对缺口自研。

| 已接入试验页 | 使用范围 | 版本与许可 |
|---|---|---|
| [aduncandev/web-xp](https://github.com/aduncandev/web-xp/tree/bc9528db08c3714e6dfd52be43e1dcb3fe4a216a/src/context) | vfsUtils.js 和 vfs/nodeStore.js 去掉模块导入导出以便双击离线运行。保留原索引算法、路径转换、父子查询、大小写兼容。目录历史和保存按钮仍由试验页驱动 | bc9528db，MIT 见 vendor/web-xp/LICENSE。未引入个人内容、音效、系统图形或完整 React 应用 |
| [XP.css](https://github.com/botoxparty/XP.css) | npm xp.css 发行包 dist/XP.css 中的标题栏及按钮规则，包含常态、悬浮、按下及还原图形。排除 Help 和字体 | 0.2.6，核对包 SHA-512，MIT 见 vendor/xp.css/LICENSE |
| [Tango 图标](https://github.com/nigeltao/tango-icon-library-pngs/tree/0a1564d0861bcca68ced31a5798f8d07c39a19ed) | 前进、后退、向上、文本文档，64px PNG。通用替代素材，非 XP 原图 | 0.8.90，公有领域，见 vendor/tango/COPYING |

## 后续选择

| 需求 | 优先查阅 | 已知限制 |
|---|---|---|
| 文件拖入应用、框选、回收站 | [web-xp Explorer](https://github.com/aduncandev/web-xp/tree/bc9528db08c3714e6dfd52be43e1dcb3fe4a216a/src/WinXP/shell/Explorer) 的 helpers、useItemDragDrop、useRubberBand 和 [FileSystem](https://github.com/aduncandev/web-xp/blob/bc9528db08c3714e6dfd52be43e1dcb3fe4a216a/src/context/vfs/fileSystem.js) | React hooks 及用户、持久化、图标依赖需要解耦。不要把实时时钟和上一次浏览留下的文件带进拍摄 |
| 桌面框选与图标排序 | [Unvares/windows-xp](https://github.com/Unvares/windows-xp) | MIT，原生 Web Components，先评估网格与碰撞逻辑，素材单查 |
| 多应用文件共享 | [daedalOS](https://github.com/DustinBrett/daedalOS) | MIT，BrowserFS 和 React 体系较重，作为 web-xp 的后备 |
| 早期 QQ | [mengkunsoft/QQ2006](https://github.com/mengkunsoft/QQ2006) | README 限学习交流，原版素材归腾讯，且聊天功能尚列在计划里。仅比较视觉 |
| 千千静听 | [Sonic853/TTPlayer](https://github.com/Sonic853/TTPlayer) | MIT 项目，C++，可查播放列表、滑块、歌词行为。原版皮肤资源未确认授权，不直接打包 |
| 全套 XP 桌面 | [wieslawsoltes/WinXp](https://github.com/wieslawsoltes/WinXp)、[Cyanoxide/react-xp](https://github.com/Cyanoxide/react-xp) | 未核实可复用许可证，暂仅作功能对照 |
| 原版 Luna 精灵图 | [tdcosta100/WindowsXP](https://github.com/tdcosta100/WindowsXP) | 原系统提取，未确认授权，不引入 |

用 Edge 打开同目录 index.html，双击「妈妈 → 2008 → 录音清单.txt」。修改文字，Ctrl+S，关闭记事本再打开。刷新后还原。文件名和数据只供试验，不写入剧情。未保存的修改在关闭或打开另一份文件时丢弃。

## 查到什么

在 [B 站 TOY](https://www.bilibili.com/toy/WindowXP/index.html?open_mode=1) 实测，记事本和千千静听都有 .titlebar、.winbody、.sizegrip，前台窗口带 .active。记事本正文是 textarea.notetext。双击 Change.mp3 后播放器响应，计时推进，可暂停。界面支持跨窗口联动。仅凭这些现象不能判定其框架、上游代码或《千禧网络怪谈》的制作工具。

本地 references/winXP 对应 [ShizukuIchi/winXP](https://github.com/ShizukuIchi/winXP)。src/WinXP/apps/MyComputer/index.js 的菜单分支只处理 Close。Notepad/index.js 有文本选区和换行处理。项目还使用 Webamp 和 JS Paint，Winamp 和千千静听仍需区分。此试验改用原生 DOM 实现，沿用部分渐变、文本区域样式和 Tab 选区替换思路，许可见 LICENSE。未提取 B 站资源，未搬运微软图标。

## 制作边界

窗口激活、拖动、最大化、关闭和任务栏调用 film/site/ping/desktop.js。目录树、前进后退、文件关联与编辑保存在试验页内。Edge 验证过逐层进入、上一级、前进后退、编辑、Tab、保存、最小化、任务栏恢复、最大化还原、关闭重开。

开始按钮仅打开备份目录，资源管理器文字菜单仅作占位。正式接入前应把目录历史、当前文档和草稿纳入引擎可序列化状态，验证从任意时间定位和从头播放得到相同画面。首个扩展建议让同目录的 WAV 文件由播放器和 GPT 分析窗读取同一份时长、波形和播放位置。
