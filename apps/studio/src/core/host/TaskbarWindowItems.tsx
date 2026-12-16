import type { Win11ThemeTokens } from "@dss/theme-runtime";
import type { TaskbarItem } from "../desktopPreview";
import { HostIcon } from "./hostIcons";

interface TaskbarWindowItemsProps {
  tokens: Win11ThemeTokens;
  items: TaskbarItem[];
  onTaskbarClick: (item: TaskbarItem) => void;
}

/** 任务栏窗口项：纯彩色扁平图标（无文字标题）；复用 listTaskbar 结果与 taskbarClickAction 行为。 */
export function TaskbarWindowItems({ tokens, items, onTaskbarClick }: TaskbarWindowItemsProps) {
  return (
    <div className="host-taskbar-items">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`host-taskbar-item${item.active ? " active" : ""}${
            item.status === "minimized" ? " minimized" : ""
          }`}
          style={{
            width: tokens.taskbar.buttonSize,
            height: tokens.taskbar.buttonSize,
            borderRadius: tokens.taskbar.buttonRadius,
          }}
          onClick={() => onTaskbarClick(item)}
          aria-label={item.title}
        >
          <HostIcon id={item.appType} size={tokens.taskbar.iconSize} />
        </button>
      ))}
    </div>
  );
}
