import { describe, it, expect } from "vitest";
import { getCanvasTransform, screenToLogical, logicalToScreen } from "./canvasTransform";

describe("getCanvasTransform 等比缩放", () => {
  it("1920×1080 容器 scale = 1，无居中偏移", () => {
    const t = getCanvasTransform(1920, 1080);
    expect(t.scale).toBeCloseTo(1);
    expect(t.offsetX).toBeCloseTo(0);
    expect(t.offsetY).toBeCloseTo(0);
  });

  it("1280×720 容器 scale = 2/3", () => {
    const t = getCanvasTransform(1280, 720);
    expect(t.scale).toBeCloseTo(2 / 3);
  });

  it("1280×760 容器画布居中，上下各留约 20px", () => {
    const t = getCanvasTransform(1280, 760);
    expect(t.scale).toBeCloseTo(2 / 3);
    expect(t.offsetY).toBeCloseTo(20);
  });

  it("960×540 容器 scale = 0.5", () => {
    const t = getCanvasTransform(960, 540);
    expect(t.scale).toBeCloseTo(0.5);
  });

  it("非 16:9 容器等比缩放，不拉伸", () => {
    const t = getCanvasTransform(1000, 1000);
    expect(t.scale).toBeCloseTo(1000 / 1920);
  });
});

describe("坐标正反转换", () => {
  it("Viewport 左上角不在浏览器原点时换算仍正确", () => {
    const rect = { left: 120, top: 80 };
    const t = getCanvasTransform(1280, 720);
    const logical = { x: 300, y: 200 };
    const screen = logicalToScreen(logical.x, logical.y, rect, t);
    const back = screenToLogical(screen.x, screen.y, rect, t);
    expect(back.x).toBeCloseTo(logical.x, 10);
    expect(back.y).toBeCloseTo(logical.y, 10);
  });

  it("逻辑画布四角往返一致（浮点容差内）", () => {
    const rect = { left: 0, top: 0 };
    const t = getCanvasTransform(1920, 1080);
    const corners: Array<[number, number]> = [
      [0, 0],
      [1920, 0],
      [0, 1080],
      [1920, 1080],
    ];
    for (const [x, y] of corners) {
      const s = logicalToScreen(x, y, rect, t);
      const b = screenToLogical(s.x, s.y, rect, t);
      expect(b.x).toBeCloseTo(x, 10);
      expect(b.y).toBeCloseTo(y, 10);
    }
  });

  it("黑边区域换算出的逻辑坐标落在画布范围外", () => {
    const rect = { left: 0, top: 0 };
    const t = getCanvasTransform(1280, 760);
    // 顶部黑边中点（屏幕 y=0）→ 逻辑 y 为负
    const top = screenToLogical(640, 0, rect, t);
    expect(top.y).toBeLessThan(0);
  });
});
