# 《你在吗》引擎对照样片

使用 film/site/index.html 的 __setTime、当前已编译的 ep01_first60 时间轴与 film/out/compiled/sfx_events.json。仅本次渲染加载 film/site/take3/live.js，保留原工程的默认入口。通过桌面截图提取 Codex 标题控件和侧栏图标，个人项目、账号、输入区及对话由剧情数据和排版代码生成。QQ 图集沿用本轮用户提供的界面截图，含示例头像。窗口是本集专用布局，未泛化到任意会话。

在仓库根目录使用 Windows、Edge、Python 3.14、Playwright、NumPy、Pillow、OpenCV 和工程自带 FFmpeg。运行 python film/tools/take3.py --full 输出成片，再运行 python film/tools/check_take3.py 逐帧解码对照。只运行 take3.py 可抽帧预览。--extract 仅用于从原临时截图重新生成图标，通常无需使用。

音轨沿用引擎事件，降低原录音混合比例，另需 film/assets_audio_src/take3/key.mp3 和 enter.mp3（G.M_Isaac 的 CC0 录音，Freesound 860241 和 860239）。不含配乐和配音。四条独白、历史日期与“十二年”按原样片保留。键间隔与音效用同一组速度倍率。XP 双框从第一键显示，保留原来的选词时刻。无主动镜头抖动，原故障转场包含白闪、噪点和短暂黑场。

输出目录的 frames 为可重建中间文件。检查报告中的 decoded.jpg 从已编码文件解码，review.jpg 来自渲染源帧。
