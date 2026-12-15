import { describe, it, expect } from "vitest";
import {
  AppRegistry,
  chatDefinition,
  notepadDefinition,
  logtableDefinition,
} from "@dss/app-runtime";
import { validateStory } from "@dss/story-runtime";
import type { StoryFile } from "@dss/core";
import demo from "./win11.demo.story.json";

describe("Win11 演示样例协议校验", () => {
  it("经注册表校验无错误", () => {
    const registry = new AppRegistry();
    registry.register(chatDefinition);
    registry.register(notepadDefinition);
    registry.register(logtableDefinition);
    const errs = validateStory(demo as unknown as StoryFile, registry);
    expect(errs).toEqual([]);
  });

  it("画布为 1920×1080 逻辑尺寸，主题为 windows-11", () => {
    expect(demo.theme).toBe("windows-11");
    expect(demo.meta.width).toBe(1920);
    expect(demo.meta.height).toBe(1080);
  });
});
