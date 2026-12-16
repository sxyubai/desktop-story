import { describe, it, expect } from "vitest";
import {
  AppRegistry,
  chatDefinition,
  notepadDefinition,
  logtableDefinition,
  aiclientDefinition,
  browserDefinition,
  fileExplorerDefinition,
  remoteControlDefinition,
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
  registry.register(browserDefinition);
  registry.register(fileExplorerDefinition);
  registry.register(remoteControlDefinition);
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

  it("Browser 演示事件落地两个标签页，活动标签文章页结束加载态", () => {
    const registry = buildRegistry();
    const state = getStateAtFrame(demo as unknown as StoryFile, 30, registry);
    const br = state.apps["br1"];
    expect(br).toBeDefined();
    const brState = br.state as {
      activeTabId: string | null;
      tabs: Array<{
        id: string;
        title: string;
        url: string;
        loading: boolean;
        page: { type: string; data: Record<string, unknown> };
      }>;
    };
    expect(brState.tabs).toHaveLength(2);
    expect(brState.activeTabId).toBe("t1");
    const t1 = brState.tabs.find((t) => t.id === "t1")!;
    expect(t1.url).toBe("https://example.com/article");
    expect(t1.loading).toBe(false);
    expect(t1.page.type).toBe("article");
    const t2 = brState.tabs.find((t) => t.id === "t2")!;
    expect(t2.page.type).toBe("article");
  });

  it("File Explorer 演示事件落地目录层级，进入文档目录并选中其中文件", () => {
    const registry = buildRegistry();
    const state = getStateAtFrame(demo as unknown as StoryFile, 30, registry);
    const fe = state.apps["fe1"];
    expect(fe).toBeDefined();
    const feState = fe.state as {
      currentDirectoryId: string | null;
      entries: Array<{ id: string; name: string; type: string; parentId: string | null }>;
      selectedIds: string[];
    };
    expect(feState.currentDirectoryId).toBe("d1");
    expect(feState.selectedIds).toEqual(["f2"]);
    const visible = feState.entries.filter((e) => e.parentId === "d1");
    expect(visible.map((e) => e.id)).toEqual(["f2"]);
  });

  it("Remote Control 演示事件落地设备信息、已连接态与占位场景", () => {
    const registry = buildRegistry();
    const state = getStateAtFrame(demo as unknown as StoryFile, 30, registry);
    const rc = state.apps["rc1"];
    expect(rc).toBeDefined();
    const rcState = rc.state as {
      device: { name: string; id: string };
      connectionStatus: string;
      errorMessage: string | null;
      viewport: { scaleMode: string; placeholderSceneId: string | null };
    };
    expect(rcState.device).toEqual({ name: "Guest-PC", id: "g-1" });
    expect(rcState.connectionStatus).toBe("connected");
    expect(rcState.errorMessage).toBeNull();
    expect(rcState.viewport.placeholderSceneId).toBe("scene-xp-01");
    expect(rcState.viewport.scaleMode).toBe("fit");
  });
});
