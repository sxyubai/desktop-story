import { describe, it, expect, beforeAll } from "vitest";
import { validateStory, initialState, computeState } from "./reducer";
import { registerApp } from "@dss/app-runtime";
import type { StoryFile } from "@dss/core";
import type { AppPlugin, ChatMessage } from "@dss/core";

const chatApp: AppPlugin<{ messages: { who: string; text: string }[] }, ChatMessage> = {
  type: "chat",
  initState: () => ({ messages: [] }),
  reduce: (state, ev) => ({
    messages: [...state.messages, ev.payload as ChatMessage],
  }),
  render: () => null,
};

beforeAll(() => {
  registerApp(chatApp);
});

function makeStory(overrides: Partial<StoryFile["scene"]> = {}): StoryFile {
  return {
    version: "1.0",
    theme: "windows-xp",
    meta: { title: "测试", fps: 24, clock: "2004/10/11 22:47" },
    desktop: { icons: [] },
    scene: {
      id: "scene-001",
      duration: 60,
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
          time: 2,
          type: "chat.receive",
          target: "qq",
          payload: { who: "other", text: "房租 600" },
        },
        {
          time: 10,
          type: "chat.send",
          target: "qq",
          payload: { who: "me", text: "只有 190" },
        },
      ],
      ...overrides,
    },
  };
}

describe("validateStory", () => {
  it("合法剧情返回空错误列表", () => {
    expect(validateStory(makeStory())).toEqual([]);
  });

  it("缺失 theme 报错", () => {
    const bad = makeStory() as unknown as Record<string, unknown>;
    bad.theme = "";
    expect(validateStory(bad as unknown as StoryFile).length).toBeGreaterThan(0);
  });

  it("事件目标未在窗口声明时报错", () => {
    const story = makeStory({
      events: [{ time: 1, type: "chat.receive", target: "ghost", payload: {} }],
    });
    expect(validateStory(story).some((e) => e.includes("ghost"))).toBe(true);
  });
});

describe("computeState 确定性", () => {
  it("同一帧多次计算结果一致", () => {
    const story = makeStory();
    const a = computeState(story, 10);
    const b = computeState(story, 10);
    expect(a).toEqual(b);
  });

  it("不修改传入的 Story 数据", () => {
    const story = makeStory();
    const before = JSON.stringify(story);
    computeState(story, 5);
    expect(JSON.stringify(story)).toBe(before);
  });

  it("按时间追加消息：2 秒后出现第一条，10 秒后出现第二条", () => {
    const story = makeStory();
    const early = computeState(story, 1);
    expect((early.apps["qq"] as { messages: unknown[] }).messages).toHaveLength(0);

    const mid = computeState(story, 5);
    expect((mid.apps["qq"] as { messages: unknown[] }).messages).toHaveLength(1);

    const late = computeState(story, 12);
    expect((late.apps["qq"] as { messages: unknown[] }).messages).toHaveLength(2);
  });

  it("initialState 为注册应用填充初始状态", () => {
    const state = initialState(makeStory());
    expect(state.apps["qq"]).toBeDefined();
    expect((state.apps["qq"] as { messages: unknown[] }).messages).toEqual([]);
  });
});
