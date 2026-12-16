import type { AppCommand, FileExplorerState } from "@dss/app-runtime";

/** 把条目字节数格式化为可读大小（纯展示派生，不改动 State）。非有限数 / 负数按占位处理。 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}

/** 由当前目录条目自身 parentId 派生上级目录；根目录再上级为 null。不维护路径栈。 */
export function parentDirectoryIdOf(state: FileExplorerState): string | null {
  const current = state.entries.find((e) => e.id === state.currentDirectoryId);
  return current?.parentId ?? null;
}

interface FileExplorerRendererProps {
  state: FileExplorerState;
  /** 通用预览命令回调；Renderer 只发 Command，不直接修改 FileExplorerState。 */
  onCommand?: (command: AppCommand) => void;
}

/**
 * 文件资源管理器渲染器：路径条 + 当前目录可见条目列表 + 选中态。
 * 单击选中、双击文件夹进入；导航 / 选择经通用命令回调进入预览归约通道。
 * 条目增删由剧情事件驱动，Renderer 不提供本地删除入口；不操作真实磁盘。
 */
export function FileExplorerRenderer({ state, onCommand }: FileExplorerRendererProps) {
  const entries = state?.entries ?? [];
  const currentId = state?.currentDirectoryId ?? null;
  const selected = new Set(state?.selectedIds ?? []);
  const visible = entries.filter((e) => e.parentId === currentId);

  // 路径名由 currentDirectoryId 沿 entries 派生，只读展示，不作权威状态。
  const current = entries.find((e) => e.id === currentId) ?? null;
  const breadcrumb = current ? current.name : "此电脑";

  const selectEntry = (id: string) => {
    onCommand?.({ type: "file:select", payload: { ids: [id] } });
  };

  const openFolder = (id: string) => {
    onCommand?.({ type: "file:navigate", payload: { directoryId: id } });
  };

  // 上一级：由当前目录条目自身的 parentId 派生上级目录；根目录再上级为 null。
  // 不维护路径栈，权威定位仍是 currentDirectoryId。
  const goUp = () => {
    onCommand?.({ type: "file:navigate", payload: { directoryId: parentDirectoryIdOf(state) } });
  };

  return (
    <div className="fe-body">
      <div className="fe-toolbar">
        <button type="button" className="fe-up" onClick={goUp} title="回到上一级目录">
          ↑
        </button>
        <div className="fe-path">{breadcrumb}</div>
      </div>
      <div className="fe-list">
        {visible.length === 0 ? (
          <div className="fe-empty">空文件夹</div>
        ) : (
          visible.map((e) => (
            <div
              key={e.id}
              className={`fe-entry ${e.type} ${selected.has(e.id) ? "selected" : ""}`}
              onClick={() => selectEntry(e.id)}
              onDoubleClick={() => {
                if (e.type === "folder") openFolder(e.id);
              }}
            >
              <span className="fe-icon">{e.type === "folder" ? "📁" : "📄"}</span>
              <span className="fe-name">{e.name}</span>
              {e.size !== undefined ? <span className="fe-size">{formatFileSize(e.size)}</span> : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
