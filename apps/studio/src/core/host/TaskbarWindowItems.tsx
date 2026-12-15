import type { TaskbarItem } from "../desktopPreview";

interface TaskbarWindowItemsProps {
  items: TaskbarItem[];
  onTaskbarClick: (item: TaskbarItem) => void;
}

/** 任务栏窗口项：复用 listTaskbar 结果与 taskbarClickAction 行为。 */
export function TaskbarWindowItems({ items, onTaskbarClick }: TaskbarWindowItemsProps) {
  return (
    <div className="host-taskbar-items">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`host-taskbar-item${item.active ? " active" : ""}${
            item.status === "minimized" ? " minimized" : ""
          }`}
          onClick={() => onTaskbarClick(item)}
        >
          <span className="host-taskbar-item-glyph">▣</span>
          <span className="host-taskbar-item-title">{item.title}</span>
        </button>
      ))}
    </div>
  );
}
