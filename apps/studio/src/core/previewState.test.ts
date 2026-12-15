import { describe, it, expect } from "vitest";
import { AppRegistry, chatDefinition } from "@dss/app-runtime";
import type { EngineState, AppInstanceState } from "@dss/story-runtime";
import type { WindowManagerState, WindowInstance } from "@dss/window-manager";
import { createPreviewState, clonePreviewState, createPreviewAppInstance } from "./previewState";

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
