import type { ComponentType } from "react";
import type { ChatState, NotepadState, LogTableState } from "@dss/app-runtime";
import { ChatRenderer } from "./ChatRenderer";
import { NotepadRenderer } from "./NotepadRenderer";
import { LogTableRenderer } from "./LogTableRenderer";

/** 渲染器映射：appType → 组件。组件只接收对应状态类型。 */
const rendererMap = {
  chat: ChatRenderer as ComponentType<{ state: ChatState }>,
  notepad: NotepadRenderer as ComponentType<{ state: NotepadState }>,
  logtable: LogTableRenderer as ComponentType<{ state: LogTableState }>,
} as const;

export type AppType = keyof typeof rendererMap;

/** 取某应用类型的渲染器；未注册返回 undefined。 */
export function getRenderer(appType: AppType) {
  return rendererMap[appType];
}
