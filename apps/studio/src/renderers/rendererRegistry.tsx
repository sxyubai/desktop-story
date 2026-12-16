import type { ReactNode } from "react";
import type { AppInstanceState } from "@dss/story-runtime";
import type {
  ChatState,
  NotepadState,
  LogTableState,
  AIClientState,
  BrowserState,
  FileExplorerState,
  RemoteControlState,
  AppCommand,
} from "@dss/app-runtime";
import { ChatRenderer } from "./ChatRenderer";
import { NotepadRenderer } from "./NotepadRenderer";
import { LogTableRenderer } from "./LogTableRenderer";
import { AIClientRenderer } from "./AIClientRenderer";
import { BrowserRenderer } from "./BrowserRenderer";
import { FileExplorerRenderer } from "./FileExplorerRenderer";
import { RemoteControlRenderer } from "./RemoteControlRenderer";

/** 渲染适配器：负责把擦除后的实例状态收窄为对应类型，再交给具体 Renderer。 */
interface RendererAdapter {
  appType: string;
  /** 类型守卫：判断 instance.state 是否属于本适配器的状态类型。 */
  guard: (instance: AppInstanceState) => boolean;
  /** 通用预览命令回调（业务 Command 结构由各应用 Definition 决定）；不区分应用专用回调。 */
  render: (instance: AppInstanceState, onCommand?: (command: AppCommand) => void) => ReactNode;
}

/** 各应用的状态类型守卫与渲染。适配器是类型擦除与 React 渲染之间的唯一边界。 */
const adapters: Record<string, RendererAdapter> = {
  chat: {
    appType: "chat",
    guard: (instance): instance is AppInstanceState<ChatState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as ChatState).messages),
    render: (instance) => <ChatRenderer state={instance.state as ChatState} />,
  },
  notepad: {
    appType: "notepad",
    guard: (instance): instance is AppInstanceState<NotepadState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as NotepadState).lines),
    render: (instance) => <NotepadRenderer state={instance.state as NotepadState} />,
  },
  logtable: {
    appType: "logtable",
    guard: (instance): instance is AppInstanceState<LogTableState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as LogTableState).headers),
    render: (instance) => <LogTableRenderer state={instance.state as LogTableState} />,
  },
  aiclient: {
    appType: "aiclient",
    guard: (instance): instance is AppInstanceState<AIClientState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as AIClientState).conversations),
    render: (instance, onCommand) => (
      <AIClientRenderer state={instance.state as AIClientState} onCommand={onCommand} />
    ),
  },
  browser: {
    appType: "browser",
    guard: (instance): instance is AppInstanceState<BrowserState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as BrowserState).tabs),
    render: (instance, onCommand) => (
      <BrowserRenderer state={instance.state as BrowserState} onCommand={onCommand} />
    ),
  },
  "file-explorer": {
    appType: "file-explorer",
    guard: (instance): instance is AppInstanceState<FileExplorerState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as FileExplorerState).entries),
    render: (instance, onCommand) => (
      <FileExplorerRenderer state={instance.state as FileExplorerState} onCommand={onCommand} />
    ),
  },
  "remote-control": {
    appType: "remote-control",
    guard: (instance): instance is AppInstanceState<RemoteControlState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      typeof (instance.state as RemoteControlState).connectionStatus === "string",
    render: (instance, onCommand) => (
      <RemoteControlRenderer state={instance.state as RemoteControlState} onCommand={onCommand} />
    ),
  },
};

/** 按 appType 渲染实例；未注册或状态未通过守卫时返回 null。 */
export function renderInstance(
  instance: AppInstanceState,
  onCommand?: (command: AppCommand) => void,
): ReactNode {
  const adapter = adapters[instance.appType];
  if (!adapter || !adapter.guard(instance)) return null;
  return adapter.render(instance, onCommand);
}
