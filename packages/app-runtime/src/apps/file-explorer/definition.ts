import type { AppDefinition } from "../../types";
import type { FileExplorerCommand, FileExplorerState, FileEntry } from "./types";

/** 当前目录可见条目（parentId 指向当前目录或根）。 */
function visibleIn(state: FileExplorerState): FileEntry[] {
  return state.entries.filter((e) => e.parentId === state.currentDirectoryId);
}

function isFolder(state: FileExplorerState, id: string | null): boolean {
  return state.entries.some((e) => e.id === id && e.type === "folder");
}

/**
 * 文件资源管理器纯逻辑：虚拟目录 / 选中 / 条目增删归约。
 * ID 由事件提供；不操作真实磁盘；首期非空文件夹不可删。
 */
export const fileExplorerDefinition: AppDefinition<FileExplorerState, FileExplorerCommand> = {
  appType: "file-explorer",

  createInitialState: () => ({ currentDirectoryId: null, entries: [], selectedIds: [] }),

  reduce: (state, command) => {
    switch (command.type) {
      case "file:navigate": {
        const { directoryId } = command.payload;
        if (directoryId !== null && !isFolder(state, directoryId)) return state;
        return { ...state, currentDirectoryId: directoryId, selectedIds: [] };
      }

      case "file:select": {
        const visible = new Set(visibleIn(state).map((e) => e.id));
        const selectedIds = command.payload.ids.filter((id) => visible.has(id));
        return { ...state, selectedIds };
      }

      case "file:create-entry": {
        const entry = command.payload.entry;
        // ID 唯一；父级必须为根或存在的文件夹。
        if (state.entries.some((e) => e.id === entry.id)) return state;
        if (entry.parentId !== null && !isFolder(state, entry.parentId)) return state;
        return { ...state, entries: [...state.entries, entry] };
      }

      case "file:delete-entry": {
        const { id } = command.payload;
        const target = state.entries.find((e) => e.id === id);
        if (!target) return state;
        // 拒绝删除当前所在目录，避免留下指向已不存在目录的 currentDirectoryId。
        if (state.currentDirectoryId === id) return state;
        // 文件夹：首期非空不可删（存在子条目即拒绝）。
        if (target.type === "folder" && state.entries.some((e) => e.parentId === id)) {
          return state;
        }
        const entries = state.entries.filter((e) => e.id !== id);
        const selectedIds = state.selectedIds.filter((sid) => sid !== id);
        return { ...state, entries, selectedIds };
      }

      default:
        return state;
    }
  },

  toCommand: (event) => {
    switch (event.type) {
      case "file.navigate":
        return { type: "file:navigate", payload: event.payload } as FileExplorerCommand;
      case "file.select":
        return { type: "file:select", payload: event.payload } as FileExplorerCommand;
      case "file.create":
        return { type: "file:create-entry", payload: event.payload } as FileExplorerCommand;
      case "file.delete":
        return { type: "file:delete-entry", payload: event.payload } as FileExplorerCommand;
      default:
        return null;
    }
  },
};
