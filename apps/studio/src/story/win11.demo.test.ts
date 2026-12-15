import { describe, it, expect } from "vitest";
import {
  AppRegistry,
  chatDefinition,
  notepadDefinition,
  logtableDefinition,
  aiclientDefinition,
} from "@dss/app-runtime";
import { validateStory, getStateAtFrame } from "@dss/story-runtime";
import type { StoryFile } from "@dss/core";
import demo from "./win11.demo.story.json";

function buildRegistry() {
  const registry = new AppRegistry();
  registry.register(chatDefinition);
  registry.register(notepadDefinition);
  registry.register(logtableDefinition);
  registry.register(aiclientDefinition);
  return registry;
}

describe("Win11 演示样例协议校验", () => {
  it("经注册表校验无错误", () => {
    const registry = buildRegistry();
    const errs = validateStory(demo as unknown as StoryFile, registry);
    expect(errs).toEqual([]);
  });

  it("画布为 1920×1080 逻辑尺寸，主题为 windows-11", () => {
    expect(demo.theme).toBe("windows-11");
    expect(demo.meta.width).toBe(1920);
    expect(demo.meta.height).toBe(1080);
  });

  it("AI Client 演示事件在末帧落地会话、用户/助手消息与代码/附件块", () => {
    const registry = buildRegistry();
    const state = getStateAtFrame(demo as unknown as StoryFile, 30, registry);
    const ai = state.apps["ai1"];
    expect(ai).toBeDefined();
    const aiState = ai.state as {
      conversations: Array<{
        id: string;
        title: string;
        generationStatus: string;
        messages: Array<{
          role: string;
          status?: string;
          blocks: Array<{ type: string; language?: string; name?: string; content?: string }>;
        }>;
      }>;
    };
    const conv = aiState.conversations.find((c) => c.id === "conv-1");
    expect(conv).toBeDefined();
    expect(conv?.title).toBe("编程助手");
    expect(conv?.generationStatus).toBe("idle");
    expect(conv?.messages).toHaveLength(2);
    const assistant = conv?.messages.find((m) => m.role === "assistant");
    expect(assistant?.status).toBe("complete");
    expect(assistant?.blocks.some((b) => b.type === "code" && b.language === "ts")).toBe(true);
    expect(assistant?.blocks.some((b) => b.type === "attachment" && b.name === "demo.ts")).toBe(
      true,
    );
  });
});
