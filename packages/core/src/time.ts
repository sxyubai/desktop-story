/**
 * 秒 ↔ 帧 转换工具。
 * 规则：Story Runtime 内部只使用整数帧；秒帧换算只允许出现在导入/导出、用户输入或 UI 展示层。
 * 舍入：秒 → 帧用四舍五入（round），帧 → 秒为精确除法。
 */

/** 秒转帧：四舍五入到最近整数帧；fps 必须为正整数。 */
export function secondsToFrames(seconds: number, fps: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new RangeError(`secondsToFrames: 非法秒数 ${seconds}`);
  }
  if (!Number.isInteger(fps) || fps <= 0) {
    throw new RangeError(`secondsToFrames: fps 必须为正整数，收到 ${fps}`);
  }
  return Math.round(seconds * fps);
}

/** 帧转秒：帧号必须为非负整数；返回秒（可能为小数）。 */
export function framesToSeconds(frames: number, fps: number): number {
  if (!Number.isInteger(frames) || frames < 0) {
    throw new RangeError(`framesToSeconds: 非法帧号 ${frames}`);
  }
  if (!Number.isInteger(fps) || fps <= 0) {
    throw new RangeError(`framesToSeconds: fps 必须为正整数，收到 ${fps}`);
  }
  return frames / fps;
}

/** 断言为非负整数帧号，非法时抛出明确错误。 */
export function assertFrame(frame: number): number {
  if (!Number.isInteger(frame) || frame < 0) {
    throw new RangeError(`帧号必须为非负整数，收到 ${String(frame)}`);
  }
  return frame;
}
