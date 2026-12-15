import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import type { AppInstanceState } from "@dss/story-runtime";
import type {
  ChatState,
  NotepadState,
  LogTableState,
  AIClientState,
  BrowserState,
  FileExplorerState,
  RemoteControlState,
} from "@dss/app-runtime";
import { renderInstance } from "./rendererRegistry";
import { ChatRenderer } from "./ChatRenderer";
import { NotepadRenderer } from "./NotepadRenderer";
import { LogTableRenderer } from "./LogTableRenderer";
import { AIClientRenderer } from "./AIClientRenderer";

function instance<T>(appType: string, instanceId: string, state: T): AppInstanceState<T> {
  return { appType, instanceId, state };
}

describe("Renderers 只渲染状态、不改状态", () => {
  it("ChatRenderer 渲染消息文本", () => {
    const state: ChatState = { messages: [{ who: "other", text: "房租 600" }] };
    const html = renderToString(<ChatRenderer state={state} />);
    expect(html).toContain("房租 600");
    expect(state.messages).toHaveLength(1);
  });

  it("NotepadRenderer 渲染每行", () => {
    const state: NotepadState = { lines: ["房租 600", "现金 190"] };
    const html = renderToString(<NotepadRenderer state={state} />);
    expect(html).toContain("房租 600");
    expect(html).toContain("现金 190");
  });

  it("LogTableRenderer 渲染表头与行", () => {
    const state: LogTableState = { headers: ["时间", "拼音"], rows: [["23:00:41", "bie ji"]] };
    const html = renderToString(<LogTableRenderer state={state} />);
    expect(html).toContain("时间");
    expect(html).toContain("bie ji");
  });

  it("LogTableRenderer 无表头时返回空", () => {
    const state: LogTableState = { headers: [], rows: [] };
    expect(renderToString(<LogTableRenderer state={state} />)).toBe("");
  });
});

describe("AIClientRenderer 视觉与状态映射", () => {
  const richState: AIClientState = {
    activeConversationId: "c1",
    conversations: [
      {
        id: "c1",
        title: "会话一",
        generationStatus: "generating",
        messages: [
          {
            id: "u1",
            role: "user",
            status: "complete",
            blocks: [{ type: "text", content: "提问文本" }],
          },
          {
            id: "a1",
            role: "assistant",
            status: "streaming",
            blocks: [
              { type: "text", content: "回答文本" },
              { type: "code", language: "ts", content: "const x = 1;" },
              { type: "attachment", name: "demo.ts" },
            ],
          },
        ],
      },
      { id: "c2", title: "会话二", generationStatus: "idle", messages: [] },
    ],
  };

  it("渲染会话侧栏与当前会话高亮", () => {
    const html = renderToString(<AIClientRenderer state={richState} />);
    expect(html).toContain("会话一");
    expect(html).toContain("会话二");
    expect(html).toContain("ai-conv active");
  });

  it("渲染文本 / 代码语言与内容 / 附件名", () => {
    const html = renderToString(<AIClientRenderer state={richState} />);
    expect(html).toContain("提问文本");
    expect(html).toContain("回答文本");
    expect(html).toContain("ts");
    expect(html).toContain("const x = 1;");
    expect(html).toContain("demo.ts");
  });

  it("generating 状态行与消息 streaming 标记出现", () => {
    const html = renderToString(<AIClientRenderer state={richState} />);
    expect(html).toContain("生成中…");
    expect(html).toContain("ai-streaming");
  });

  it("thinking 状态行显示思考中；idle 不显示状态行", () => {
    const thinking: AIClientState = {
      activeConversationId: "c1",
      conversations: [{ id: "c1", title: "思考会话", generationStatus: "thinking", messages: [] }],
    };
    expect(renderToString(<AIClientRenderer state={thinking} />)).toContain("思考中…");
    const idle: AIClientState = {
      activeConversationId: "c1",
      conversations: [{ id: "c1", title: "空闲会话", generationStatus: "idle", messages: [] }],
    };
    const idleHtml = renderToString(<AIClientRenderer state={idle} />);
    expect(idleHtml).not.toContain("思考中…");
    expect(idleHtml).not.toContain("生成中…");
  });

  it("无活动会话渲染空态", () => {
    const empty: AIClientState = { conversations: [], activeConversationId: null };
    expect(renderToString(<AIClientRenderer state={empty} />)).toContain("暂无会话");
  });

  it("renderInstance 接收通用命令回调并渲染 AI Client（归约链路由 previewState 通道测试覆盖）", () => {
    const el = renderInstance(instance<AIClientState>("aiclient", "ai1", richState), () => {});
    expect(renderToString(el)).toContain("会话一");
  });
});

describe("renderInstance 适配器类型守卫", () => {
  it("正确接收 ChatState 并渲染", () => {
    const el = renderInstance(
      instance<ChatState>("chat", "c1", {
        messages: [{ who: "other", text: "你好" }],
      }),
    );
    expect(renderToString(el)).toContain("你好");
  });

  it("chat 收到 NotepadState 被守卫拒绝（返回空）", () => {
    const el = renderInstance(instance<NotepadState>("chat", "c1", { lines: ["a"] }));
    expect(renderToString(el)).toBe("");
  });

  it("notepad 收到 ChatState 被守卫拒绝（返回空）", () => {
    const el = renderInstance(instance<ChatState>("notepad", "n1", { messages: [] }));
    expect(renderToString(el)).toBe("");
  });

  it("未注册 appType 返回空", () => {
    const el = renderInstance(instance("unknown", "x1", {}));
    expect(renderToString(el)).toBe("");
  });

  it("aiclient 收到会话状态并渲染标题", () => {
    const state: AIClientState = {
      conversations: [{ id: "c1", title: "会话一", messages: [], generationStatus: "idle" }],
      activeConversationId: "c1",
    };
    const el = renderInstance(instance<AIClientState>("aiclient", "ai1", state));
    expect(renderToString(el)).toContain("会话一");
  });

  it("aiclient 收到浏览器状态被守卫拒绝", () => {
    const el = renderInstance(
      instance<BrowserState>("aiclient", "ai1", { tabs: [], activeTabId: null }),
    );
    expect(renderToString(el)).toBe("");
  });

  it("browser 收到标签页状态并渲染地址", () => {
    const state: BrowserState = {
      tabs: [
        {
          id: "t1",
          title: "主页",
          url: "https://example.com",
          loading: false,
          page: { type: "home", data: { greeting: "Hello" } },
        },
      ],
      activeTabId: "t1",
    };
    const el = renderInstance(instance<BrowserState>("browser", "br1", state));
    expect(renderToString(el)).toContain("https://example.com");
  });

  it("file-explorer 收到条目状态并渲染文件名", () => {
    const state: FileExplorerState = {
      currentDirectoryId: null,
      entries: [{ id: "f1", name: "a.txt", type: "file", parentId: null }],
      selectedIds: [],
    };
    const el = renderInstance(instance<FileExplorerState>("file-explorer", "fe1", state));
    expect(renderToString(el)).toContain("a.txt");
  });

  it("remote-control 收到连接状态并渲染设备名", () => {
    const state: RemoteControlState = {
      device: { name: "Guest-PC", id: "g-1" },
      connectionStatus: "connected",
      errorMessage: null,
      viewport: { scaleMode: "fit", placeholderSceneId: "scene-a" },
    };
    const el = renderInstance(instance<RemoteControlState>("remote-control", "rc1", state));
    expect(renderToString(el)).toContain("Guest-PC");
  });
});
