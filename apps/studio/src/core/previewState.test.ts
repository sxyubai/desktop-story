import { describe, it, expect } from "vitest";
import {
  AppRegistry,
  chatDefinition,
  aiclientDefinition,
  browserDefinition,
  type AIClientState,
  type BrowserState,
  type BrowserPage,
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
    preview.desktop.windows.windows.a.x = 999;
    expect(snapshot.desktop.windows.windows.a.x).toBe(10);
  });

  it("向预览消息数组追加元素，剧情快照消息数组不变", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    const messages = (preview.apps.a.state as { messages: Array<{ who: string; text: string }> })
      .messages;
    messages.push({ who: "ai", text: "echo" });
    expect((snapshot.apps.a.state as { messages: unknown[] }).messages).toHaveLength(1);
  });

  it("修改消息对象字段，剧情快照中的消息记录不变", () => {
    const snapshot = mkSnapshot();
    const preview = createPreviewState(snapshot);
    const msg = (preview.apps.a.state as { messages: Array<{ who: string; text: string }> })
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
    copy.apps.a.state = { messages: [] };
    expect((preview.apps.a.state as { messages: unknown[] }).messages).toHaveLength(1);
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
    const before = preview.apps.ai1.state;
    const next = applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    expect((next.apps.ai1.state as AIClientState).activeConversationId).toBe("conv-2");
    expect(preview.apps.ai1.state).toBe(before);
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
    const ai1 = next.apps.ai1.state as AIClientState;
    const ai2 = next.apps.ai2.state as AIClientState;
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
    const conv = (p2.apps.ai1.state as AIClientState).conversations[0];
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
    expect((rebuilt.apps.ai1.state as AIClientState).activeConversationId).toBe("conv-1");
  });

  it("归约不修改原状态的嵌套数组引用", () => {
    const snapshot = mkAISnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const origConvs = (preview.apps.ai1.state as AIClientState).conversations;
    applyPreviewAppCommand(preview, registry, "ai1", {
      type: "aiclient:switch-conversation",
      payload: { id: "conv-2" },
    });
    expect((preview.apps.ai1.state as AIClientState).conversations).toBe(origConvs);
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
    const conv = (p2.apps.ai1.state as AIClientState).conversations[0];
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
    const ai1 = preview.apps.ai1.state as AIClientState;
    const ai2 = preview.apps.ai2.state as AIClientState;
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
    const frozen = structuredClone(preview.apps.ai1.state) as AIClientState;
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
    const s = next.apps.br1.state as BrowserState;
    expect(s.tabs).toHaveLength(3);
    expect(s.activeTabId).toBe("t3");
    const again = applyPreviewAppCommand(next, registry, "br1", {
      type: "browser:open-tab",
      payload: { id: "t3", title: "重复", url: "https://x", page: homePage("x") },
    });
    const s2 = again.apps.br1.state as BrowserState;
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
    expect((next.apps.br1.state as BrowserState).activeTabId).toBe("t2");
    const rejected = applyPreviewAppCommand(next, registry, "br1", {
      type: "browser:switch-tab",
      payload: { id: "missing" },
    });
    expect((rejected.apps.br1.state as BrowserState).activeTabId).toBe("t2");
  });

  it("navigate 换地址并置加载态；set-page 落地页面并结束加载", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const nav = applyPreviewAppCommand(preview, registry, "br1", {
      type: "browser:navigate",
      payload: { tabId: "t1", url: "https://example.com/article" },
    });
    const navTab = (nav.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
    expect(navTab.url).toBe("https://example.com/article");
    expect(navTab.loading).toBe(true);
    const landed = applyPreviewAppCommand(nav, registry, "br1", {
      type: "browser:set-page",
      payload: {
        tabId: "t1",
        page: { type: "article", data: { title: "文章", author: "作者", paragraphs: ["段落"] } },
      },
    });
    const landTab = (landed.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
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
    const tab = (preview.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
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
    const tab = (preview.apps.br1.state as BrowserState).tabs.find((t) => t.id === "t1")!;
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
    const rejectedTabs = (rejected.apps.br1.state as BrowserState).tabs;
    expect(rejectedTabs).toHaveLength(5);
    expect(rejectedTabs.find((t) => t.id === "preview-tab-1")!.page).toEqual(homePage("preview-tab-1"));
    // 避让到 preview-tab-4 后成功新建，ID 唯一。
    const accepted = applyPreviewAppCommand(rejected, registry, "br1", {
      type: "browser:open-tab",
      payload: { id: "preview-tab-4", title: "新页", url: "https://4", page: homePage("4") },
    });
    const acceptedTabs = (accepted.apps.br1.state as BrowserState).tabs;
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
    const tabs = (next.apps.br1.state as BrowserState).tabs;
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
    expect((preview.apps.br1.state as BrowserState).activeTabId).toBe("t2");
    expect((preview.apps.br2.state as BrowserState).tabs).toHaveLength(3);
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
    expect((rebuilt.apps.br1.state as BrowserState).activeTabId).toBe("t1");
  });

  it("归约走不可变路径，不原地修改被深度冻结的原始状态", () => {
    const snapshot = mkBrSnapshot();
    const preview = createPreviewState(snapshot);
    const registry = mkRegistry();
    const frozen = structuredClone(preview.apps.br1.state) as BrowserState;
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
