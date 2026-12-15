import { describe, it, expect } from "vitest";
import { validateStory, getStateAtFrame } from "./reducer";
import {
  AppRegistry,
  aiclientDefinition,
  browserDefinition,
  fileExplorerDefinition,
  remoteControlDefinition,
} from "@dss/app-runtime";
import type {
  AIClientState,
  BrowserState,
  FileExplorerState,
  RemoteControlState,
} from "@dss/app-runtime";
import { validateStorySchema } from "@dss/story-schema";
import type { StoryFile } from "@dss/core";

function makeRegistry(): AppRegistry {
  const registry = new AppRegistry();
  registry.register(aiclientDefinition);
  registry.register(browserDefinition);
  registry.register(fileExplorerDefinition);
  registry.register(remoteControlDefinition);
  return registry;
}

const homePage = { type: "home" as const, data: { greeting: "Hello" } };
const articlePage = {
  type: "article" as const,
  data: { title: "文章", author: "作者", paragraphs: ["第一段"] },
};

function makeChainStory(): StoryFile {
  return {
    schemaVersion: "1.0",
    theme: "windows-11",
    meta: { title: "M2.2 链路", fps: 30, width: 1920, height: 1080 },
    desktop: { icons: [] },
    scene: {
      id: "scene-m22",
      durationFrames: 1800,
      windows: [
        {
          id: "ai",
          app: "aiclient",
          title: "AI",
          x: 60,
          y: 60,
          w: 420,
          h: 360,
          visible: true,
          z: 10,
        },
        {
          id: "br",
          app: "browser",
          title: "浏览器",
          x: 520,
          y: 60,
          w: 500,
          h: 320,
          visible: true,
          z: 11,
        },
        {
          id: "fe",
          app: "file-explorer",
          title: "文件",
          x: 60,
          y: 440,
          w: 380,
          h: 280,
          visible: true,
          z: 12,
        },
        {
          id: "rc",
          app: "remote-control",
          title: "远程",
          x: 500,
          y: 420,
          w: 440,
          h: 280,
          visible: true,
          z: 13,
        },
      ],
      events: [
        {
          id: "ai-c1",
          frame: 10,
          priority: 0,
          type: "aiclient.create-conversation",
          target: "ai",
          payload: { id: "c1", title: "会话一" },
        },
        {
          id: "ai-m1",
          frame: 20,
          priority: 0,
          type: "aiclient.message",
          target: "ai",
          payload: {
            conversationId: "c1",
            message: { id: "m1", role: "user", blocks: [{ type: "text", content: "你好" }] },
          },
        },
        {
          id: "br-t1",
          frame: 10,
          priority: 0,
          type: "browser.open-tab",
          target: "br",
          payload: { id: "t1", title: "主页", url: "https://example.com", page: homePage },
        },
        {
          id: "br-p1",
          frame: 20,
          priority: 0,
          type: "browser.set-page",
          target: "br",
          payload: { page: articlePage, loading: false },
        },
        {
          id: "fe-e1",
          frame: 10,
          priority: 0,
          type: "file.create",
          target: "fe",
          payload: { entry: { id: "f1", name: "a.txt", type: "file", parentId: null, size: 1024 } },
        },
        {
          id: "fe-s1",
          frame: 20,
          priority: 0,
          type: "file.select",
          target: "fe",
          payload: { ids: ["f1"] },
        },
        {
          id: "rc-c1",
          frame: 10,
          priority: 0,
          type: "remote.connect",
          target: "rc",
          payload: { device: { name: "Guest-PC", id: "g-1" } },
        },
        {
          id: "rc-s1",
          frame: 20,
          priority: 0,
          type: "remote.succeeded",
          target: "rc",
          payload: { placeholderSceneId: "scene-a" },
        },
      ],
    },
  };
}

describe("M2.2 完整链路：Story JSON → Schema → Runtime → toCommand → reduce → AppState", () => {
  const registry = makeRegistry();

  it("事件 payload 通过 Zod 结构校验", () => {
    expect(validateStorySchema(makeChainStory()).ok).toBe(true);
  });

  it("语义校验无未注册/越界目标", () => {
    expect(validateStory(makeChainStory(), registry)).toEqual([]);
  });

  it("AI Client 链路：会话与消息落地", () => {
    const state = getStateAtFrame(makeChainStory(), 30, registry);
    const ai = state.apps["ai"].state as AIClientState;
    expect(ai.conversations).toHaveLength(1);
    expect(ai.conversations[0].messages).toHaveLength(1);
    expect(ai.conversations[0].messages[0].blocks[0]).toEqual({ type: "text", content: "你好" });
  });

  it("Browser 链路：标签页与文章页面落地", () => {
    const state = getStateAtFrame(makeChainStory(), 30, registry);
    const br = state.apps["br"].state as BrowserState;
    expect(br.tabs).toHaveLength(1);
    expect(br.tabs[0].page).toEqual(articlePage);
    expect(br.tabs[0].loading).toBe(false);
  });

  it("File Explorer 链路：条目创建与选中落地", () => {
    const state = getStateAtFrame(makeChainStory(), 30, registry);
    const fe = state.apps["fe"].state as FileExplorerState;
    expect(fe.entries).toHaveLength(1);
    expect(fe.selectedIds).toEqual(["f1"]);
  });

  it("Remote Control 链路：连接成功并挂占位场景", () => {
    const state = getStateAtFrame(makeChainStory(), 30, registry);
    const rc = state.apps["rc"].state as RemoteControlState;
    expect(rc.connectionStatus).toBe("connected");
    expect(rc.device.name).toBe("Guest-PC");
    expect(rc.viewport.placeholderSceneId).toBe("scene-a");
  });
});

describe("M2.2 双实例隔离", () => {
  it("两个 Browser 实例：A 的标签页不进 B", () => {
    const registry = makeRegistry();
    const story: StoryFile = {
      schemaVersion: "1.0",
      theme: "windows-11",
      meta: { title: "双浏览器", fps: 30, width: 1920, height: 1080 },
      desktop: { icons: [] },
      scene: {
        id: "scene-iso",
        durationFrames: 1800,
        windows: [
          {
            id: "br-a",
            app: "browser",
            title: "A",
            x: 60,
            y: 60,
            w: 400,
            h: 300,
            visible: true,
            z: 10,
          },
          {
            id: "br-b",
            app: "browser",
            title: "B",
            x: 500,
            y: 60,
            w: 400,
            h: 300,
            visible: true,
            z: 11,
          },
        ],
        events: [
          {
            id: "a-tab",
            frame: 10,
            priority: 0,
            type: "browser.open-tab",
            target: "br-a",
            payload: { id: "t1", title: "A 页", url: "https://a", page: homePage },
          },
        ],
      },
    };
    const state = getStateAtFrame(story, 20, registry);
    const a = state.apps["br-a"].state as BrowserState;
    const b = state.apps["br-b"].state as BrowserState;
    expect(a.tabs).toHaveLength(1);
    expect(b.tabs).toHaveLength(0);
  });

  it("两个 File Explorer 实例：A 创建的条目不进 B", () => {
    const registry = makeRegistry();
    const story: StoryFile = {
      schemaVersion: "1.0",
      theme: "windows-11",
      meta: { title: "双文件", fps: 30, width: 1920, height: 1080 },
      desktop: { icons: [] },
      scene: {
        id: "scene-iso2",
        durationFrames: 1800,
        windows: [
          {
            id: "fe-a",
            app: "file-explorer",
            title: "A",
            x: 60,
            y: 60,
            w: 380,
            h: 280,
            visible: true,
            z: 10,
          },
          {
            id: "fe-b",
            app: "file-explorer",
            title: "B",
            x: 480,
            y: 60,
            w: 380,
            h: 280,
            visible: true,
            z: 11,
          },
        ],
        events: [
          {
            id: "a-file",
            frame: 10,
            priority: 0,
            type: "file.create",
            target: "fe-a",
            payload: { entry: { id: "f1", name: "a.txt", type: "file", parentId: null } },
          },
        ],
      },
    };
    const state = getStateAtFrame(story, 20, registry);
    const a = state.apps["fe-a"].state as FileExplorerState;
    const b = state.apps["fe-b"].state as FileExplorerState;
    expect(a.entries).toHaveLength(1);
    expect(b.entries).toHaveLength(0);
  });

  it("两个 AI Client 实例：A 的会话与生成状态不进 B", () => {
    const registry = makeRegistry();
    const story: StoryFile = {
      schemaVersion: "1.0",
      theme: "windows-11",
      meta: { title: "双 AI", fps: 30, width: 1920, height: 1080 },
      desktop: { icons: [] },
      scene: {
        id: "scene-iso3",
        durationFrames: 1800,
        windows: [
          {
            id: "ai-a",
            app: "aiclient",
            title: "A",
            x: 60,
            y: 60,
            w: 400,
            h: 300,
            visible: true,
            z: 10,
          },
          {
            id: "ai-b",
            app: "aiclient",
            title: "B",
            x: 500,
            y: 60,
            w: 400,
            h: 300,
            visible: true,
            z: 11,
          },
        ],
        events: [
          {
            id: "a-conv",
            frame: 10,
            priority: 0,
            type: "aiclient.create-conversation",
            target: "ai-a",
            payload: { id: "c1", title: "A 会话" },
          },
          {
            id: "a-gen",
            frame: 20,
            priority: 0,
            type: "aiclient.generation",
            target: "ai-a",
            payload: { conversationId: "c1", status: "generating" },
          },
        ],
      },
    };
    const state = getStateAtFrame(story, 30, registry);
    const a = state.apps["ai-a"].state as AIClientState;
    const b = state.apps["ai-b"].state as AIClientState;
    expect(a.conversations).toHaveLength(1);
    expect(a.conversations[0].generationStatus).toBe("generating");
    expect(b.conversations).toHaveLength(0);
  });

  it("两个 Remote Control 实例：A 的连接状态与视口配置不进 B", () => {
    const registry = makeRegistry();
    const story: StoryFile = {
      schemaVersion: "1.0",
      theme: "windows-11",
      meta: { title: "双远程", fps: 30, width: 1920, height: 1080 },
      desktop: { icons: [] },
      scene: {
        id: "scene-iso4",
        durationFrames: 1800,
        windows: [
          {
            id: "rc-a",
            app: "remote-control",
            title: "A",
            x: 60,
            y: 60,
            w: 400,
            h: 300,
            visible: true,
            z: 10,
          },
          {
            id: "rc-b",
            app: "remote-control",
            title: "B",
            x: 500,
            y: 60,
            w: 400,
            h: 300,
            visible: true,
            z: 11,
          },
        ],
        events: [
          {
            id: "a-connect",
            frame: 10,
            priority: 0,
            type: "remote.connect",
            target: "rc-a",
            payload: { device: { name: "Guest-A", id: "g-a" } },
          },
          {
            id: "a-viewport",
            frame: 20,
            priority: 0,
            type: "remote.set-viewport",
            target: "rc-a",
            payload: { scaleMode: "actual", placeholderSceneId: "scene-x" },
          },
        ],
      },
    };
    const state = getStateAtFrame(story, 30, registry);
    const a = state.apps["rc-a"].state as RemoteControlState;
    const b = state.apps["rc-b"].state as RemoteControlState;
    expect(a.connectionStatus).toBe("connecting");
    expect(a.viewport.scaleMode).toBe("actual");
    expect(a.viewport.placeholderSceneId).toBe("scene-x");
    expect(b.connectionStatus).toBe("disconnected");
    expect(b.viewport.scaleMode).toBe("fit");
    expect(b.viewport.placeholderSceneId).toBeNull();
  });
});
