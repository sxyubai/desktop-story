/**
 * Host 逻辑画布 → 显示容器的坐标变换（纯函数，无 DOM/时间/随机数依赖）。
 *
 * 坐标体系约定：
 * - 逻辑画布固定 1920×1080（Host Win11）。
 * - clientX/clientY：浏览器视口坐标（相对视口左上角）。
 * - rect.left/rect.top：Viewport 容器在浏览器视口中的位置。
 * - offsetX/offsetY：逻辑画布在 Viewport 容器内部的居中偏移。
 * - scale：逻辑画布到屏幕显示的等比缩放比例。
 */

export const LOGICAL_WIDTH = 1920;
export const LOGICAL_HEIGHT = 1080;

export interface CanvasTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface ViewportRect {
  left: number;
  top: number;
}

/** 由容器尺寸计算等比缩放与居中偏移；容器非 16:9 时不拉伸，留黑边。 */
export function getCanvasTransform(
  containerWidth: number,
  containerHeight: number,
): CanvasTransform {
  const safeW = Math.max(0, containerWidth);
  const safeH = Math.max(0, containerHeight);
  const scale = Math.min(safeW / LOGICAL_WIDTH, safeH / LOGICAL_HEIGHT);
  return {
    scale,
    offsetX: (safeW - LOGICAL_WIDTH * scale) / 2,
    offsetY: (safeH - LOGICAL_HEIGHT * scale) / 2,
  };
}

/** 浏览器视口坐标 → 逻辑画布坐标；必须传入 Viewport 容器 rect，不能把 client 直接减容器内偏移。 */
export function screenToLogical(
  clientX: number,
  clientY: number,
  rect: ViewportRect,
  transform: CanvasTransform,
): { x: number; y: number } {
  return {
    x: (clientX - rect.left - transform.offsetX) / transform.scale,
    y: (clientY - rect.top - transform.offsetY) / transform.scale,
  };
}

/** 逻辑画布坐标 → 浏览器视口坐标（与 screenToLogical 严格配对的反向换算）。 */
export function logicalToScreen(
  x: number,
  y: number,
  rect: ViewportRect,
  transform: CanvasTransform,
): { x: number; y: number } {
  return {
    x: rect.left + transform.offsetX + x * transform.scale,
    y: rect.top + transform.offsetY + y * transform.scale,
  };
}
