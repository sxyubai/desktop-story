import { describe, it, expect } from "vitest";
import type { WindowInstance, WindowManagerState } from "@dss/window-manager";
import {
  listTaskbar,
  maximizedBounds,
  taskbarClickAction,
} from "./desktopPreview";

function mk(id: string, status: WindowInstance["status"]): WindowInstance {
  return {
    id,
    appType: "chat",
    instanceId: id,
    title: id,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    status,
    restoreBounds: null,
    restoreStatus: null,
  };
}

describe("任务栏列表 listTaskbar", () => {
  it("closed 窗口不进入任务栏，其余状态保留", () => {
    const wm: WindowManagerState = {
      windows: {
        a: mk("a", "normal"),
        b: mk("b", "minimized"),
        c: mk("c", "maximized"),
        d: mk("d", "closed"),
      },
      order: ["a", "c"],
      activeId: "a",
    };
    const items = listTaskbar(wm);
    expect(items.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  it("标记活动窗口，非活动为 false", () => {
    const wm: WindowManagerState = {
      windows: { a: mk("a", "normal"), b: mk("b", "normal") },
      order: ["a", "b"],
      activeId: "b",
    };
    const items = listTaskbar(wm);
    expect(items.find((i) => i.id === "a")?.active).toBe(false);
    expect(items.find((i) => i.id === "b")?.active).toBe(true);
  });

  it("按 id 字典序排序，保证渲染确定", () => {
    const wm: WindowManagerState = {
      windows: { z: mk("z", "normal"), a: mk("a", "normal") },
      order: ["z", "a"],
      activeId: "z",
    };
    expect(listTaskbar(wm).map((i) => i.id)).toEqual(["a", "z"]);
  });

  it("投影项携带 appType 供任务栏图标匹配", () => {
    const wm: WindowManagerState = {
      windows: { a: { ...mk("a", "normal"), appType: "browser" } },
      order: ["a"],
      activeId: "a",
    };
    expect(listTaskbar(wm)[0]?.appType).toBe("browser");
  });
});

describe("最大化几何 maximizedBounds", () => {
  it("铺满舞台宽度，高度扣除任务栏", () => {
    expect(maximizedBounds({ width: 1280, height: 720 }, 40)).toEqual({
      x: 0,
      y: 0,
      width: 1280,
      height: 680,
    });
  });

  it("任务栏高于舞台时高度不出现负值", () => {
    expect(maximizedBounds({ width: 800, height: 300 }, 400).height).toBe(0);
  });
});

describe("任务栏点击行为 taskbarClickAction", () => {
  it("最小化 → 恢复", () => {
    expect(
      taskbarClickAction({ id: "a", appType: "chat", title: "a", status: "minimized", active: false }),
    ).toBe("restore");
  });
  it("活动窗口 → 最小化", () => {
    expect(
      taskbarClickAction({ id: "a", appType: "chat", title: "a", status: "normal", active: true }),
    ).toBe("minimize");
  });
  it("非活动普通窗口 → 激活", () => {
    expect(
      taskbarClickAction({ id: "a", appType: "chat", title: "a", status: "normal", active: false }),
    ).toBe("focus");
  });
});
