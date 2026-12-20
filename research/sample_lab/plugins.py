"""分析插件接口（M0 预留，不重写工具就能加新分析器）。

插件 = 一个带 name / version / stage / analyze(payload) 的对象。
阶段（stage）：
  - "post_scan" : 低成本扫描完成后，对一段的信号样本再分析
  - "inspect"   : 对用户选中的一个时间区间做精析（逐帧鼠标追踪、输入法分析、运镜分析等）
  - "frames"    : 对已保存的关键帧做分析（OCR、视觉标签等）
  - "report"    : 报告生成前对事件列表做增删改
analyze(payload) 返回事件 dict 的 list（可在 dict 中放 _plugin 标记来源），
或返回 None 表示本阶段没有产出。
异常会被捕获并记为插件错误，不影响主流程。
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable, Protocol


class Analyzer(Protocol):
    name: str
    version: str
    stage: str
    def analyze(self, payload: dict) -> list[dict] | None: ...


@dataclass
class PluginInfo:
    name: str
    version: str
    stage: str
    status: str
    note: str
    fn: Callable[[dict], list[dict] | None] | None = None


_REGISTRY: dict[str, PluginInfo] = {}


def register(name: str, stage: str, version: str = "0.0.1", status: str = "reserved", note: str = ""):
    """装饰器：注册一个分析插件。

    例：
        @register("mouse_tracking", "inspect", note="逐帧估鼠标轨迹")
        def mouse_tracking(payload):
            return []
    """
    def deco(fn: Callable[[dict], list[dict] | None]):
        _REGISTRY[name] = PluginInfo(name=name, version=version, stage=stage, status=status, note=note, fn=fn)
        return fn
    return deco


def get_plugins(stage: str | None = None) -> list[PluginInfo]:
    items = list(_REGISTRY.values())
    if stage:
        items = [p for p in items if p.stage == stage]
    return sorted(items, key=lambda p: (p.stage, p.name))


def run_stage(stage: str, payload: dict) -> tuple[list[dict], list[dict]]:
    """运行某阶段全部插件。返回 (事件列表, 插件错误列表)。"""
    events: list[dict] = []
    errors: list[dict] = []
    for p in get_plugins(stage):
        if p.fn is None or p.status == "reserved":
            continue
        try:
            res = p.fn(payload)
            for e in (res or []):
                if isinstance(e, dict):
                    e.setdefault("_plugin", p.name)
                    events.append(e)
        except Exception as ex:  # noqa: BLE001 - 插件失败不能拖垮主流程
            errors.append({"plugin": p.name, "stage": stage, "error": f"{type(ex).__name__}: {ex}"})
    return events, errors


# ---- 预留的三个方向（M0 只登记，不执行）----
@register("mouse_tracking", "inspect", note="逐帧估鼠标相对位移/停留/拖动/放大倍率（M1）")
def mouse_tracking(payload: dict):
    return None


@register("ime_analysis", "inspect", note="输入法候选框/拼音/上屏词/是否修改（M1）")
def ime_analysis(payload: dict):
    return None


@register("camera_motion", "inspect", note="窗口平移缩放、镜头推近时长、阅读停留（M1）")
def camera_motion(payload: dict):
    return None


@register("ocr", "frames", note="关键帧 OCR 文本+框+时间（M1）")
def ocr(payload: dict):
    return None


def describe_plugins() -> list[dict]:
    return [
        {"name": p.name, "version": p.version, "stage": p.stage, "status": p.status, "note": p.note}
        for p in get_plugins()
    ]
