# XP QQ 预览

要直接操作窗口，双击 [QQ年代对照.cmd](../../QQ年代对照.cmd)，按 F9 切换两台独立的临时 XP 电脑。

当前 XP 引擎使用 `xp.js` 和 `xp.css`。在项目根目录运行 `python film/tools/qq_era_check.py` 生成[经典版四窗对照](../../out/studio/xp-materials/qq/four-windows-2006.png)和 [QQ 2008 私聊图](../../out/studio/xp-materials/qq/chat-2008.png)。拍摄时两版私聊均收起 QQ 秀，好友面板独立。使用方法、安装和截图依据见 [XP 素材与 QQ 年代设置](../../engine/XP_MATERIALS.md)。

## 早期静帧归档

以下脚本保留早期布局对比，其中 2008 私聊是推测稿。拍摄和验收请使用上面的引擎实测图。

默认用经典版。运行 python film/tools/qq_preview.py 生成 classic 目录和现代 QQNT 静帧。加 --2008 只渲染备用版，--all 同时输出两版和 skins.png 对比图。需要 Playwright、Edge 及 Windows 字体。普通渲染使用现有图集，无需原始参考图。
2008/skin.js 单独存放备用面板和聊天窗专属布局，两版共用 windows.js 和图集。经典好友面板和 2008 私聊为按同款窗口推定的补绘。预览挂载在 film 的 camera 下，未接管正片时间轴。
