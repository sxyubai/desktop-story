import { describe, it, expect } from "vitest";
import {
  aiclientDefinition,
  browserDefinition,
  fileExplorerDefinition,
  remoteControlDefinition,
} from "../index";
import type { AIClientState, BrowserState, FileExplorerState, RemoteControlState } from "../index";

describe("M2.2 aiclient 纯逻辑", () => {
  it("初始状态为空会话列表", () => {
    const init = aiclientDefinition.createInitialState("ai-1") as AIClientState;
    expect(init.conversations).toEqual([]);
    expect(init.activeConversationId).toBeNull();
  });

  it("创建会话并设为活动；重复 id 忽略且不改原状态", () => {
    let state = aiclientDefinition.createInitialState("ai-1") as AIClientState;
    const cmd = aiclientDefinition.toCommand({
      type: "aiclient.create-conversation",
      target: "ai-1",
      payload: { id: "c1", title: "会话一" },
    });
    state = aiclientDefinition.reduce(state, cmd!);
    expect(state.conversations).toHaveLength(1);
    expect(state.activeConversationId).toBe("c1");

    const dup = aiclientDefinition.toCommand({
      type: "aiclient.create-conversation",
      target: "ai-1",
      payload: { id: "c1", title: "重复" },
    });
    const before = JSON.stringify(state);
    state = aiclientDefinition.reduce(state, dup!);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("追加消息与内容块，不改原嵌套数组", () => {
    let state = aiclientDefinition.createInitialState("ai-1") as AIClientState;
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.create-conversation",
        target: "ai-1",
        payload: { id: "c1", title: "会话一" },
      })!,
    );
    const msg = {
      id: "m1",
      role: "user" as const,
      blocks: [{ type: "text" as const, content: "你好" }],
    };
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.message",
        target: "ai-1",
        payload: { conversationId: "c1", message: msg },
      })!,
    );
    const conv = state.conversations[0];
    expect(conv.messages).toHaveLength(1);
    const messagesBefore = JSON.stringify(conv.messages);
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.message-block",
        target: "ai-1",
        payload: {
          conversationId: "c1",
          messageId: "m1",
          block: { type: "attachment", name: "a.png" },
        },
      })!,
    );
    expect(JSON.stringify(conv.messages)).toBe(messagesBefore); // 原数组未变
    expect(state.conversations[0].messages[0].blocks).toHaveLength(2);
  });

  it("generationStatus 为会话级：A 生成中切到 B 不污染 B", () => {
    let state = aiclientDefinition.createInitialState("ai-1") as AIClientState;
    for (const id of ["c1", "c2"]) {
      state = aiclientDefinition.reduce(
        state,
        aiclientDefinition.toCommand({
          type: "aiclient.create-conversation",
          target: "ai-1",
          payload: { id, title: id },
        })!,
      );
    }
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.generation",
        target: "ai-1",
        payload: { conversationId: "c1", status: "generating" },
      })!,
    );
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.switch-conversation",
        target: "ai-1",
        payload: { id: "c2" },
      })!,
    );
    const c1 = state.conversations.find((c) => c.id === "c1")!;
    const c2 = state.conversations.find((c) => c.id === "c2")!;
    expect(c1.generationStatus).toBe("generating");
    expect(c2.generationStatus).toBe("idle");
  });

  it("complete 把消息置为 complete，同时会话生成状态恢复 idle；非本应用事件返回 null", () => {
    let state = aiclientDefinition.createInitialState("ai-1") as AIClientState;
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.create-conversation",
        target: "ai-1",
        payload: { id: "c1", title: "t" },
      })!,
    );
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.message",
        target: "ai-1",
        payload: {
          conversationId: "c1",
          message: { id: "m1", role: "assistant", blocks: [], status: "streaming" },
        },
      })!,
    );
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.generation",
        target: "ai-1",
        payload: { conversationId: "c1", status: "generating" },
      })!,
    );
    expect(state.conversations[0].generationStatus).toBe("generating");
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.complete",
        target: "ai-1",
        payload: { conversationId: "c1", messageId: "m1" },
      })!,
    );
    expect(state.conversations[0].messages[0].status).toBe("complete");
    expect(state.conversations[0].generationStatus).toBe("idle");
    // complete 缺会话归属：拒绝归约，状态不变
    const before = JSON.stringify(state);
    state = aiclientDefinition.reduce(
      state,
      aiclientDefinition.toCommand({
        type: "aiclient.complete",
        target: "ai-1",
        payload: { conversationId: "ghost", messageId: "m1" },
      })!,
    );
    expect(JSON.stringify(state)).toBe(before);
    expect(
      aiclientDefinition.toCommand({ type: "browser.navigate", target: "x", payload: {} }),
    ).toBeNull();
  });
});

describe("M2.2 browser 纯逻辑", () => {
  it("初始无标签页", () => {
    const init = browserDefinition.createInitialState("br-1") as BrowserState;
    expect(init.tabs).toEqual([]);
    expect(init.activeTabId).toBeNull();
  });

  it("打开标签页并设为活动；重复 id 忽略", () => {
    let state = browserDefinition.createInitialState("br-1") as BrowserState;
    const page = { type: "home" as const, data: { greeting: "Hello" } };
    state = browserDefinition.reduce(
      state,
      browserDefinition.toCommand({
        type: "browser.open-tab",
        target: "br-1",
        payload: { id: "t1", title: "主页", url: "https://example.com", page },
      })!,
    );
    expect(state.tabs).toHaveLength(1);
    expect(state.activeTabId).toBe("t1");
    expect(state.tabs[0].page).toEqual(page);
  });

  it("navigate 固定置加载态并保留原页面；set-page 固定结束加载态并落地内容", () => {
    let state = browserDefinition.createInitialState("br-1") as BrowserState;
    const home = { type: "home" as const, data: { greeting: "x" } };
    state = browserDefinition.reduce(
      state,
      browserDefinition.toCommand({
        type: "browser.open-tab",
        target: "br-1",
        payload: { id: "t1", title: "主页", url: "https://a", page: home },
      })!,
    );
    // navigate 不接收外部 loading，Reducer 固定置 true
    state = browserDefinition.reduce(
      state,
      browserDefinition.toCommand({
        type: "browser.navigate",
        target: "br-1",
        payload: { url: "https://b" },
      })!,
    );
    expect(state.tabs[0].url).toBe("https://b");
    expect(state.tabs[0].loading).toBe(true);
    expect(state.tabs[0].page).toEqual(home); // 加载期间保留原页面

    const article = {
      type: "article" as const,
      data: { title: "文", author: "作者", paragraphs: ["p"] },
    };
    // set-page 不接收外部 loading，Reducer 固定置 false
    state = browserDefinition.reduce(
      state,
      browserDefinition.toCommand({
        type: "browser.set-page",
        target: "br-1",
        payload: { page: article },
      })!,
    );
    expect(state.tabs[0].loading).toBe(false);
    expect(state.tabs[0].page).toEqual(article);
  });

  it("switch-tab 只切到存在标签；close-tab 删除并回退活动标签", () => {
    let state = browserDefinition.createInitialState("br-1") as BrowserState;
    const page = { type: "home" as const, data: { greeting: "x" } };
    for (const id of ["t1", "t2"]) {
      state = browserDefinition.reduce(
        state,
        browserDefinition.toCommand({
          type: "browser.open-tab",
          target: "br-1",
          payload: { id, title: id, url: "u", page },
        })!,
      );
    }
    const bad = browserDefinition.toCommand({
      type: "browser.switch-tab",
      target: "br-1",
      payload: { id: "ghost" },
    });
    state = browserDefinition.reduce(state, bad!);
    expect(state.activeTabId).toBe("t2");

    state = browserDefinition.reduce(
      state,
      browserDefinition.toCommand({
        type: "browser.switch-tab",
        target: "br-1",
        payload: { id: "t1" },
      })!,
    );
    state = browserDefinition.reduce(
      state,
      browserDefinition.toCommand({
        type: "browser.close-tab",
        target: "br-1",
        payload: { id: "t1" },
      })!,
    );
    expect(state.tabs).toHaveLength(1);
    expect(state.activeTabId).toBe("t2");
  });
});

describe("M2.2 file-explorer 纯逻辑", () => {
  it("初始空目录", () => {
    const init = fileExplorerDefinition.createInitialState("fe-1") as FileExplorerState;
    expect(init.entries).toEqual([]);
    expect(init.currentDirectoryId).toBeNull();
    expect(init.selectedIds).toEqual([]);
  });

  it("创建条目：id 唯一；父级必须为根或存在文件夹；自父被拒", () => {
    let state = fileExplorerDefinition.createInitialState("fe-1") as FileExplorerState;
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "root1", name: "文档", type: "folder", parentId: null } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "f1", name: "a.txt", type: "file", parentId: "root1" } },
      })!,
    );
    expect(state.entries).toHaveLength(2);

    // 父级不存在
    const badParent = fileExplorerDefinition.toCommand({
      type: "file.create",
      target: "fe-1",
      payload: { entry: { id: "x", name: "y", type: "file", parentId: "nope" } },
    });
    state = fileExplorerDefinition.reduce(state, badParent!);
    expect(state.entries).toHaveLength(2);

    // 自父
    const selfParent = fileExplorerDefinition.toCommand({
      type: "file.create",
      target: "fe-1",
      payload: { entry: { id: "self", name: "self", type: "folder", parentId: "self" } },
    });
    state = fileExplorerDefinition.reduce(state, selfParent!);
    expect(state.entries).toHaveLength(2);
  });

  it("navigate 到存在文件夹；切目录清理旧选中；非文件夹/不存在忽略", () => {
    let state = fileExplorerDefinition.createInitialState("fe-1") as FileExplorerState;
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "root1", name: "文档", type: "folder", parentId: null } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "f1", name: "a.txt", type: "file", parentId: "root1" } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.select",
        target: "fe-1",
        payload: { ids: ["f1"] },
      })!,
    );
    expect(state.selectedIds).toEqual([]); // f1 不在根目录，被过滤

    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.navigate",
        target: "fe-1",
        payload: { directoryId: "root1" },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.select",
        target: "fe-1",
        payload: { ids: ["f1"] },
      })!,
    );
    expect(state.selectedIds).toEqual(["f1"]);

    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.navigate",
        target: "fe-1",
        payload: { directoryId: null },
      })!,
    );
    expect(state.selectedIds).toEqual([]); // 切目录清理选中

    const toFile = fileExplorerDefinition.toCommand({
      type: "file.navigate",
      target: "fe-1",
      payload: { directoryId: "f1" },
    });
    state = fileExplorerDefinition.reduce(state, toFile!);
    expect(state.currentDirectoryId).toBeNull();
  });

  it("删除：文件可删；非空文件夹拒绝；空文件夹可删", () => {
    let state = fileExplorerDefinition.createInitialState("fe-1") as FileExplorerState;
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "d", name: "目录", type: "folder", parentId: null } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "child", name: "子", type: "file", parentId: "d" } },
      })!,
    );
    const delFolder = fileExplorerDefinition.toCommand({
      type: "file.delete",
      target: "fe-1",
      payload: { id: "d" },
    });
    state = fileExplorerDefinition.reduce(state, delFolder!);
    expect(state.entries).toHaveLength(2); // 非空拒绝

    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.delete",
        target: "fe-1",
        payload: { id: "child" },
      })!,
    );
    expect(state.entries).toHaveLength(1);
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.delete",
        target: "fe-1",
        payload: { id: "d" },
      })!,
    );
    expect(state.entries).toHaveLength(0);
  });

  it("拒绝删除当前所在目录（避免 currentDirectoryId 指向已不存在条目）", () => {
    let state = fileExplorerDefinition.createInitialState("fe-1") as FileExplorerState;
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "d", name: "目录", type: "folder", parentId: null } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.navigate",
        target: "fe-1",
        payload: { directoryId: "d" },
      })!,
    );
    const before = JSON.stringify(state);
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.delete",
        target: "fe-1",
        payload: { id: "d" },
      })!,
    );
    expect(JSON.stringify(state)).toBe(before);
    expect(state.currentDirectoryId).toBe("d");
  });

  it("删除不存在 ID 拒绝；删除选中文件同步清理选中；删除未选中文件不影响其他选择", () => {
    let state = fileExplorerDefinition.createInitialState("fe-1") as FileExplorerState;
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "f1", name: "一.txt", type: "file", parentId: null } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.create",
        target: "fe-1",
        payload: { entry: { id: "f2", name: "二.txt", type: "file", parentId: null } },
      })!,
    );
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.select",
        target: "fe-1",
        payload: { ids: ["f1", "f2"] },
      })!,
    );
    // 不存在的 ID：拒绝，条目与选中均不变。
    const missing = fileExplorerDefinition.toCommand({
      type: "file.delete",
      target: "fe-1",
      payload: { id: "nope" },
    });
    state = fileExplorerDefinition.reduce(state, missing!);
    expect(state.entries).toHaveLength(2);
    expect(state.selectedIds).toEqual(["f1", "f2"]);
    // 删除已选中文件 f1：条目移除，selectedIds 同步清理 f1，保留 f2。
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.delete",
        target: "fe-1",
        payload: { id: "f1" },
      })!,
    );
    expect(state.entries.map((e) => e.id)).toEqual(["f2"]);
    expect(state.selectedIds).toEqual(["f2"]);
    // 删除剩余选中文件 f2：选中随之清空。
    state = fileExplorerDefinition.reduce(
      state,
      fileExplorerDefinition.toCommand({
        type: "file.delete",
        target: "fe-1",
        payload: { id: "f2" },
      })!,
    );
    expect(state.entries).toHaveLength(0);
    expect(state.selectedIds).toEqual([]);
  });
});

describe("M2.2 remote-control 纯逻辑", () => {
  it("初始 disconnected；非法转换原样返回", () => {
    let state = remoteControlDefinition.createInitialState("rc-1") as RemoteControlState;
    expect(state.connectionStatus).toBe("disconnected");
    // disconnected 不能直接 succeeded
    const bad = remoteControlDefinition.toCommand({
      type: "remote.succeeded",
      target: "rc-1",
      payload: {},
    });
    state = remoteControlDefinition.reduce(state, bad!);
    expect(state.connectionStatus).toBe("disconnected");
  });

  it("合法状态机：connect → connecting → connected → disconnect", () => {
    let state = remoteControlDefinition.createInitialState("rc-1") as RemoteControlState;
    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.connect",
        target: "rc-1",
        payload: { device: { name: "Guest-PC", id: "g-1" } },
      })!,
    );
    expect(state.connectionStatus).toBe("connecting");
    expect(state.device.name).toBe("Guest-PC");

    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.succeeded",
        target: "rc-1",
        payload: { placeholderSceneId: "scene-a" },
      })!,
    );
    expect(state.connectionStatus).toBe("connected");
    expect(state.viewport.placeholderSceneId).toBe("scene-a");

    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.disconnect",
        target: "rc-1",
        payload: {},
      })!,
    );
    expect(state.connectionStatus).toBe("disconnected");
  });

  it("connecting 失败进 connection-error；错误态可重连；错误信息保留", () => {
    let state = remoteControlDefinition.createInitialState("rc-1") as RemoteControlState;
    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({ type: "remote.connect", target: "rc-1", payload: {} })!,
    );
    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.failed",
        target: "rc-1",
        payload: { errorMessage: "网络超时" },
      })!,
    );
    expect(state.connectionStatus).toBe("connection-error");
    expect(state.errorMessage).toBe("网络超时");

    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({ type: "remote.connect", target: "rc-1", payload: {} })!,
    );
    expect(state.connectionStatus).toBe("connecting");
    expect(state.errorMessage).toBeNull();

    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.disconnect",
        target: "rc-1",
        payload: {},
      })!,
    );
    expect(state.connectionStatus).toBe("connecting"); // connecting 不可直接断开
  });

  it("update-device 更换设备信息；非本应用事件返回 null", () => {
    let state = remoteControlDefinition.createInitialState("rc-1") as RemoteControlState;
    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.update-device",
        target: "rc-1",
        payload: { name: "新设备", id: "g-2" },
      })!,
    );
    expect(state.device).toEqual({ name: "新设备", id: "g-2" });
    expect(
      remoteControlDefinition.toCommand({ type: "file.delete", target: "x", payload: {} }),
    ).toBeNull();
  });

  it("set-viewport 更新缩放模式与占位场景，不改连接状态", () => {
    let state = remoteControlDefinition.createInitialState("rc-1") as RemoteControlState;
    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.set-viewport",
        target: "rc-1",
        payload: { scaleMode: "actual", placeholderSceneId: "scene-b" },
      })!,
    );
    expect(state.viewport.scaleMode).toBe("actual");
    expect(state.viewport.placeholderSceneId).toBe("scene-b");
    expect(state.connectionStatus).toBe("disconnected");

    // 只改缩放模式：保留占位场景
    state = remoteControlDefinition.reduce(
      state,
      remoteControlDefinition.toCommand({
        type: "remote.set-viewport",
        target: "rc-1",
        payload: { scaleMode: "fill" },
      })!,
    );
    expect(state.viewport.scaleMode).toBe("fill");
    expect(state.viewport.placeholderSceneId).toBe("scene-b");
  });
});
