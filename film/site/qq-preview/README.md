# XP QQ 静帧
默认用经典版。运行 python film/tools/qq_preview.py 生成 classic 目录和现代 QQNT 静帧。加 --2008 只渲染备用版，--all 同时输出两版和 skins.png 对比图。需要 Playwright、Edge 及 Windows 字体。普通渲染使用现有图集，无需原始参考图。
2008/skin.js 单独存放备用面板和聊天窗专属布局，两版共用 windows.js 和图集。经典好友面板和 2008 私聊为按同款窗口推定的补绘。预览挂载在 film 的 camera 下，未接管正片时间轴。
