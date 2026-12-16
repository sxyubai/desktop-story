import { describe, it, expect } from "vitest";
import {
  AppRegistry,
  chatDefinition,
  aiclientDefinition,
  browserDefinition,
  fileExplorerDefinition,
  remoteControlDefinition,
  type AIClientState,
  type BrowserState,
  type BrowserPage,
  type FileExplorerState,
  type RemoteControlState,
} from "@dss/app-runtime";
import type { EngineState, AppInstanceState } from "@dss/story-runtime";
import type { WindowManagerState, WindowInstance } from "@dss/window-manager";
import {
  createPreviewState,
  clonePreviewState,
  createPreviewAppInstance,
  applyPreviewAppCommand,
  ensurePreviewMessageId,
} from "./previewState";

function mkWin(id: string, x: number): WindowInstance {
  return {
    id,
    appType: "chat",
    instanceId: id,
    title: id,
    x,
    y: 0,
    width: 300,
    height: 200,
    status: "normal",
    restoreBounds: null,
    restoreStatus: null,
  };
}

function mkSnapshot(): EngineState {
  const wm: WindowManagerState = {
    windows: { a: mkWin("a", 10) },
    order: ["a"],
    activeId: "a",
  };
  return {
    desktop: { windows: wm, desktop: { icons: [] } },
    apps: {
      a: {
        appType: "chat",
        instanceId: "a",
        state: { messages: [{ who: "me", text: "hi" }] },
      },
    },
    candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
    mouse: { x: 0, y: 0 },
  };
}

describe("PreviewState 与 EngineState 隔离", () => {
  it("修改预览窗口位置，剧情快照的 WM 状态不变", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    preview.host.desktop.windows.windows.a.x = 999;
    expect(snapshot.desktop.windows.windows.a.x).toBe(10);
  });

  it("向预览消息数组追加元素，剧情快照消息数组不变", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    const messages = (preview.host.apps.a.state as { messages: Array<{ who: string; text: string }> })
      .messages;
    messages.push({ who: "ai", text: "echo" });
    expect((snapshot.apps.a.state as { messages: unknown[] }).messages).toHaveLength(1);
  });

  it("修改消息对象字段，剧情快照中的消息记录不变", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    const msg = (preview.host.apps.a.state as { messages: Array<{ who: string; text: string }> })
      .messages[0];
    msg.text = "mutated";
    expect((snapshot.apps.a.state as { messages: Array<{ text: string }> }).messages[0].text).toBe(
      "hi",
    );
  });

  it("预览 UI 态独立于快照，不回写剧情", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    preview.ui.startMenuOpen = true;
    preview.ui.selectedDesktopIconId = "qq";
    expect(snapshot.desktop).not.toHaveProperty("ui");
  });
});

describe("PreviewState 实例状态独立性", () => {
  it("两个同类型预览实例由注册表创建，互不污染", () => {
    const registry = new AppRegistry();
    registry.register(chatDefinition);
    const first = createPreviewAppInstance(registry, "chat", "inst-1");
    const second = createPreviewAppInstance(registry, "chat", "inst-2");
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    const f = first as AppInstanceState;
    const s = second as AppInstanceState;
    (f.state as { messages: unknown[] }).messages.push({ who: "me", text: "only-first" });
    expect((s.state as { messages: unknown[] }).messages).toHaveLength(0);
  });

  it("克隆预览状态后，改动副本不影响原状态", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    const copy = clonePreviewState(preview);
    copy.host.apps.a.state = { messages: [] };
    expect((preview.host.apps.a.state as { messages: unknown[] }).messages).toHaveLength(1);
  });

  it("新应用类型未注册时返回 null", () => {
    const registry = new AppRegistry();
    expect(createPreviewAppInstance(registry, "missing", "x")).toBeNull();
  });
});

describe("预览命令归约通道 applyPreviewAppCommand", () => {
  function mkRegistry() {
    const registry = new AppRegistry();
    registry.register(aiclientDefinition);
    return registry;
  }

  function mkAiWin(id: string): WindowInstance {
    return {
      id,
      appType: "aiclient",
      instanceId: id,
      title: id,
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      status: "normal",
      restoreBounds: null,
      restoreStatus: null,
    };
  }

  const aiState = (active: string): AIClientState => ({
    conversations: [
      { id: "conv-1", title: "编程助手", messages: [], generationStatus: "idle" },
      { id: "conv-2", title: "另一会话", messages: [], generationStatus: "idle" },
    ],
    activeConversationId: active,
  });

  function mkAISnapshot(): EngineState {
    const wm: WindowManagerState = {
      windows: { ai1: mkAiWin("ai1"), ai2: mkAiWin("ai2") },
      order: ["ai1", "ai2"],
      activeId: "ai1",
    };
    return {
      desktop: { windows: wm, desktop: { icons: [] } },
      apps: {
        ai1: { appType: "aiclient", instanceId: "ai1", state: aiState("conv-1") },
        ai2: { appType: "aiclient", instanceId: "ai2", state: aiState("conv-1") },
      },
      candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
      mouse: { x: 0, y: 0 },
    };
  }

  it("切换会话更新 activeConversationId，原预览与快照均不变", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const before = preview.host.apps.ai1.state;
    const next = applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    expect((next.host.apps.ai1.state as AIClientState).activeConversationId).toBe("conv-2");
    expect(preview.host.apps.ai1.state).toBe(before);
    expect((snapshot.apps.ai1.state as AIClientState).activeConversationId).toBe("conv-1");
  });

  it("本地追加消息经 ID 补全落到指定会话，两实例隔离", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    let seq = 0;
    const cmd = {
      type: "aiclient:append-message",
      payload: { message: { id: "", role: "user", blocks: [{ type: "text", content: "你好" }] } },
    };
    const withId = ensurePreviewMessageId(preview, "ai1", cmd, () => ++seq);
    const next = applyPreviewAppCommand(preview, registry, "ai1", withId);
    const ai1 = next.host.apps.ai1.state as AIClientState;
    const ai2 = next.host.apps.ai2.state as AIClientState;
    const conv1 = ai1.conversations.find((c) => c.id === "conv-1")!;
    expect(conv1.messages).toHaveLength(1);
    expect(conv1.messages[0].id).toBe("preview-ai1-1");
    expect(conv1.messages[0].role).toBe("user");
    expect(ai2.conversations[0].messages).toHaveLength(0);
    expect((snapshot.apps.ai1.state as AIClientState).conversations[0].messages).toHaveLength(0);
  });

  it("连续追加消息 ID 互不冲突", () => {
    const snapshot = mkAISnapshot();
    const preview0 = createPreviewState(snapshot);
    const registry = mkRegistry();
    let seq = 0;
    const mk = (content: string) => ({
      type: "aiclient:append-message",
      payload: { message: { id: "", role: "user", blocks: [{ type: "text", content }] } },
    });
    const c1 = ensurePreviewMessageId(preview0, "ai1", mk("a"), () => ++seq);
    const p1 = applyPreviewAppCommand(preview0, registry, "ai1", c1);
    const c2 = ensurePreviewMessageId(p1, "ai1", mk("b"), () => ++seq);
    const p2 = applyPreviewAppCommand(p1, registry, "ai1", c2);
    const conv = (p2.host.apps.ai1.state as AIClientState).conversations[0];
    const ids = conv.messages.map((m) => m.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("无效实例返回原预览，不产生状态变化", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "missing", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    expect(next).toBe(preview);
  });

  it("未知命令被既有归约拒绝，返回原预览", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:not-a-command",
      payload: {},
    });
    expect(next).toBe(preview);
  });

  it("从快照重建预览后，本地修改不残留", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    const rebuilt = createPreviewState(snapshot);
    expect((rebuilt.host.apps.ai1.state as AIClientState).activeConversationId).toBe("conv-1");
  });

  it("归约不修改原状态的嵌套数组引用", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const origConvs = (preview.host.apps.ai1.state as AIClientState).conversations;
    applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    expect((preview.host.apps.ai1.state as AIClientState).conversations).toBe(origConvs);
  });

  it("序号计数器重置后再发消息，ID 仍避让已有消息不冲突", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    let seq = 0;
    const mk = (content: string) => ({
      type: "aiclient:append-message",
      payload: { message: { id: "", role: "user", blocks: [{ type: "text", content }] } },
    });
    const c1 = ensurePreviewMessageId(preview, "ai1", mk("first"), () => ++seq);
    const p1 = applyPreviewAppCommand(preview, registry, "ai1", c1);
    // 模拟控制器重建：计数器重置为 0，沿用 p1 这份 Preview 状态再发
    seq = 0;
    const c2 = ensurePreviewMessageId(p1, "ai1", mk("second"), () => ++seq);
    const p2 = applyPreviewAppCommand(p1, registry, "ai1", c2);
    const conv = (p2.host.apps.ai1.state as AIClientState).conversations[0];
    const ids = conv.messages.map((m) => m.id);
    expect(new Set(ids).size).toBe(2);
    expect(ids).toContain("preview-ai1-1");
    expect(ids).toContain("preview-ai1-2");
  });

  it("连续交错执行两实例命令，互不污染且剧情快照不变", () => {
    const snapshot = mkAISnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    let seq = 0;
    const mk = (content: string) => ({
      type: "aiclient:append-message",
      payload: { message: { id: "", role: "user", blocks: [{ type: "text", content }] } },
    });
    const send = (inst: string, content: string) => {
      const cmd = ensurePreviewMessageId(preview, inst, mk(content), () => ++seq);
      preview = applyPreviewAppCommand(preview, registry, inst, cmd);
    };
    preview = applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    send("ai1", "a1");
    preview = applyPreviewAppCommand(preview, registry, "ai2", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    send("ai1", "a2");
    send("ai2", "b1");
    const ai1 = preview.host.apps.ai1.state as AIClientState;
    const ai2 = preview.host.apps.ai2.state as AIClientState;
    expect(ai1.activeConversationId).toBe("conv-2");
    expect(ai2.activeConversationId).toBe("conv-2");
    expect(ai1.conversations.find((c) => c.id === "conv-2")!.messages).toHaveLength(2);
    expect(ai2.conversations.find((c) => c.id === "conv-2")!.messages).toHaveLength(1);
    expect((snapshot.apps.ai1.state as AIClientState).conversations[0].messages).toHaveLength(0);
    expect((snapshot.apps.ai2.state as AIClientState).conversations[0].messages).toHaveLength(0);
  });

  it("归约走不可变路径，不原地修改被深度冻结的原始状态", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const frozen = structuredClone(preview.host.apps.ai1.state) as AIClientState;
    Object.freeze(frozen);
    frozen.conversations.forEach((c) => {
      Object.freeze(c);
      c.messages.forEach((m) => Object.freeze(m));
    });
    const def = registry.get("aiclient")!;
    const next = def.reduce(frozen, {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    expect((next as AIClientState).activeConversationId).toBe("conv-2");
    expect(frozen.activeConversationId).toBe("conv-1");
  });
});

describe("预览命令归约通道 applyPreviewAppCommand（browser）", () => {
  function mkRegistry() {
    const registry = new AppRegistry();
    registry.register(browserDefinition);
    return registry;
  }

  function mkBrWin(id: string): WindowInstance {
    return {
      id,
      appType: "browser",
      instanceId: id,
      title: id,
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      status: "normal",
      restoreBounds: null,
      restoreStatus: null,
    };
  }

  const homePage = (g: string): BrowserPage => ({ type: "home", data: { greeting: g } });

  function brState(): BrowserState {
    return {
      activeTabId: "t1",
      tabs: [
        { id: "t1", title: "主页", url: "https://example.com", loading: false, page: homePage("主页问候") },
        { id: "t2", title: "次页", url: "https://example.com/2", loading: false, page: homePage("次页问候") },
      ],
    };
  }

  function mkBrSnapshot(): EngineState {
    const wm: WindowManagerState = {
      windows: { br1: mkBrWin("br1"), br2: mkBrWin("br2") },
      order: ["br1", "br2"],
      activeId: "br1",
    };
    return {
      desktop: { windows: wm, desktop: { icons: [] } },
      apps: {
        br1: { appType: "browser", instanceId: "br1", state: brState() },
        br2: { appType: "browser", instanceId: "br2", state: brState() },
      },
      candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
      mouse: { x: 0, y: 0 },
    };
  }

  it("open-tab 新建标签并成为活动；重复同 id 被拒", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:open-tab",
      payload: { id: "t3", title: "新页", url: "https://example.com/3", page: homePage("新页问候") },
    });
    const s = next.host.apps.br1.state as BrowserState;
    expect(s.tabs).toHaveLength(3);
    expect(s.activeTabId).toBe("t3");
    const again = applyPreviewAppCommand(next, registry, "br1", {
      type: "browser:open-tab",
      payload: { id: "t3", title: "重复", url: "https://x", page: homePage("x") },
    });
    const s2 = again.host.apps.br1.state as BrowserState;
    expect(s2.tabs).toHaveLength(3);
    expect(s2.activeTabId).toBe("t3");
  });

  it("switch-tab 更新活动标签；不存在的 id 被拒", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:switch-tab",
      payload: { id: "t2" },
    });
    expect((next.host.apps.br1.state as BrowserState).activeTabId).toBe("t2");
    const rejected = applyPreviewAppCommand(next, registry, "br1", {
      type: "browser:switch-tab",
      payload: { id: "missing" },
    });
    expect((rejected.host.apps.br1.state as BrowserState).activeTabId).toBe("t2");
  });

  it("navigate 换地址并置加载态；set-page 落地页面并结束加载", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const nav = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://example.com/article" },
    });
    const navTab = (nav.host.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
    expect(navTab.url).toBe("https://example.com/article");
    expect(navTab.loading).toBe(true);
    const landed = applyPreviewAppCommand(nav, registry, "br1", {
      type: "browser:set-page",
      payload: {
        tabId: "t1",
        page: { type: "article", data: { title: "文章", author: "作者", paragraphs: ["段落"] } },
      },
    });
    const landTab = (landed.host.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
    expect(landTab.loading).toBe(false);
    expect(landTab.page.type).toBe("article");
  });

  it("连续两次导航最终落在第二次的 URL 与页面", () => {
    const snapshot = mkBrSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const article = (title: string) => ({
      type: "article" as const,
      data: { title, author: "作者", paragraphs: ["段落"] },
    });
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://example.com/a" },
    });
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:set-page",
      payload: { tabId: "t1", page: article("页面 A") },
    });
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://example.com/b" },
    });
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:set-page",
      payload: { tabId: "t1", page: article("页面 B") },
    });
    const tab = (preview.host.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
    expect(tab.url).toBe("https://example.com/b");
    expect(tab.loading).toBe(false);
    expect(tab.page.type).toBe("article");
    expect((tab.page.data as { title: string }).title).toBe("页面 B");
  });

  it("快速连续导航后 set-page，URL 与页面匹配，不残留旧页面", () => {
    const snapshot = mkBrSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://example.com/a" },
    });
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://example.com/b" },
    });
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:set-page",
      payload: {
        tabId: "t1",
        page: { type: "article", data: { title: "页面 B", author: "作者", paragraphs: ["段落"] } },
      },
    });
    const tab = (preview.host.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
    expect(tab.url).toBe("https://example.com/b");
    expect(tab.loading).toBe(false);
    expect((tab.page.data as { title: string }).title).toBe("页面 B");
  });

  it("重挂载序号归零：重复占位标签 id 被拒，避让 id 成功且原标签不变", () => {
    const snapshot = mkBrSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const open = (id: string) =>
      applyPreviewAppCommand(preview, registry, "br1", {
        type: "browser:open-tab",
        payload: { id, title: id, url: `https://${id}`, page: homePage(id) },
      });
    preview = open("preview-tab-1");
    preview = open("preview-tab-2");
    preview = open("preview-tab-3");
    // 模拟重挂载后序号归零，重复生成 preview-tab-1：归约拒绝，标签数不变。
    const rejected = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:open-tab",
      payload: { id: "preview-tab-1", title: "重复", url: "https://dup", page: homePage("dup") },
    });
    const rejectedTabs = (rejected.host.apps.br1.state as BrowserState).tabs;
    expect(rejectedTabs).toHaveLength(5);
    expect(rejectedTabs.find((t) => t.id === "preview-tab-1")!.page).toEqual(homePage("preview-tab-1"));
    // 避让到 preview-tab-4 后成功新建，ID 唯一。
    const accepted = applyPreviewAppCommand(rejected, registry, "br1", {
      type: "browser:open-tab",
      payload: { id: "preview-tab-4", title: "新页", url: "https://4", page: homePage("4") },
    });
    const acceptedTabs = (accepted.host.apps.br1.state as BrowserState).tabs;
    expect(acceptedTabs).toHaveLength(6);
    const ids = acceptedTabs.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("navigate 只影响指定标签，其他标签不动", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://changed" },
    });
    const tabs = (next.host.apps.br1.state as BrowserState).tabs;
    expect(tabs.find((t) => t.id === "t1")!.url).toBe("https://changed");
    expect(tabs.find((t) => t.id === "t1")!.loading).toBe(true);
    expect(tabs.find((t) => t.id === "t2")!.url).toBe("https://example.com/2");
    expect(tabs.find((t) => t.id === "t2")!.loading).toBe(false);
  });

  it("两实例隔离且剧情快照不变", () => {
    const snapshot = mkBrSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    preview = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:switch-tab",
      payload: { id: "t2" },
    });
    preview = applyPreviewAppCommand(preview, registry, "br2", {
      type: "browser:open-tab",
      payload: { id: "t9", title: "br2 新页", url: "https://br2", page: homePage("br2") },
    });
    expect((preview.host.apps.br1.state as BrowserState).activeTabId).toBe("t2");
    expect((preview.host.apps.br2.state as BrowserState).tabs).toHaveLength(3);
    expect((snapshot.apps.br1.state as BrowserState).activeTabId).toBe("t1");
    expect((snapshot.apps.br2.state as BrowserState).tabs).toHaveLength(2);
  });

  it("无效实例返回原预览", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "missing", {
      type: "browser:switch-tab",
      payload: { id: "t2" },
    });
    expect(next).toBe(preview);
  });

  it("未知命令被归约拒绝", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:not-a-command",
      payload: {},
    });
    expect(next).toBe(preview);
  });

  it("从快照重建预览后本地修改不残留", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:switch-tab",
      payload: { id: "t2" },
    });
    const rebuilt = createPreviewState(snapshot);
    expect((rebuilt.host.apps.br1.state as BrowserState).activeTabId).toBe("t1");
  });

  it("归约走不可变路径，不原地修改被深度冻结的原始状态", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const frozen = structuredClone(preview.host.apps.br1.state) as BrowserState;
    Object.freeze(frozen);
    frozen.tabs.forEach((t) => Object.freeze(t));
    const def = registry.get("browser")!;
    const next = def.reduce(frozen, {
      type: "browser:switch-tab",
      payload: { id: "t2" },
    });
    expect((next as BrowserState).activeTabId).toBe("t2");
    expect(frozen.activeTabId).toBe("t1");
  });
});

describe("预览命令归约通道 applyPreviewAppCommand（file-explorer）", () => {
  function mkRegistry() {
    const registry = new AppRegistry();
    registry.register(fileExplorerDefinition);
    return registry;
  }

  function mkFeWin(id: string): WindowInstance {
    return {
      id,
      appType: "file-explorer",
      instanceId: id,
      title: id,
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      status: "normal",
      restoreBounds: null,
      restoreStatus: null,
    };
  }

  function feState(): FileExplorerState {
    return {
      currentDirectoryId: null,
      entries: [
        { id: "d1", name: "文档", type: "folder", parentId: null },
        { id: "f1", name: "a.txt", type: "file", parentId: null, extension: "txt", size: 4096 },
        { id: "f2", name: "b.md", type: "file", parentId: "d1", extension: "md", size: 12288 },
      ],
      selectedIds: [],
    };
  }

  function mkFeSnapshot(): EngineState {
    const wm: WindowManagerState = {
      windows: { fe1: mkFeWin("fe1"), fe2: mkFeWin("fe2") },
      order: ["fe1", "fe2"],
      activeId: "fe1",
    };
    return {
      desktop: { windows: wm, desktop: { icons: [] } },
      apps: {
        fe1: { appType: "file-explorer", instanceId: "fe1", state: feState() },
        fe2: { appType: "file-explorer", instanceId: "fe2", state: feState() },
      },
      candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
      mouse: { x: 0, y: 0 },
    };
  }

  it("create-entry 追加条目；重复 id 与不存在父级被拒", () => {
    const snapshot = mkFeSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:create-entry",
      payload: { entry: { id: "f3", name: "c.png", type: "file", parentId: null, extension: "png", size: 88064 } },
    });
    expect((next.host.apps.fe1.state as FileExplorerState).entries).toHaveLength(4);
    const dup = applyPreviewAppCommand(next, registry, "fe1", {
      type: "file:create-entry",
      payload: { entry: { id: "f3", name: "重复", type: "file", parentId: null } },
    });
    expect((dup.host.apps.fe1.state as FileExplorerState).entries).toHaveLength(4);
    const badParent = applyPreviewAppCommand(dup, registry, "fe1", {
      type: "file:create-entry",
      payload: { entry: { id: "x", name: "y", type: "file", parentId: "nope" } },
    });
    expect((badParent.host.apps.fe1.state as FileExplorerState).entries).toHaveLength(4);
  });

  it("navigate 进入存在文件夹并清空旧选中；文件与不存在目录被拒", () => {
    const snapshot = mkFeSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    preview = applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:select",
      payload: { ids: ["f1"] },
    });
    expect((preview.host.apps.fe1.state as FileExplorerState).selectedIds).toEqual(["f1"]);
    const entered = applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:navigate",
      payload: { directoryId: "d1" },
    });
    const s = entered.host.apps.fe1.state as FileExplorerState;
    expect(s.currentDirectoryId).toBe("d1");
    expect(s.selectedIds).toEqual([]);
    const toFile = applyPreviewAppCommand(entered, registry, "fe1", {
      type: "file:navigate",
      payload: { directoryId: "f1" },
    });
    expect((toFile.host.apps.fe1.state as FileExplorerState).currentDirectoryId).toBe("d1");
    const missing = applyPreviewAppCommand(toFile, registry, "fe1", {
      type: "file:navigate",
      payload: { directoryId: "nope" },
    });
    expect((missing.host.apps.fe1.state as FileExplorerState).currentDirectoryId).toBe("d1");
  });

  it("select 只保留当前目录可见条目，不可见 id 被过滤", () => {
    const snapshot = mkFeSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:select",
      payload: { ids: ["f1", "f2"] },
    });
    const s = next.host.apps.fe1.state as FileExplorerState;
    expect(s.selectedIds).toEqual(["f1"]);
  });

  it("两实例隔离且剧情快照不变", () => {
    const snapshot = mkFeSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    preview = applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:navigate",
      payload: { directoryId: "d1" },
    });
    preview = applyPreviewAppCommand(preview, registry, "fe2", {
      type: "file:select",
      payload: { ids: ["f1"] },
    });
    expect((preview.host.apps.fe1.state as FileExplorerState).currentDirectoryId).toBe("d1");
    expect((preview.host.apps.fe2.state as FileExplorerState).selectedIds).toEqual(["f1"]);
    expect((snapshot.apps.fe1.state as FileExplorerState).currentDirectoryId).toBeNull();
    expect((snapshot.apps.fe2.state as FileExplorerState).selectedIds).toEqual([]);
  });

  it("无效实例返回原预览", () => {
    const snapshot = mkFeSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "missing", {
      type: "file:navigate",
      payload: { directoryId: "d1" },
    });
    expect(next).toBe(preview);
  });

  it("未知命令被归约拒绝", () => {
    const snapshot = mkFeSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const next = applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:not-a-command",
      payload: {},
    });
    expect(next).toBe(preview);
  });

  it("从快照重建预览后本地修改不残留", () => {
    const snapshot = mkFeSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    applyPreviewAppCommand(preview, registry, "fe1", {
      type: "file:navigate",
      payload: { directoryId: "d1" },
    });
    const rebuilt = createPreviewState(snapshot);
    expect((rebuilt.host.apps.fe1.state as FileExplorerState).currentDirectoryId).toBeNull();
  });

  it("归约走不可变路径，不原地修改被深度冻结的原始状态", () => {
    const snapshot = mkFeSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const frozen = structuredClone(preview.host.apps.fe1.state) as FileExplorerState;
    Object.freeze(frozen);
    frozen.entries.forEach((e) => Object.freeze(e));
    const def = registry.get("file-explorer")!;
    const next = def.reduce(frozen, {
      type: "file:select",
      payload: { ids: ["f1"] },
    });
    expect((next as FileExplorerState).selectedIds).toEqual(["f1"]);
    expect(frozen.selectedIds).toEqual([]);
  });

  it("多级目录下行导航后逐级上一级返回根目录，每步导航清空选中", () => {
    const snapshot = mkFeSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const stateOf = () => preview.host.apps.fe1.state as FileExplorerState;
    const makeFolder = (id: string, name: string, parentId: string | null) => {
      preview = applyPreviewAppCommand(preview, registry, "fe1", {
        type: "file:create-entry",
        payload: { entry: { id, name, type: "folder", parentId } },
      });
    };
    const go = (directoryId: string | null) => {
      preview = applyPreviewAppCommand(preview, registry, "fe1", {
        type: "file:navigate",
        payload: { directoryId },
      });
    };
    makeFolder("d1", "文档", null);
    makeFolder("p1", "项目", "d1");
    makeFolder("l1", "设计稿", "p1");

    go("d1");
    expect(stateOf().currentDirectoryId).toBe("d1");
    go("p1");
    expect(stateOf().currentDirectoryId).toBe("p1");
    go("l1");
    expect(stateOf().currentDirectoryId).toBe("l1");

    // 上一级由当前目录 parentId 派生：设计稿 → 项目 → 文档 → 根。
    go("p1");
    expect(stateOf().currentDirectoryId).toBe("p1");
    expect(stateOf().selectedIds).toEqual([]);
    go("d1");
    expect(stateOf().currentDirectoryId).toBe("d1");
    expect(stateOf().selectedIds).toEqual([]);
    go(null);
    expect(stateOf().currentDirectoryId).toBeNull();
    expect(stateOf().selectedIds).toEqual([]);
  });
});

describe("预览命令归约通道 applyPreviewAppCommand（remote-control）", () => {
  function mkRegistry() {
    const registry = new AppRegistry();
    registry.register(remoteControlDefinition);
    return registry;
  }

  function rcWin(id: string): WindowInstance {
    return {
      id,
      appType: "remote-control",
      instanceId: id,
      title: id,
      x: 0,
      y: 0,
      width: 300,
      height: 200,
      status: "normal",
      restoreBounds: null,
      restoreStatus: null,
    };
  }

  function rcState(): RemoteControlState {
    return {
      device: { name: "Guest-PC", id: "g-1" },
      connectionStatus: "disconnected",
      errorMessage: null,
      viewport: { scaleMode: "fit", placeholderSceneId: null },
    };
  }

  function mkRcSnapshot(): EngineState {
    const wm: WindowManagerState = {
      windows: { rc1: rcWin("rc1"), rc2: rcWin("rc2") },
      order: ["rc1", "rc2"],
      activeId: "rc1",
    };
    return {
      desktop: { windows: wm, desktop: { icons: [] } },
      apps: {
        rc1: { appType: "remote-control", instanceId: "rc1", state: rcState() },
        rc2: { appType: "remote-control", instanceId: "rc2", state: rcState() },
      },
      candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
      mouse: { x: 0, y: 0 },
    };
  }

  it("合法状态机：connect → connecting → succeeded → connected，占位场景落地", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const stateOf = () => preview.host.apps.rc1.state as RemoteControlState;

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    expect(stateOf().connectionStatus).toBe("connecting");

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:succeeded",
      payload: { placeholderSceneId: "scene-xp-01" },
    });
    expect(stateOf().connectionStatus).toBe("connected");
    expect(stateOf().viewport.placeholderSceneId).toBe("scene-xp-01");

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:disconnect",
      payload: {},
    });
    expect(stateOf().connectionStatus).toBe("disconnected");
    expect(stateOf().errorMessage).toBeNull();
  });

  it("connecting 失败进 connection-error 并保留错误信息；错误态可重连", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const stateOf = () => preview.host.apps.rc1.state as RemoteControlState;

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:failed",
      payload: { errorMessage: "网络超时" },
    });
    expect(stateOf().connectionStatus).toBe("connection-error");
    expect(stateOf().errorMessage).toBe("网络超时");

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    expect(stateOf().connectionStatus).toBe("connecting");
    expect(stateOf().errorMessage).toBeNull();
  });

  it("非法转换被拒：disconnected 不能直接 succeeded；connecting 不可断开", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:succeeded",
      payload: { placeholderSceneId: "scene-a" },
    });
    expect((preview.host.apps.rc1.state as RemoteControlState).connectionStatus).toBe("disconnected");

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:disconnect",
      payload: {},
    });
    expect((preview.host.apps.rc1.state as RemoteControlState).connectionStatus).toBe("connecting");
  });

  it("set-viewport 更新缩放模式与占位场景，不改连接状态", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const stateOf = () => preview.host.apps.rc1.state as RemoteControlState;

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:set-viewport",
      payload: { scaleMode: "actual", placeholderSceneId: "scene-b" },
    });
    expect(stateOf().viewport.scaleMode).toBe("actual");
    expect(stateOf().viewport.placeholderSceneId).toBe("scene-b");
    expect(stateOf().connectionStatus).toBe("disconnected");

    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:set-viewport",
      payload: { scaleMode: "fill" },
    });
    expect(stateOf().viewport.scaleMode).toBe("fill");
    expect(stateOf().viewport.placeholderSceneId).toBe("scene-b");
  });

  it("双实例隔离：rc1 连接不影响 rc2，剧情快照不被改写", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:succeeded",
      payload: { placeholderSceneId: "scene-a" },
    });
    expect((preview.host.apps.rc1.state as RemoteControlState).connectionStatus).toBe("connected");
    expect((preview.host.apps.rc2.state as RemoteControlState).connectionStatus).toBe("disconnected");
    expect((snapshot.apps.rc1.state as RemoteControlState).connectionStatus).toBe("disconnected");
  });

  it("无效实例返回原预览；未知命令被安全拒绝", () => {
    const snapshot = mkRcSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const missing = applyPreviewAppCommand(preview, registry, "missing", {
      type: "remote:connect",
      payload: {},
    });
    expect(missing).toBe(preview);
    const unknown = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:not-a-command",
      payload: {},
    });
    expect(unknown).toBe(preview);
  });

  it("从快照重建预览后本地修改不残留；归约走不可变路径", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    const rebuilt = createPreviewState(snapshot);
    expect((rebuilt.host.apps.rc1.state as RemoteControlState).connectionStatus).toBe("disconnected");

    const frozen = structuredClone(preview.host.apps.rc1.state) as RemoteControlState;
    Object.freeze(frozen);
    const def = registry.get("remote-control")!;
    const next = def.reduce(frozen, {
      type: "remote:update-device",
      payload: { name: "新设备", id: "g-2" },
    });
    expect((next as RemoteControlState).device.id).toBe("g-2");
    expect(frozen.device.id).toBe("g-1");
  });

  it("双实例完整状态隔离：A 连接/换视口/重连全过程不改动 B 的 device/错误/视口", () => {
    const snapshot = mkRcSnapshot();
    let preview = createPreviewState(snapshot);
    const registry = mkRegistry();

    // rc2 先进入 connection-error 并保留专属错误信息与视口。
    preview = applyPreviewAppCommand(preview, registry, "rc2", {
      type: "remote:connect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc2", {
      type: "remote:failed",
      payload: { errorMessage: "网络超时" },
    });
    const b0 = structuredClone(preview.host.apps.rc2.state) as RemoteControlState;

    // rc1：连接成功 → 换视口模式/占位 → 断开重连 → 再次成功。
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:succeeded",
      payload: { placeholderSceneId: "scene-xp-01" },
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:set-viewport",
      payload: { scaleMode: "fill", placeholderSceneId: "scene-xp-02" },
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:disconnect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:connect",
      payload: {},
    });
    preview = applyPreviewAppCommand(preview, registry, "rc1", {
      type: "remote:succeeded",
      payload: { placeholderSceneId: "scene-xp-03" },
    });

    expect((preview.host.apps.rc1.state as RemoteControlState).connectionStatus).toBe("connected");
    expect((preview.host.apps.rc1.state as RemoteControlState).viewport.placeholderSceneId).toBe("scene-xp-03");

    // B 完整 State（device / errorMessage / connectionStatus / viewport）逐项保持不变。
    expect(preview.host.apps.rc2.state).toEqual(b0);
    // 同 Definition 两实例不共享可变 State 引用。
    expect(preview.host.apps.rc1.state).not.toBe(preview.host.apps.rc2.state);
  });
});

describe("PreviewState 聚合形状隔离（M3.0）", () => {
  it("初始化即带独立 focusSpace / pointerCapture，Guest 与 Session 表为空", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    expect(preview.focusSpace).toEqual({ kind: "host" });
    expect(preview.pointerCapture).toBeNull();
    expect(preview.guestSystems).toEqual({});
    expect(preview.remoteSessions).toEqual({});
  });

  it("克隆后 host 上下文深拷贝，改动副本不影响原预览", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    const copy = clonePreviewState(preview);
    copy.host.apps.a.state = { messages: [] };
    expect((preview.host.apps.a.state as { messages: unknown[] }).messages).toHaveLength(1);
    expect(copy.guestSystems).not.toBe(preview.guestSystems);
    expect(copy.remoteSessions).not.toBe(preview.remoteSessions);
  });

  it("预览 Guest/Session 表不引用 Engine 快照任何对象", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    expect(preview.host.desktop).not.toBe(snapshot.desktop);
    expect(preview.host.apps).not.toBe(snapshot.apps);
    expect(preview.host.mouse).not.toBe(snapshot.mouse);
    expect(preview.host.candidate).not.toBe(snapshot.candidate);
  });
});
