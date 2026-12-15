import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateStorySchema } from "./schema";

const samplePath = fileURLToPath(
  new URL("../../../apps/studio/src/story/sample.story.json", import.meta.url),
);

function baseStory(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "1.0",
    theme: "windows-xp",
    meta: { title: "测试", fps: 30, width: 1920, height: 1080 },
    desktop: { icons: [] },
    scene: {
      id: "scene-001",
      durationFrames: 1800,
      windows: [
        { id: "qq", app: "chat", title: "房东", x: 60, y: 110, w: 470, h: 300, visible: true, z: 10 },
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
      ],
    },
    ...overrides,
  };
}

describe("样例 story.json", () => {
  it("实际样例通过 Zod 结构校验", () => {
    const story = JSON.parse(readFileSync(samplePath, "utf8"));
    const res = validateStorySchema(story);
    expect(res.ok).toBe(true);
    if (!res.ok) expect(res.issues).toEqual([]);
  });
});

describe("payload 类型校验", () => {
  it("合法聊天 payload 通过", () => {
    expect(validateStorySchema(baseStory()).ok).toBe(true);
  });

  it("聊天 payload 缺少 text 被拒绝", () => {
    const story = baseStory();
    (story.scene.events[0] as Record<string, unknown>).payload = { who: "other" };
    const res = validateStorySchema(story);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues[0].path).toContain("payload");
  });

  it("聊天 payload 非法 who 被拒绝", () => {
    const story = baseStory();
    (story.scene.events[0] as Record<string, unknown>).payload = { who: "ghost", text: "x" };
    expect(validateStorySchema(story).ok).toBe(false);
  });

  it("非法帧号返回带路径的真实错误（核对错误描述）", () => {
    const story = baseStory();
    (story.scene.events[0] as Record<string, unknown>).frame = -2;
    const res = validateStorySchema(story);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.issues[0].path).toContain("frame");
      // 记录真实消息，避免报告中误写为 NaN
      expect(typeof res.issues[0].message).toBe("string");
    }
  });

  it("鼠标移动 payload 缺坐标被拒绝", () => {
    const story = baseStory({
      scene: {
        id: "scene-001",
        durationFrames: 1800,
        windows: [],
        events: [
          { id: "m1", frame: 10, priority: 0, type: "mouse.move", target: "cursor", payload: { x: 100 } },
        ],
      },
    });
    expect(validateStorySchema(story).ok).toBe(false);
  });
});
