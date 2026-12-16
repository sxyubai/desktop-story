export { AppRegistry } from "./registry";
export type { AppDefinition, AppCommand, AppInstance } from "./types";
export type { AnyAppDefinition } from "./registry";
export {
  emptyAllowlist,
  isAllowedOnContext,
  listAllowed,
} from "./allowlist";
export type { SystemContext, SystemAllowlist } from "./allowlist";

export { chatDefinition } from "./apps/chat/definition";
export type { ChatState, ChatMessage, ChatCommand } from "./apps/chat/types";
export { notepadDefinition } from "./apps/notepad/definition";
export type { NotepadState, NotepadCommand } from "./apps/notepad/types";
export { logtableDefinition } from "./apps/logtable/definition";
export type { LogTableState, LogTableCommand } from "./apps/logtable/types";
export { aiclientDefinition } from "./apps/aiclient/definition";
export type {
  AIClientState,
  AIClientCommand,
  AIConversation,
  AIMessage,
  AIContentBlock,
  AIGenerationStatus,
} from "./apps/aiclient/types";
export { browserDefinition } from "./apps/browser/definition";
export type {
  BrowserState,
  BrowserCommand,
  BrowserTab,
  BrowserPage,
  SearchResult,
  ForumPost,
} from "./apps/browser/types";
export { fileExplorerDefinition } from "./apps/file-explorer/definition";
export type { FileExplorerState, FileExplorerCommand, FileEntry } from "./apps/file-explorer/types";
export { remoteControlDefinition } from "./apps/remote-control/definition";
export type {
  RemoteControlState,
  RemoteCommand,
  RemoteDevice,
  RemoteConnectionStatus,
  RemoteScaleMode,
} from "./apps/remote-control/types";
