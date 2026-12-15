export type FileEntryType = "file" | "folder";

/** 虚拟文件条目（扁平 entries + parentId，不嵌套目录树）。 */
export interface FileEntry {
  id: string;
  name: string;
  type: FileEntryType;
  parentId: string | null;
  extension?: string;
  size?: number;
  modifiedLabel?: string; // 剧情固定文字，不读系统时间
}

/** 文件资源管理器实例状态（纯可序列化数据）。 */
export interface FileExplorerState {
  /** 当前目录权威定位；路径展示由它沿 parentId 派生，不作权威状态。 */
  currentDirectoryId: string | null;
  entries: FileEntry[];
  selectedIds: string[];
}

export type FileExplorerCommand =
  | { type: "file:navigate"; payload: { directoryId: string | null } }
  | { type: "file:select"; payload: { ids: string[] } }
  | { type: "file:create-entry"; payload: { entry: FileEntry } }
  | { type: "file:delete-entry"; payload: { id: string } };
