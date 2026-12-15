import { describe, it, expect } from "vitest";
import {
  createEmptyState,
  open,
  close,
  focus,
  minimize,
  maximize,
  restore,
  move,
  resize,
  validateWindowManagerState,
} from "./index";
import type { OpenWindowInput, WindowManagerState } from "./index";

const baseInput = (id: string, overrides: Partial<OpenWindowInput> = {}): OpenWindowInput => ({
  id,
  appType: "chat",
  instanceId: id,
  title: id,
  x: 50,
  y: 60,
  width: 400,
  height: 300,
  ...overrides,
});

function openWindow(state: WindowManagerState, input: OpenWindowInput): WindowManagerState {
  return open(state, input);
}

describe("open", () => {
  it("新建窗口：入 order 栈顶并置 active", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    expect(state.windows.a.status).toBe("normal");
    expect(state.order).toEqual(["a"]);
    expect(state.activeId).toBe("a");
    expect(validateWindowManagerState(state)).toEqual([]);
  });

  it("第二个窗口位于栈顶，order 顺序确定", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = openWindow(state, baseInput("b"));
    expect(state.order).toEqual(["a", "b"]);
    expect(state.activeId).toBe("b");
  });

  it("已存在且非 closed：无效操作，不重建窗口", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    const before = state;
    const again = open(state, baseInput("a", { title: "改名" }));
    expect(again).toBe(before);
    expect(state.windows.a.title).toBe("a");
  });

  it("closed 窗口重新打开：恢复 normal，保留窗口几何，入栈激活", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { x: 80, y: 90, width: 420, height: 310 }));
    state = close(state, "a");
    expect(state.windows.a.status).toBe("closed");

    const reopened = open(state, baseInput("a"));
    expect(reopened.windows.a.status).toBe("normal");
    expect(reopened.windows.a.x).toBe(80);
    expect(reopened.windows.a.width).toBe(420);
    expect(reopened.order).toEqual(["a"]);
    expect(reopened.activeId).toBe("a");
    expect(validateWindowManagerState(reopened)).toEqual([]);
  });
});

describe("close 与焦点回退", () => {
  it("关闭活动窗口：移出 order，焦点回退到剩余栈顶", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = openWindow(state, baseInput("b"));
    state = close(state, "b");
    expect(state.order).toEqual(["a"]);
    expect(state.activeId).toBe("a");
    expect(state.windows.b.status).toBe("closed");
  });

  it("关闭最后一个窗口：activeId 为 null", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = close(state, "a");
    expect(state.order).toEqual([]);
    expect(state.activeId).toBeNull();
  });

  it("重复 close / 关闭不存在窗口：原样返回", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = close(state, "a");
    expect(close(state, "a")).toBe(state);
    expect(close(state, "ghost")).toBe(state);
  });
});

describe("focus", () => {
  it("聚焦窗口移到栈顶", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = openWindow(state, baseInput("b"));
    state = focus(state, "a");
    expect(state.order).toEqual(["b", "a"]);
    expect(state.activeId).toBe("a");
  });

  it("重复 focus 同一窗口不产生重复 order ID", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = openWindow(state, baseInput("b"));
    state = focus(state, "a");
    state = focus(state, "a");
    expect(state.order).toEqual(["b", "a"]);
    expect(new Set(state.order).size).toBe(state.order.length);
  });

  it("focus minimized 窗口：自动恢复并置顶", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = minimize(state, "a");
    expect(state.windows.a.status).toBe("minimized");
    const focused = focus(state, "a");
    expect(focused.windows.a.status).toBe("normal");
    expect(focused.order).toEqual(["a"]);
    expect(focused.activeId).toBe("a");
  });

  it("focus closed 窗口：无效", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = close(state, "a");
    expect(focus(state, "a")).toBe(state);
  });
});

describe("minimize / maximize / restore 组合", () => {
  it("normal → minimize → restore：恢复 normal，原几何不变", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { x: 100, y: 120, width: 500, height: 360 }));
    state = minimize(state, "a");
    expect(state.windows.a.status).toBe("minimized");
    expect(state.windows.a.restoreStatus).toBe("normal");
    state = restore(state, "a");
    expect(state.windows.a.status).toBe("normal");
    expect(state.windows.a.x).toBe(100);
    expect(state.windows.a.width).toBe(500);
    expect(validateWindowManagerState(state)).toEqual([]);
  });

  it("normal → maximize → minimize → restore：恢复 maximized，保留 restoreBounds", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { x: 100, y: 120, width: 500, height: 360 }));
    state = maximize(state, "a");
    expect(state.windows.a.restoreBounds).toMatchObject({ x: 100, y: 120, width: 500, height: 360 });
    state = minimize(state, "a");
    expect(state.windows.a.status).toBe("minimized");
    expect(state.windows.a.restoreStatus).toBe("maximized");
    expect(state.windows.a.restoreBounds).not.toBeNull();
    state = restore(state, "a");
    expect(state.windows.a.status).toBe("maximized");
    expect(state.windows.a.restoreBounds).not.toBeNull();
    expect(validateWindowManagerState(state)).toEqual([]);
  });

  it("maximized → close → reopen：恢复 normal，回到原始正常几何", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { x: 100, y: 120, width: 500, height: 360 }));
    state = maximize(state, "a");
    state = close(state, "a");
    expect(state.windows.a.restoreBounds).toBeNull();
    const reopened = open(state, baseInput("a"));
    expect(reopened.windows.a.status).toBe("normal");
    expect(reopened.windows.a.x).toBe(100);
    expect(reopened.windows.a.width).toBe(500);
  });

  it("maximized → minimize → close → reopen：恢复 normal，回到原始正常几何", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { x: 100, y: 120, width: 500, height: 360 }));
    state = maximize(state, "a");
    state = minimize(state, "a");
    state = close(state, "a");
    expect(state.windows.a.status).toBe("closed");
    const reopened = open(state, baseInput("a"));
    expect(reopened.windows.a.status).toBe("normal");
    expect(reopened.windows.a.x).toBe(100);
    expect(reopened.windows.a.width).toBe(500);
  });

  it("normal → minimize → close → reopen：restoreStatus=normal，保留原始正常几何", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { x: 70, y: 90, width: 420, height: 280 }));
    state = minimize(state, "a");
    expect(state.windows.a.restoreStatus).toBe("normal");
    state = close(state, "a");
    expect(state.windows.a.status).toBe("closed");
    const reopened = open(state, baseInput("a"));
    expect(reopened.windows.a.status).toBe("normal");
    expect(reopened.windows.a.x).toBe(70);
    expect(reopened.windows.a.y).toBe(90);
    expect(reopened.windows.a.width).toBe(420);
    expect(reopened.windows.a.height).toBe(280);
  });

  it("maximize 已 maximized / minimized / closed 无效", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = maximize(state, "a");
    expect(maximize(state, "a")).toBe(state);
    const minimized = minimize(state, "a");
    expect(maximize(minimized, "a")).toBe(minimized);
    const closed = close(minimized, "a");
    expect(maximize(closed, "a")).toBe(closed);
  });

  it("minimize 当前活动窗口：焦点回退到栈顶", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = openWindow(state, baseInput("b"));
    state = minimize(state, "b");
    expect(state.order).toEqual(["a"]);
    expect(state.activeId).toBe("a");
  });
});

describe("move / resize", () => {
  it("仅 normal 窗口可移动；minimized 不改变几何", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = minimize(state, "a");
    expect(move(state, "a", 300, 300)).toBe(state);
    const restored = restore(state, "a");
    const moved = move(restored, "a", 300, 300);
    expect(moved.windows.a.x).toBe(300);
    expect(moved.windows.a.y).toBe(300);
  });

  it("resize 宽高必须有限且大于零；非法参数原样返回", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    expect(resize(state, "a", NaN, 200)).toBe(state);
    expect(resize(state, "a", -10, 200)).toBe(state);
    const resized = resize(state, "a", 480, 320);
    expect(resized.windows.a.width).toBe(480);
    expect(resized.windows.a.height).toBe(320);
  });

  it("move 非法坐标原样返回", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    expect(move(state, "a", Infinity, 0)).toBe(state);
    expect(move(state, "a", NaN, 0)).toBe(state);
  });
});

describe("validateWindowManagerState 不变量", () => {
  it("合法状态返回空违规", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a"));
    state = openWindow(state, baseInput("b"));
    expect(validateWindowManagerState(state)).toEqual([]);
  });

  it("检出 order 重复 ID", () => {
    const state: WindowManagerState = {
      windows: { a: { ...baseInstance("a"), status: "normal" } },
      order: ["a", "a"],
      activeId: "a",
    };
    expect(validateWindowManagerState(state).some((i) => i.message.includes("重复"))).toBe(true);
  });

  it("检出 order 中不存在的窗口", () => {
    const state: WindowManagerState = { windows: {}, order: ["ghost"], activeId: null };
    expect(validateWindowManagerState(state).some((i) => i.message.includes("不存在"))).toBe(true);
  });

  it("检出非可见窗口进入 order", () => {
    const state: WindowManagerState = {
      windows: { a: { ...baseInstance("a"), status: "minimized" } },
      order: ["a"],
      activeId: "a",
    };
    expect(validateWindowManagerState(state).some((i) => i.message.includes("非可见"))).toBe(true);
  });

  it("检出可见窗口未进入 order", () => {
    const state: WindowManagerState = {
      windows: { a: { ...baseInstance("a"), status: "normal" } },
      order: [],
      activeId: null,
    };
    expect(validateWindowManagerState(state).some((i) => i.message.includes("未进入 order"))).toBe(true);
  });

  it("检出 activeId 不在 order", () => {
    const state: WindowManagerState = {
      windows: { a: { ...baseInstance("a"), status: "normal" } },
      order: ["a"],
      activeId: "b",
    };
    expect(validateWindowManagerState(state).some((i) => i.message.includes("activeId"))).toBe(true);
  });
});

describe("不可变性", () => {
  it("纯函数不修改传入状态", () => {
    const source = createEmptyState();
    const input = baseInput("a");
    const next = open(source, input);
    expect(source.windows).toEqual({});
    expect(source.order).toEqual([]);
    expect(source.activeId).toBeNull();
    expect(next).not.toBe(source);
  });

  it("更新后原实例几何不被共享改写", () => {
    let state = createEmptyState();
    state = openWindow(state, baseInput("a", { width: 400 }));
    const first = state.windows.a;
    const resized = resize(state, "a", 520, 340);
    expect(first.width).toBe(400);
    expect(resized.windows.a.width).toBe(520);
  });
});

function baseInstance(id: string) {
  return {
    id,
    appType: "chat",
    instanceId: id,
    title: id,
    x: 50,
    y: 60,
    width: 400,
    height: 300,
    restoreBounds: null,
    restoreStatus: null,
  };
}
