import { describe, it, expect } from "vitest";
import { initDesktopState } from "./index";
import type { WindowLayout, DesktopIcon } from "@dss/core";

const layout = (id: string, overrides: Partial<WindowLayout> = {}): WindowLayout => ({
  id,
  app: "chat",
  title: id,
  x: 50,
  y: 60,
  w: 400,
  h: 300,
  visible: true,
  z: 10,
  ...overrides,
});

const icon = (id: string): DesktopIcon => ({ id, label: id, x: 20, y: 30 });

describe("initDesktopState 迁移", () => {
  it("可见窗口 → normal，不可见窗口 → closed", () => {
    const state = initDesktopState({
      windows: [layout("a", { visible: true, z: 10 }), layout("b", { visible: false, z: 11 })],
      icons: [],
    });
    expect(state.windows.windows.a.status).toBe("normal");
    expect(state.windows.windows.b.status).toBe("closed");
    expect(state.windows.order).toEqual(["a"]);
  });

  it("几何字段 w/h 映射为 width/height", () => {
    const state = initDesktopState({
      windows: [layout("a", { w: 420, h: 280, x: 80, y: 90 })],
      icons: [],
    });
    const inst = state.windows.windows.a;
    expect(inst.width).toBe(420);
    expect(inst.height).toBe(280);
    expect(inst.x).toBe(80);
    expect(inst.y).toBe(90);
  });

  it("按旧 z 升序入 order，栈顶为 z 最大；activeId 指向栈顶", () => {
    const state = initDesktopState({
      windows: [
        layout("low", { z: 10 }),
        layout("high", { z: 13 }),
        layout("mid", { z: 11 }),
      ],
      icons: [],
    });
    expect(state.windows.order).toEqual(["low", "mid", "high"]);
    expect(state.windows.activeId).toBe("high");
  });

  it("z 相同时按原始数组顺序稳定排序", () => {
    const state = initDesktopState({
      windows: [layout("first", { z: 10 }), layout("second", { z: 10 })],
      icons: [],
    });
    expect(state.windows.order).toEqual(["first", "second"]);
    expect(state.windows.activeId).toBe("second");
  });

  it("无可见窗口：order 为空，activeId 为 null", () => {
    const state = initDesktopState({
      windows: [layout("a", { visible: false }), layout("b", { visible: false })],
      icons: [],
    });
    expect(state.windows.order).toEqual([]);
    expect(state.windows.activeId).toBeNull();
  });

  it("桌面图标原样聚合，不另建图标模型", () => {
    const icons = [icon("qq"), icon("word")];
    const state = initDesktopState({ windows: [], icons });
    expect(state.desktop.icons).toEqual(icons);
  });

  it("初始化结果满足窗口状态不变量", () => {
    const state = initDesktopState({
      windows: [
        layout("a", { z: 10 }),
        layout("b", { z: 12 }),
        layout("c", { visible: false, z: 13 }),
      ],
      icons: [icon("qq")],
    });
    expect(state.windows.order).toEqual(["a", "b"]);
    expect(state.windows.activeId).toBe("b");
  });
});

describe("不可变性", () => {
  it("不修改传入的 layouts 与 icons", () => {
    const layouts = [layout("a", { z: 10 }), layout("b", { visible: false, z: 11 })];
    const icons = [icon("qq")];
    const snapshotLayouts = JSON.stringify(layouts);
    const snapshotIcons = JSON.stringify(icons);

    initDesktopState({ windows: layouts, icons });

    expect(JSON.stringify(layouts)).toBe(snapshotLayouts);
    expect(JSON.stringify(icons)).toBe(snapshotIcons);
  });

  it("返回的图标数组与入参解耦", () => {
    const icons = [icon("qq")];
    const state = initDesktopState({ windows: [], icons });
    state.desktop.icons.push(icon("word"));
    expect(icons).toHaveLength(1);
  });
});
