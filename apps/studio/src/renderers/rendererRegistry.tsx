import type { ReactNode } from "react";
import type { AppInstanceState } from "@dss/story-runtime";
import type { ChatState, NotepadState, LogTableState } from "@dss/app-runtime";
import { ChatRenderer } from "./ChatRenderer";
import { NotepadRenderer } from "./NotepadRenderer";
import { LogTableRenderer } from "./LogTableRenderer";

/** 渲染适配器：负责把擦除后的实例状态收窄为对应类型，再交给具体 Renderer。 */
interface RendererAdapter {
  appType: string;
  /** 类型守卫：判断 instance.state 是否属于本适配器的状态类型。 */
  guard: (instance: AppInstanceState) => boolean;
  render: (instance: AppInstanceState) => ReactNode;
}

/** 各应用的状态类型守卫与渲染。适配器是类型擦除与 React 渲染之间的唯一边界。 */
const adapters: Record<string, RendererAdapter> = {
  chat: {
    appType: "chat",
    guard: (instance): instance is AppInstanceState<ChatState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as ChatState).messages),
    render: (instance) => <ChatRenderer state={(instance.state as ChatState)} />,
  },
  notepad: {
    appType: "notepad",
    guard: (instance): instance is AppInstanceState<NotepadState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as NotepadState).lines),
    render: (instance) => <NotepadRenderer state={(instance.state as NotepadState)} />,
  },
  logtable: {
    appType: "logtable",
    guard: (instance): instance is AppInstanceState<LogTableState> =>
      typeof instance.state === "object" &&
      instance.state !== null &&
      Array.isArray((instance.state as LogTableState).headers),
    render: (instance) => <LogTableRenderer state={(instance.state as LogTableState)} />,
  },
};

/** 按 appType 渲染实例；未注册或状态未通过守卫时返回 null。 */
export function renderInstance(instance: AppInstanceState): ReactNode {
  const adapter = adapters[instance.appType];
  if (!adapter || !adapter.guard(instance)) return null;
  return adapter.render(instance);
}
