# sample_lab · 桌面剧样片分析工具（M0）

> 给 DeepSeek 的[开发任务书](../../计划与建议/工具/桌面剧样片分析工具_DeepSeek开发任务书.md)的 M0 实现。
> 原则：**本地先筛，只把带时间码与截图的候选交给人/GPT 复核**；不向任何云端 API 上传内容，不改原视频。

## 现在能做什么（M0）

| 能力 | 状态 |
|---|---|
| `scan`：发现 `references/参考视频/**`，记录 相对路径 / 稳定 ID（内容 SHA1 前 10 位）/ 时长 / 宽高 / 帧率 / 音轨字幕 / 系列与集号 / 完全重复文件 | ✅ |
| `pilot`：空白占位第 1 集整集 + 最优解前 90 秒 + 千禧网络怪谈第 1 集（4:3）前 90 秒 | ✅ |
| `batch`：全库低成本扫描（断点续跑） | ✅ 可用（未默认全量跑） |
| 低成本扫描：4Hz 灰度 48×36 分区差分（变化块占比 + 平均差）→ 活跃段 → 候选事件 | ✅ |
| 关键帧：每个事件 前/中/后 三张**原分辨率** JPG（不叠字），时间码来自帧号 | ✅ |
| 保底：每 10 秒一张 baseline（附近无候选时） | ✅ |
| `out/index.html`：系列/标签/状态筛选、三帧卡、时间码、播放选段（可循环）、勾选导出/载入、人工标记队列 | ✅ |
| 人工标记：填视频+起止+备注+标签 → 复核队列；`serve` 模式下直接写盘 | ✅ |
| 跨集：数据始终带 `series` / `episode` / `video_id` / `related_ids`；可按系列筛选，人工标记可填关联事件 ID | ✅ 数据结构与筛选已备 |
| 插件接口：`mouse_tracking` / `ime_analysis` / `camera_motion` / `ocr` 已登记为 reserved（M1） | ✅ 接口 |
| `export --ids/--selected` → `out/handoff/给GPT.md` + `handoff.json` | ✅ |
| `out/events.jsonl` 字段：video_id/source_path/start_ms/end_ms/tag/observed/inferred/confidence/frames/review_status… | ✅ |
| OCR、语音转写、逐帧鼠标/输入法/镜头精析、`inspect` 的精析输出 | ⏳ M1（本版本 `inspect` 只列候选 / `--measure` 可看区间分位） |

## 快速开始

在仓库根目录（PowerShell）：

```powershell
# 1) 索引（约几秒；读元数据+算内容哈希）
python -m research.sample_lab scan

# 2) 试点（约 1–2 分钟）：扫描空白占位第1集整集 + 最优解前90s + 4:3前90s，生成报告与 handoff
python -m research.sample_lab pilot

# 3) 看报告
python -m research.sample_lab serve            # http://127.0.0.1:8765/ （可播放选段、保存人工标记）
#   或者直接双击打开 research/sample_lab/out/index.html（file:// 也能看/播放；标记只存浏览器本地）

# 4) 全库扫（可选；17 个视频约 177 分钟，按 pilot 实测约 20 秒/7 分钟 → 全库约 8–10 分钟）
python -m research.sample_lab batch --profile fast --resume

# 5) 导出给 GPT（读取 out/selections.json；没有选中时自动每部初选 top3）
python -m research.sample_lab export --selected
#   或显式指定事件 ID：
python -m research.sample_lab export --ids vd0bca0c442_20261220…_0002,v72f0d6a537_…_0005
```

其它命令：

```powershell
python -m research.sample_lab report                 # 重生成 out/index.html
python -m research.sample_lab inspect --id <视频ID或事件ID> --start 00:01:20 --end 00:01:40
python -m research.sample_lab plugins               # 看已注册插件
```

## 目录与产物

```
research/sample_lab/
  indexer.py     发现 / 元数据(ffmpeg+cv2) / 内容哈希去重 / 中文数字集号
  scanner.py     4Hz 采样 → 差分 → 活跃段 → 候选事件 → 截三帧
  report.py      out/index.html 模板（内嵌 JSON 数据）
  server.py      127.0.0.1 本地服务：Range 播放（仅白名单 video_id）、标记写盘
  exporter.py    out/handoff/给GPT.md + handoff.json
  plugins.py     分析插件注册表
  config.json    阈值（可调）
  out/           ← 全部产物，已被 out/.gitignore 排除
    index.json
    events.jsonl           所有候选事件（auto-m0 + plugin + manual 不在其中；manual 单独文件）
    manual_marks.jsonl     人工标记队列
    selections.json        serve 模式下勾选保存
    stats_scan.jsonl       每次扫描耗时/事件数/差分分位（自动分位统计不是目测）
    pilot.json             试点目标与结果
    frames/<vid>/*.jpg     原分辨率三帧
    handoff/给GPT.md       给 GPT 的复核材料
    index.html             唯一日常入口
```

## 怎么读 M0 的事件

- `tag` 只有 4 种：`cut`（峰值差分很大且变化块≥40%）、`big_change`（差分大或变化块≥50%）、`activity`（局部持续变化）、`baseline`（每 10 秒保底）。
- `observed` 是自动统计（可复核）；`inferred` 是**启发式猜测**（切窗/弹窗/滚动/输入都可能触发同样的差分）——必须看帧确认。
- `confidence` 只是粗筛排序分，不是准确率。M0 没有人工标注对照，**未验证**精确率/召回率。
- 已知限制：4Hz（250ms）采样会漏掉更短的变化（例如一闪而过的输入法候选框）；镜头整体缩放/平移、弹窗、字幕变化都会触发大差分；M0 只区分"变化强度"，不分类语义。

## 分析插件（预留接口）

`plugins.py` 的注册表按 `stage` 分四个阶段：

| stage | 时机 | 用途举例 |
|---|---|---|
| `post_scan` | 低成本扫描结束后，拿到该段采样与候选事件 | 用更细的特征重排候选/补充标签 |
| `inspect` | 对用户选中的时间区间（M1 的 `inspect` 命令） | 鼠标追踪、输入法分析、运镜分析 |
| `frames` | 对已保存的关键帧 | OCR、视觉标签、局部裁剪识别 |
| `report` | 生成报告前 | 事件合并/去重/排序 |

加一个插件（不重写工具）：

```python
# 例：research/sample_lab/plugins_mouse.py
from .plugins import register

@register("mouse_tracking_v1", "inspect", status="active", note="逐帧鼠标位移")
def mouse_tracking_v1(payload):
    # payload: {video, start_ms, end_ms, ...}
    return [{"start_ms": ..., "end_ms": ..., "tag": "mouse_move", "observed": "...", "inferred": "...", "confidence": 0.5}]
```

导入位置在 `__init__.py` 或 `__main__.py` 中 `import research.sample_lab.plugins_mouse` 即可生效；插件异常会被捕获、不影响主流程。

## 人工标记与跨集

- 页面右侧：选视频 → 填起止（支持 `12.5` 秒或 `mm:ss`）→ 选标签 → 写备注 → 「加入复核队列」。
- 卡片上的「✎ 标记这段」会自动填好视频与起止时间。
- `serve` 模式：标记立即 POST 到 `out/manual_marks.jsonl`，重启后仍在；`file://` 模式只存 `localStorage`，用「导出队列 JSON」保存、下次「载入队列」。
- 人工标记带 `video_id / series / episode / start_ms / end_ms / note / label / related_ids`；可在 `related_ids` 里填另一集的事件 ID，报告与 `handoff` 会一起带出，用于跨集伏笔/回收的复核。
- 全库扫描后，`out/index.html` 的系列筛选天然是跨集的（同一系列全部集数的事件在同一视图）。

## 已知未做 / 待 M1-M2

- 逐帧鼠标坐标/停留/拖动、镜头缩放/平移估计、窗口稳定区间、阅读停留。
- OCR（本地 `rapidocr_onnxruntime` 已装可用）、字幕/聊天/输入框分类、语音转写（缺 faster-whisper）。
- 人工标注对照的误报/漏报统计、10 时间码随机核验、中断重跑/无音轨/无 OCR 降级测试（M2）。
- 统计与报告目前只做 M0 的运行耗时/候选数/差分分位；没有声称“已全库验证”。

## M0 首次实测记录（2026-12-20）

- **索引**：17 个视频 / 6 个系列 / 177.0 分钟 / 17 个唯一 / 错误 0。
- **pilot（3 个目标）**：

| 目标 | 时长 | 采样帧 | 耗时 | 每分钟素材耗时 | 事件 |
|---|---|---|---|---|---|
| 空白占位 · 第 1 集（整集） | 7.14 分钟 | 1607 | 23.64 s | 3.31 s/min | 53（cut 21、baseline 32） |
| 最优解 · 前 90 秒 | 1.5 分钟 | 386 | 5.16 s | 3.44 s/min | 25（cut 15、big_change 4、activity 6） |
| 千禧网络怪谈 · 第 1 集（4:3 1440×1080）· 前 90 秒 | 1.5 分钟 | 338 | 3.97 s | 2.65 s/min | 23（cut 16、big_change 1、activity 4、baseline 2） |

- 合计 101 个事件、460 张原分辨率 JPG、`out/` 108.7 MB（pilot 阶段）。
- **浏览器验收**：用 Python Playwright + 本机 Edge 无头模式打开 `http://127.0.0.1:8765/` 与 `file://.../out/index.html`——101 张卡片、6 张首屏帧图 1920×1080、4:3 帧 1440×1080 未变形、无 JS 错误；筛选「最优解」得 25 张；播放选段用 Range 206、视频正常播放/循环；加入人工标记后 `manual_marks.jsonl` 落盘且刷新后仍在；勾选 `selections.json` 刷新后仍在（测试数据已清除）。
- `python -m unittest research.sample_lab.tests.test_core`：8 项通过。
- **尚未做**：全库 `batch`（约 8–10 分钟预估，未跑）、人工标注对照的误报/漏报统计、10 个时间码的独立定位校验、OCR / 语音 / 逐帧精析。
