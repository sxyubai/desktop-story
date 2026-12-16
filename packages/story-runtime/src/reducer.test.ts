import { describe, it, expect, vi } from "vitest";
import {
  validateStory,
  initialState,
  sortEvents,
  getStateAtFrame,
} from "./reducer";
import {
  AppRegistry,
  chatDefinition,
  notepadDefinition,
  logtableDefinition,
} from "@dss/app-runtime";
import type { ChatState } from "@dss/app-runtime";
import { secondsToFrames, framesToSeconds, assertFrame } from "@dss/core";
import type { StoryFile } from "@dss/core";
import { validateStorySchema, migrateLegacyStory } from "@dss/story-schema";

/** 构造一个注册了全部内置应用的注册表。 */
function makeRegistry(): AppRegistry {
  const registry = new AppRegistry();
  registry.register(chatDefinition);
  registry.register(notepadDefinition);
  registry.register(logtableDefinition);
  return registry;
}

function makeStory(overrides: Partial<StoryFile["scene"]> = {}): StoryFile {
  return {
    schemaVersion: "1.0",
    theme: "windows-xp",
    meta: { title: "测试", fps: 30, width: 1920, height: 1080, clock: "2004/10/11 22:47" },
    desktop: { icons: [] },
    scene: {
      id: "scene-001",
      durationFrames: 1800,
      windows: [
        {
          id: "qq",
          app: "chat",
          title: "房东",
          x: 60,
          y: 110,
          w: 470,
          h: 300,
          visible: true,
          z: 10,
        },
      ],
      events: [
        {
          id: "e1",
          frame: 60,
          priority: 0,
          type: "chat.receive",
          target: "qq",
          payload: { who: "other", text: "房租 600" },
        },
        {
          id: "e2",
          frame: 300,
          priority: 0,
          type: "chat.send",
          target: "qq",
          payload: { who: "me", text: "只有 190" },
        },
      ],
      ...overrides,
    },
  };
}

describe("时间转换", () => {
  it("30fps 下 1 秒 = 30 帧", () => {
    expect(secondsToFrames(1, 30)).toBe(30);
  });
  it("30fps 下 60 秒 = 1800 帧", () => {
    expect(secondsToFrames(60, 30)).toBe(1800);
  });
  it("framesToSeconds / secondsToFrames 基本往返", () => {
    for (const f of [0, 30, 180, 1800]) {
      expect(secondsToFrames(framesToSeconds(f, 30), 30)).toBe(f);
    }
  });
  it("非负整数帧号断言：负数与非整数被拒绝", () => {
    expect(() => assertFrame(-1)).toThrow();
    expect(() => assertFrame(1.5)).toThrow();
    expect(() => assertFrame(0)).not.toThrow();
  });
});

describe("事件排序", () => {
  it("同帧按 priority 升序，priority 相同按 id 稳定排序", () => {
    const events = [
      { id: "b", frame: 10, priority: 1, type: "chat.send" as const, target: "qq", payload: {} },
      { id: "a", frame: 10, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
      { id: "c", frame: 10, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
      { id: "d", frame: 20, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
    ];
    expect(sortEvents(events).map((e) => e.id)).toEqual(["a", "c", "b", "d"]);
  });

  it("原始数组顺序不同，排序结果一致", () => {
    const first = sortEvents([
      { id: "x", frame: 5, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
      { id: "y", frame: 1, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
    ]);
    const second = sortEvents([
      { id: "y", frame: 1, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
      { id: "x", frame: 5, priority: 0, type: "chat.send" as const, target: "qq", payload: {} },
    ]);
    expect(first).toEqual(second);
  });
});

describe("validateStory 语义校验", () => {
  const registry = makeRegistry();
  it("合法剧情返回空错误列表", () => {
    expect(validateStory(makeStory(), registry)).toEqual([]);
  });

  it("事件目标未在窗口声明时报错", () => {
    const story = makeStory({
      events: [
        { id: "g", frame: 1, priority: 0, type: "chat.receive", target: "ghost", payload: {} },
      ],
    });
    expect(validateStory(story, registry).some((e) => e.message.includes("ghost"))).toBe(true);
  });

  it("同一场景内重复 event id 被拒绝", () => {
    const story = makeStory({
      events: [
        { id: "dup", frame: 1, priority: 0, type: "chat.receive", target: "qq", payload: {} },
        { id: "dup", frame: 2, priority: 0, type: "chat.receive", target: "qq", payload: {} },
      ],
    });
    expect(validateStory(story, registry).some((e) => e.message.includes("重复"))).toBe(true);
  });

  it("事件帧超出场景时长被拒绝", () => {
    const story = makeStory({
      events: [
        { id: "oob", frame: 1800, priority: 0, type: "chat.receive", target: "qq", payload: { who: "other", text: "x" } },
      ],
    });
    expect(validateStory(story, registry).some((e) => e.message.includes("超出场景"))).toBe(true);
  });

  it("边界帧 1799 合法，1800 越界（有效帧 0～1799）", () => {
    const last = makeStory({
      events: [
        { id: "last", frame: 1799, priority: 0, type: "chat.receive", target: "qq", payload: { who: "other", text: "x" } },
      ],
    });
    expect(validateStory(last, registry)).toEqual([]);

    const overflow = makeStory({
      events: [
        { id: "overflow", frame: 1800, priority: 0, type: "chat.receive", target: "qq", payload: { who: "other", text: "x" } },
      ],
    });
    expect(validateStory(overflow, registry).some((e) => e.message.includes("超出场景"))).toBe(true);
  });

  it("未注册应用报错", () => {
    const empty = new AppRegistry();
    expect(validateStory(makeStory(), empty).some((e) => e.message.includes("未注册"))).toBe(true);
  });
});

describe("getStateAtFrame 确定性", () => {
  const registry = makeRegistry();
  it("同一帧多次计算结果一致", () => {
    const story = makeStory();
    expect(getStateAtFrame(story, 300, registry)).toEqual(getStateAtFrame(story, 300, registry));
  });

  it("不修改传入的 Story 数据", () => {
    const story = makeStory();
    const before = JSON.stringify(story);
    getStateAtFrame(story, 150, registry);
    expect(JSON.stringify(story)).toBe(before);
  });

  it("按帧追加消息：60 帧前为空，300 帧前一条，之后两条", () => {
    const story = makeStory();
    const messages = (id: string, f: number) =>
      (getStateAtFrame(story, f, registry).apps[id].state as ChatState).messages;
    expect(messages("qq", 30)).toHaveLength(0);
    expect(messages("qq", 100)).toHaveLength(1);
    expect(messages("qq", 400)).toHaveLength(2);
  });

  it("随机顺序 seek，两次第 180 帧状态一致", () => {
    const story = makeStory();
    getStateAtFrame(story, 180, registry);
    getStateAtFrame(story, 30, registry);
    getStateAtFrame(story, 240, registry);
    const a = getStateAtFrame(story, 180, registry);
    getStateAtFrame(story, 0, registry);
    const b = getStateAtFrame(story, 180, registry);
    expect(a).toEqual(b);
  });

  it("initialState 为注册应用填充初始状态", () => {
    const state = initialState(makeStory(), registry);
    expect(state.apps["qq"]).toBeDefined();
    expect((state.apps["qq"].state as ChatState).messages).toEqual([]);
  });
});

describe("多实例状态隔离", () => {
  it("两个同类型 Chat 实例互不影响", () => {
    const registry = makeRegistry();
    const story: StoryFile = {
      schemaVersion: "1.0",
      theme: "windows-xp",
      meta: { title: "双聊天", fps: 30, width: 1920, height: 1080 },
      desktop: { icons: [] },
      scene: {
        id: "scene-001",
        durationFrames: 1800,
        windows: [
          { id: "chat-001", app: "chat", title: "A", x: 60, y: 110, w: 470, h: 300, visible: true, z: 10 },
          { id: "chat-002", app: "chat", title: "B", x: 610, y: 110, w: 470, h: 300, visible: true, z: 11 },
        ],
        events: [
          { id: "m1", frame: 10, priority: 0, type: "chat.receive", target: "chat-001", payload: { who: "other", text: "只给 A" } },
        ],
      },
    };
    const state = getStateAtFrame(story, 20, registry);
    const a = state.apps["chat-001"].state as ChatState;
    const b = state.apps["chat-002"].state as ChatState;
    expect(a.messages).toHaveLength(1);
    expect(b.messages).toHaveLength(0);
  });
});

describe("多 Registry 隔离", () => {
  it("两个 Registry 注册同名应用互不影响", () => {
    const r1 = new AppRegistry();
    const r2 = new AppRegistry();
    r1.register(chatDefinition);
    // r2 不注册 chat
    expect(r1.has("chat")).toBe(true);
    expect(r2.has("chat")).toBe(false);
    expect(r1.list()).toEqual(["chat"]);
    expect(r2.list()).toEqual([]);
  });

  it("不同 Registry 产生不同执行环境", () => {
    const registry = makeRegistry();
    const empty = new AppRegistry();
    const story = makeStory();
    const withApp = getStateAtFrame(story, 100, registry);
    const withoutApp = getStateAtFrame(story, 100, empty);
    expect(withApp.apps["qq"].state as ChatState).toBeDefined();
    expect(withoutApp.apps["qq"]).toBeUndefined();
  });
});

describe("Schema 校验", () => {
  it("合法样例通过 Zod 校验", () => {
    const res = validateStorySchema(makeStory());
    expect(res.ok).toBe(true);
  });

  it("非法帧号返回带字段路径的错误", () => {
    const legacy = makeStory();
    const events = legacy.scene.events.map((e) => ({ ...e }));
    (events[0] as Record<string, unknown>).frame = -2;
    const bad = { ...legacy, scene: { ...legacy.scene, events } };
    const res = validateStorySchema(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues[0].path).toContain("frame");
  });
});

describe("旧版样例迁移", () => {
  const legacy = {
    version: "1.0",
    theme: "windows-xp",
    meta: { title: "旧版", fps: 24, clock: "2004/10/11" },
    desktop: { icons: [] },
    scene: {
      id: "scene-001",
      duration: 60,
      windows: [
        { id: "qq", app: "chat", title: "房东", x: 60, y: 110, w: 470, h: 300, visible: true, z: 10 },
      ],
      events: [
        { time: 2.0, type: "chat.receive", target: "qq", payload: { who: "other", text: "A" } },
        { time: 10.0, type: "chat.send", target: "qq", payload: { who: "me", text: "B" } },
      ],
    },
  };

  it("60 秒迁移为 1800 帧，事件时间顺序保留", () => {
    const migrated = migrateLegacyStory(legacy, { fps: 30 });
    expect(migrated.scene.durationFrames).toBe(1800);
    expect(migrated.scene.events.map((e) => e.frame)).toEqual([60, 300]);
    expect(migrated.scene.events.map((e) => (e.payload as { text: string }).text)).toEqual(["A", "B"]);
  });

  it("迁移后文档通过 Zod 校验", () => {
    expect(validateStorySchema(migrateLegacyStory(legacy, { fps: 30 })).ok).toBe(true);
  });
});

describe("M1.1.3-C 窗口事件接入", () => {
  const registry = makeRegistry();

  it("初始迁移：可见窗口 normal 入 order，不可见 closed 不入 order", () => {
    const story = makeStory({
      windows: [
        { id: "qq", app: "chat", title: "A", x: 60, y: 110, w: 470, h: 300, visible: true, z: 10 },
        { id: "hidden", app: "notepad", title: "B", x: 60, y: 200, w: 360, h: 180, visible: false, z: 11 },
      ],
      events: [],
    });
    const state = getStateAtFrame(story, 0, registry);
    const wm = state.desktop.windows;
    expect(wm.windows.qq.status).toBe("normal");
    expect(wm.windows.hidden.status).toBe("closed");
    expect(wm.order).toEqual(["qq"]);
    expect(wm.activeId).toBe("qq");
  });

  it("多窗口按层级排序，focus 置顶并切换 activeId", () => {
    const story = makeStory({
      windows: [
        { id: "a", app: "chat", title: "A", x: 60, y: 110, w: 400, h: 300, visible: true, z: 10 },
        { id: "b", app: "chat", title: "B", x: 610, y: 110, w: 400, h: 300, visible: true, z: 11 },
      ],
      events: [{ id: "f", frame: 10, priority: 0, type: "window.focus", target: "a", payload: {} }],
    });
    const state = getStateAtFrame(story, 10, registry);
    const wm = state.desktop.windows;
    expect(wm.order).toEqual(["b", "a"]);
    expect(wm.activeId).toBe("a");
  });

  it("maximize → minimize → restore 状态迁移正确，minimized 不入 order", () => {
    const story = makeStory({
      events: [
        { id: "mx", frame: 10, priority: 0, type: "window.maximize", target: "qq", payload: {} },
        { id: "mn", frame: 20, priority: 0, type: "window.minimize", target: "qq", payload: {} },
        { id: "rs", frame: 30, priority: 0, type: "window.restore", target: "qq", payload: {} },
      ],
    });
    const maximized = getStateAtFrame(story, 10, registry).desktop.windows.windows.qq;
    expect(maximized.status).toBe("maximized");

    const minimized = getStateAtFrame(story, 20, registry).desktop.windows;
    expect(minimized.windows.qq.status).toBe("minimized");
    expect(minimized.order).toEqual([]);
    expect(minimized.activeId).toBeNull();

    const restored = getStateAtFrame(story, 30, registry).desktop.windows;
    // maximized → minimize(restoreStatus=maximized) → restore：回到 maximized，保留 restoreBounds
    expect(restored.windows.qq.status).toBe("maximized");
    expect(restored.order).toEqual(["qq"]);
  });

  it("窗口操作不回写 AppState，应用归约不改窗口状态", () => {
    const story = makeStory({
      events: [
        { id: "recv", frame: 10, priority: 0, type: "chat.receive", target: "qq", payload: { who: "other", text: "第一条" } },
        { id: "mx", frame: 20, priority: 0, type: "window.maximize", target: "qq", payload: {} },
        { id: "mn", frame: 30, priority: 0, type: "window.minimize", target: "qq", payload: {} },
      ],
    });
    const afterRecv = getStateAtFrame(story, 10, registry);
    const beforeOps = (afterRecv.apps.qq.state as ChatState).messages;
    const afterOps = getStateAtFrame(story, 30, registry);
    expect((afterOps.apps.qq.state as ChatState).messages).toEqual(beforeOps);
    // 应用归约不改变窗口层级 / 焦点
    expect(afterRecv.desktop.windows.order).toEqual(["qq"]);
    expect(afterRecv.desktop.windows.activeId).toBe("qq");
  });
});

describe("M1.1.3-C AppState 生命周期", () => {
  const registry = makeRegistry();

  it("关闭后重开：消息保留，AppState 不被重新初始化", () => {
    const story = makeStory({
      events: [
        { id: "recv", frame: 10, priority: 0, type: "chat.receive", target: "qq", payload: { who: "other", text: "别丢" } },
        { id: "cl", frame: 20, priority: 0, type: "window.close", target: "qq", payload: {} },
        { id: "op", frame: 30, priority: 0, type: "window.open", target: "qq", payload: {} },
      ],
    });
    const closed = getStateAtFrame(story, 20, registry);
    expect(closed.desktop.windows.windows.qq.status).toBe("closed");
    expect(closed.desktop.windows.order).not.toContain("qq");
    // 关闭期间 AppState 仍在表中
    expect(closed.apps.qq).toBeDefined();
    expect((closed.apps.qq.state as ChatState).messages).toHaveLength(1);

    const reopened = getStateAtFrame(story, 30, registry);
    expect(reopened.desktop.windows.windows.qq.status).toBe("normal");
    expect(reopened.desktop.windows.order).toContain("qq");
    expect((reopened.apps.qq.state as ChatState).messages).toHaveLength(1);
  });

  it("重开不重复调用 createInitialState", () => {
    const spy = vi.spyOn(chatDefinition, "createInitialState");
    const story = makeStory({
      events: [
        { id: "recv", frame: 10, priority: 0, type: "chat.receive", target: "qq", payload: { who: "other", text: "x" } },
        { id: "cl", frame: 20, priority: 0, type: "window.close", target: "qq", payload: {} },
        { id: "op", frame: 30, priority: 0, type: "window.open", target: "qq", payload: {} },
      ],
    });
    getStateAtFrame(story, 30, registry);
    // 仅初始化阶段为 qq 创建一次；close/reopen 不再次初始化
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("未知 target 窗口事件与未注册应用保持状态不变", () => {
    const story = makeStory({
      events: [
        { id: "ghost", frame: 10, priority: 0, type: "window.close", target: "ghost", payload: {} },
      ],
    });
    const before = getStateAtFrame(story, 0, registry);
    const after = getStateAtFrame(story, 10, registry);
    expect(after.desktop.windows).toEqual(before.desktop.windows);

    const empty = new AppRegistry();
    const storyNoApp = makeStory();
    const state = getStateAtFrame(storyNoApp, 10, empty);
    expect(state.apps.qq).toBeUndefined();
  });

  it("确定性：close → reopen 序列任意帧 seek 结果一致", () => {
    const story = makeStory({
      events: [
        { id: "cl", frame: 20, priority: 0, type: "window.close", target: "qq", payload: {} },
        { id: "op", frame: 30, priority: 0, type: "window.open", target: "qq", payload: {} },
      ],
    });
    getStateAtFrame(story, 30, registry);
    getStateAtFrame(story, 5, registry);
    const a = getStateAtFrame(story, 30, registry);
    getStateAtFrame(story, 0, registry);
    const b = getStateAtFrame(story, 30, registry);
    expect(a).toEqual(b);
  });

  it("open 新建窗口（payload 详情）创建 WM 实例与 AppState", () => {
    const story = makeStory({
      windows: [
        { id: "qq", app: "chat", title: "A", x: 60, y: 110, w: 470, h: 300, visible: true, z: 10 },
      ],
      events: [
        {
          id: "new",
          frame: 10,
          priority: 0,
          type: "window.open",
          target: "new-1",
          payload: { appType: "chat", title: "新窗", x: 100, y: 100, width: 400, height: 300 },
        },
        { id: "recv", frame: 20, priority: 0, type: "chat.receive", target: "new-1", payload: { who: "other", text: "hi" } },
      ],
    });
    const state = getStateAtFrame(story, 20, registry);
    const inst = state.desktop.windows.windows["new-1"];
    expect(inst?.status).toBe("normal");
    expect(inst?.title).toBe("新窗");
    expect(state.desktop.windows.order).toContain("new-1");
    expect((state.apps["new-1"].state as ChatState).messages).toHaveLength(1);
  });
});

describe("旧版特殊 target 实际行为兼容（测试 Z）", () => {
  const registry = makeRegistry();

  it("candidate.show 更新 Host CandidateState（可见、拼音与候选词落地）", () => {
    const story = makeStory({
      events: [
        {
          id: "cshow",
          frame: 10,
          priority: 0,
          type: "candidate.show",
          target: "candidate",
          payload: { pinyin: "ni", options: ["你好", "泥"] },
        },
      ],
    });
    const state = getStateAtFrame(story, 10, registry);
    expect(state.candidate.visible).toBe(true);
    expect(state.candidate.pinyin).toBe("ni");
    expect(state.candidate.options).toEqual(["你好", "泥"]);
  });

  it("candidate.update 合并更新 Host CandidateState 拼音", () => {
    const story = makeStory({
      events: [
        {
          id: "cshow",
          frame: 10,
          priority: 0,
          type: "candidate.show",
          target: "candidate",
          payload: { pinyin: "ni", options: ["你好"] },
        },
        {
          id: "cupdate",
          frame: 20,
          priority: 0,
          type: "candidate.update",
          target: "candidate",
          payload: { pinyin: "nihao" },
        },
      ],
    });
    const state = getStateAtFrame(story, 20, registry);
    expect(state.candidate.visible).toBe(true);
    expect(state.candidate.pinyin).toBe("nihao");
    expect(state.candidate.options).toEqual(["你好"]);
  });

  it("mouse.move 更新 Host MouseState（末帧落在末关键点）", () => {
    const story = makeStory({
      events: [
        { id: "m1", frame: 5, priority: 0, type: "mouse.move", target: "cursor", payload: { x: 100, y: 200 } },
        { id: "m2", frame: 25, priority: 0, type: "mouse.move", target: "cursor", payload: { x: 300, y: 400 } },
      ],
    });
    const state = getStateAtFrame(story, 30, registry);
    expect(state.mouse.x).toBe(300);
    expect(state.mouse.y).toBe(400);
  });

  it("旧版 cursor / candidate 目标不进入应用实例表，不污染 apps", () => {
    const story = makeStory({
      events: [
        { id: "cs", frame: 10, priority: 0, type: "candidate.show", target: "candidate", payload: { pinyin: "a" } },
        { id: "mv", frame: 10, priority: 0, type: "mouse.move", target: "cursor", payload: { x: 1, y: 2 } },
      ],
    });
    const state = getStateAtFrame(story, 10, registry);
    expect(state.apps.candidate).toBeUndefined();
    expect(state.apps.cursor).toBeUndefined();
  });
});
