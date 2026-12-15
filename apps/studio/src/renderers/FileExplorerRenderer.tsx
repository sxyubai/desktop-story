import type { FileExplorerState } from "@dss/app-runtime";

/** 文件资源管理器渲染器：列出当前目录可见条目与选中态，只读状态。 */
export function FileExplorerRenderer({ state }: { state: FileExplorerState }) {
  const entries = state?.entries ?? [];
  const selected = new Set(state?.selectedIds ?? []);
  const visible = entries.filter((e) => e.parentId === state.currentDirectoryId);
  if (!visible.length) return <div className="fe-body fe-empty">空文件夹</div>;
  return (
    <div className="fe-body">
      {visible.map((e) => (
        <div key={e.id} className={`fe-entry ${e.type} ${selected.has(e.id) ? "selected" : ""}`}>
          <span className="fe-icon">{e.type === "folder" ? "📁" : "📄"}</span>
          <span className="fe-name">{e.name}</span>
          {e.size !== undefined ? <span className="fe-size">{e.size}</span> : null}
        </div>
      ))}
    </div>
  );
}
