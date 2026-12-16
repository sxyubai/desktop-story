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
import { BrowserRenderer, nextPreviewTabId } from "./BrowserRenderer";
import { FileExplorerRenderer, formatFileSize, parentDirectoryIdOf } from "./FileExplorerRenderer";
import {
  RemoteControlRenderer,
  statusLabel,
  nextScaleMode,
  scaleModeLabel,
} from "./RemoteControlRenderer";
import { GuestPlaceholderDesktop } from "./GuestPlaceholderDesktop";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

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

describe("BrowserRenderer 视觉与状态映射", () => {
  const twoTabs: BrowserState = {
    activeTabId: "t1",
    tabs: [
      {
        id: "t1",
        title: "主页",
        url: "https://example.com",
        loading: false,
        page: { type: "home", data: { greeting: "Hello" } },
      },
      {
        id: "t2",
        title: "文章",
        url: "https://example.com/a",
        loading: false,
        page: {
          type: "article",
          data: { title: "文章标题", author: "作者", paragraphs: ["段落一"] },
        },
      },
    ],
  };

  it("渲染标签标题与活动标签高亮", () => {
    const html = renderToString(<BrowserRenderer state={twoTabs} />);
    expect(html).toContain("主页");
    expect(html).toContain("文章");
    expect(html).toContain("br-tab active");
  });

  it("home 页面渲染问候语", () => {
    expect(renderToString(<BrowserRenderer state={twoTabs} />)).toContain("Hello");
  });

  it("search-results 渲染查询与结果标题/摘要", () => {
    const state: BrowserState = {
      activeTabId: "t1",
      tabs: [
        {
          id: "t1",
          title: "搜索",
          url: "https://example.com",
          loading: false,
          page: {
            type: "search-results",
            data: {
              query: "查询词",
              results: [{ title: "结果一", url: "https://r1", snippet: "摘要文本" }],
            },
          },
        },
      ],
    };
    const html = renderToString(<BrowserRenderer state={state} />);
    expect(html).toContain("查询词");
    expect(html).toContain("结果一");
    expect(html).toContain("摘要文本");
  });

  it("article 渲染标题/作者/段落", () => {
    const state: BrowserState = {
      activeTabId: "t1",
      tabs: [
        {
          id: "t1",
          title: "文章",
          url: "https://example.com/a",
          loading: false,
          page: {
            type: "article",
            data: { title: "文章标题", author: "作者", paragraphs: ["段落一", "段落二"] },
          },
        },
      ],
    };
    const html = renderToString(<BrowserRenderer state={state} />);
    expect(html).toContain("文章标题");
    expect(html).toContain("作者");
    expect(html).toContain("段落一");
    expect(html).toContain("段落二");
  });

  it("forum 渲染标题与回复作者/正文", () => {
    const state: BrowserState = {
      activeTabId: "t1",
      tabs: [
        {
          id: "t1",
          title: "论坛",
          url: "https://example.com/f",
          loading: false,
          page: {
            type: "forum",
            data: { title: "帖子标题", posts: [{ author: "楼主", body: "回复正文" }] },
          },
        },
      ],
    };
    const html = renderToString(<BrowserRenderer state={state} />);
    expect(html).toContain("帖子标题");
    expect(html).toContain("楼主");
    expect(html).toContain("回复正文");
  });

  it("error 渲染错误码与消息", () => {
    const state: BrowserState = {
      activeTabId: "t1",
      tabs: [
        {
          id: "t1",
          title: "错误",
          url: "https://example.com/e",
          loading: false,
          page: { type: "error", data: { code: "404", message: "页面未找到" } },
        },
      ],
    };
    const html = renderToString(<BrowserRenderer state={state} />);
    expect(html).toContain("404");
    expect(html).toContain("页面未找到");
  });

  it("loading 时显示加载态，不渲染页面", () => {
    const state: BrowserState = {
      activeTabId: "t1",
      tabs: [
        {
          id: "t1",
          title: "加载",
          url: "https://example.com",
          loading: true,
          page: { type: "home", data: { greeting: "不该出现" } },
        },
      ],
    };
    const html = renderToString(<BrowserRenderer state={state} />);
    expect(html).toContain("加载中…");
    expect(html).not.toContain("不该出现");
  });

  it("无活动标签渲染空态", () => {
    const state: BrowserState = { tabs: [], activeTabId: null };
    expect(renderToString(<BrowserRenderer state={state} />)).toContain("无标签页");
  });

  it("renderInstance 接收通用命令回调并渲染浏览器", () => {
    const el = renderInstance(instance<BrowserState>("browser", "br1", twoTabs), () => {});
    expect(renderToString(el)).toContain("主页");
  });

  it("新建标签 ID 对照已有标签查重避让：重挂载序号归零后跳过冲突值", () => {
    // 空实例：序号从 1 单调递增。
    const fresh = { current: 0 };
    expect(nextPreviewTabId([], fresh)).toBe("preview-tab-1");
    expect(nextPreviewTabId([], fresh)).toBe("preview-tab-2");

    // 模拟组件重挂载后序号归零，但已有上一周期留下的 preview-tab-1/2/3。
    const remount = { current: 0 };
    const existing = ["preview-tab-1", "preview-tab-2", "preview-tab-3"];
    expect(nextPreviewTabId(existing, remount)).toBe("preview-tab-4");
    expect(nextPreviewTabId(existing, remount)).toBe("preview-tab-5");

    // 非 preview-tab 命名的既有标签不干扰避让起点。
    const mixed = { current: 0 };
    expect(nextPreviewTabId(["t1", "t2"], mixed)).toBe("preview-tab-1");
  });
});

describe("FileExplorerRenderer 视觉与状态映射", () => {
  const rootState: FileExplorerState = {
    currentDirectoryId: null,
    entries: [
      { id: "d1", name: "文档", type: "folder", parentId: null },
      { id: "f1", name: "a.txt", type: "file", parentId: null, extension: "txt", size: 4096 },
      { id: "f2", name: "b.md", type: "file", parentId: "d1", extension: "md", size: 12288 },
    ],
    selectedIds: ["f1"],
  };

  it("根目录只渲染当前可见条目，子目录内文件不出现", () => {
    const html = renderToString(<FileExplorerRenderer state={rootState} />);
    expect(html).toContain("文档");
    expect(html).toContain("a.txt");
    expect(html).toContain("4 KB");
    expect(html).not.toContain("b.md");
  });

  it("选中条目高亮，根目录路径显示此电脑", () => {
    const html = renderToString(<FileExplorerRenderer state={rootState} />);
    expect(html).toContain("fe-entry file selected");
    expect(html).toContain("此电脑");
  });

  it("进入子目录后路径名派生显示，仅列子目录条目", () => {
    const childState: FileExplorerState = {
      currentDirectoryId: "d1",
      entries: rootState.entries,
      selectedIds: ["f2"],
    };
    const html = renderToString(<FileExplorerRenderer state={childState} />);
    expect(html).toContain("文档");
    expect(html).toContain("b.md");
    expect(html).not.toContain("a.txt");
    expect(html).toContain("fe-entry file selected");
  });

  it("空目录渲染空态", () => {
    const empty: FileExplorerState = { currentDirectoryId: null, entries: [], selectedIds: [] };
    expect(renderToString(<FileExplorerRenderer state={empty} />)).toContain("空文件夹");
  });

  it("renderInstance 接收通用命令回调并渲染文件资源管理器", () => {
    const el = renderInstance(instance<FileExplorerState>("file-explorer", "fe1", rootState), () => {});
    expect(renderToString(el)).toContain("a.txt");
  });

  it("formatFileSize 边界：B / KB / MB 分级，非有限数与负数按占位", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1024)).toBe("1 KB");
    expect(formatFileSize(12288)).toBe("12 KB");
    expect(formatFileSize(1048576)).toBe("1 MB");
    expect(formatFileSize(-1)).toBe("—");
    expect(formatFileSize(Number.NaN)).toBe("—");
    expect(formatFileSize(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("parentDirectoryIdOf 由当前目录 parentId 派生上级；根目录与顶层目录均为 null", () => {
    const threeLevel: FileExplorerState = {
      currentDirectoryId: "p1",
      entries: [
        { id: "d1", name: "文档", type: "folder", parentId: null },
        { id: "p1", name: "项目", type: "folder", parentId: "d1" },
        { id: "l1", name: "设计稿", type: "folder", parentId: "p1" },
      ],
      selectedIds: [],
    };
    expect(parentDirectoryIdOf(threeLevel)).toBe("d1");
    const atLeaf = { ...threeLevel, currentDirectoryId: "l1" };
    expect(parentDirectoryIdOf(atLeaf)).toBe("p1");
    const atTop = { ...threeLevel, currentDirectoryId: "d1" };
    expect(parentDirectoryIdOf(atTop)).toBeNull();
    const atRoot = { ...threeLevel, currentDirectoryId: null };
    expect(parentDirectoryIdOf(atRoot)).toBeNull();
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

  it("remote-control 已连接态在视口内渲染 XP 桌面占位组件", () => {
    const state: RemoteControlState = {
      device: { name: "Guest-PC", id: "g-1" },
      connectionStatus: "connected",
      errorMessage: null,
      viewport: { scaleMode: "fit", placeholderSceneId: "scene-a" },
    };
    const el = renderInstance(instance<RemoteControlState>("remote-control", "rc1", state));
    const html = renderToString(el);
    expect(html).toContain("Guest-PC");
    expect(html).toContain("已连接");
    expect(html).toContain("xp-ph-desktop");
    expect(html).toContain("data-placeholder=\"guest-xp\"");
    expect(html).toContain("我的电脑");
    expect(html).toContain("回收站");
    expect(html).toContain("聊天");
    expect(html).toContain("记事本");
    // placeholderSceneId 仅作展示角标，不作为 Guest 场景加载选择器。
    expect(html).toContain("scene-a");
  });

  it("remote-control 仅 connected 态渲染 XP 占位；其余三态均不出现", () => {
    const base: RemoteControlState = {
      device: { name: "Guest-PC", id: "g-1" },
      connectionStatus: "disconnected",
      errorMessage: null,
      viewport: { scaleMode: "fit", placeholderSceneId: null },
    };
    const disconnected: RemoteControlState = base;
    const connecting: RemoteControlState = { ...base, connectionStatus: "connecting" };
    const error: RemoteControlState = {
      ...base,
      connectionStatus: "connection-error",
      errorMessage: "网络超时",
    };
    for (const s of [disconnected, connecting, error]) {
      expect(renderToString(<RemoteControlRenderer state={s} />)).not.toContain("xp-ph-desktop");
    }
  });

  it("remote-control 未连接态渲染未连接占位；连接中态显示正在连接", () => {
    const disconnected: RemoteControlState = {
      device: { name: "", id: "" },
      connectionStatus: "disconnected",
      errorMessage: null,
      viewport: { scaleMode: "fit", placeholderSceneId: null },
    };
    expect(renderToString(<RemoteControlRenderer state={disconnected} />)).toContain("未连接");

    const connecting: RemoteControlState = {
      ...disconnected,
      connectionStatus: "connecting",
    };
    expect(renderToString(<RemoteControlRenderer state={connecting} />)).toContain("正在连接");
  });

  it("remote-control 连接失败态渲染错误信息", () => {
    const state: RemoteControlState = {
      device: { name: "Guest-PC", id: "g-1" },
      connectionStatus: "connection-error",
      errorMessage: "网络超时",
      viewport: { scaleMode: "fit", placeholderSceneId: null },
    };
    expect(renderToString(<RemoteControlRenderer state={state} />)).toContain("网络超时");
    expect(renderToString(<RemoteControlRenderer state={state} />)).toContain("连接失败");
  });

  it("statusLabel / nextScaleMode / scaleModeLabel 纯派生", () => {
    expect(statusLabel.disconnected).toBe("未连接");
    expect(statusLabel.connecting).toBe("正在连接");
    expect(statusLabel.connected).toBe("已连接");
    expect(statusLabel["connection-error"]).toBe("连接失败");

    expect(nextScaleMode("fit")).toBe("fill");
    expect(nextScaleMode("fill")).toBe("actual");
    expect(nextScaleMode("actual")).toBe("fit");
    expect(scaleModeLabel("fit")).toBe("适应");
    expect(scaleModeLabel("actual")).toBe("实际大小");
  });

  it("renderInstance 接收通用命令回调并渲染远程控制客户端", () => {
    const state: RemoteControlState = {
      device: { name: "Guest-PC", id: "g-1" },
      connectionStatus: "disconnected",
      errorMessage: null,
      viewport: { scaleMode: "fit", placeholderSceneId: null },
    };
    const el = renderInstance(instance<RemoteControlState>("remote-control", "rc1", state), () => {});
    expect(renderToString(el)).toContain("Guest-PC");
  });
});

describe("GuestPlaceholderDesktop（XP 静态占位，隔离边界）", () => {
  it("独立渲染静态图标、任务栏与固定时钟；场景标识仅作角标", () => {
    const html = renderToString(<GuestPlaceholderDesktop sceneId="scene-xp-01" />);
    expect(html).toContain("xp-ph-desktop");
    expect(html).toContain("我的电脑");
    expect(html).toContain("回收站");
    expect(html).toContain("聊天");
    expect(html).toContain("记事本");
    expect(html).toContain("12:00");
    expect(html).toContain("scene-xp-01");
  });

  it("无场景标识时不渲染角标，其余占位画面完整", () => {
    const html = renderToString(<GuestPlaceholderDesktop />);
    expect(html).not.toContain("scene-xp-01");
    expect(html).toContain("xp-ph-taskbar");
  });

  it("源码不依赖 Guest Runtime / WM / Registry / 快照等运行时模块", () => {
    const src = readFileSync(
      fileURLToPath(new URL("./GuestPlaceholderDesktop.tsx", import.meta.url)),
      "utf8",
    );
    const forbidden = [
      "@dss/window-manager",
      "@dss/desktop-runtime",
      "@dss/app-runtime",
      "@dss/story-runtime",
      "XpStage",
      "getStateAtFrame",
    ];
    for (const token of forbidden) {
      expect(src).not.toContain(token);
    }
    // 纯展示组件：不引入本地状态 Hook。
    expect(src).not.toMatch(/useState|useEffect/);
  });
});
