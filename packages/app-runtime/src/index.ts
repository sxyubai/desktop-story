export { AppRegistry } from "./registry";
export type { AppDefinition, AppCommand, AppInstance } from "./types";
export type { AnyAppDefinition } from "./registry";

export { chatDefinition } from "./apps/chat/definition";
export type { ChatState, ChatMessage, ChatCommand } from "./apps/chat/types";
export { notepadDefinition } from "./apps/notepad/definition";
export type { NotepadState, NotepadCommand } from "./apps/notepad/types";
export { logtableDefinition } from "./apps/logtable/definition";
export type { LogTableState, LogTableCommand } from "./apps/logtable/types";
