import type { ThemeSpec } from "@dss/core";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import type { TaskbarItem } from "../desktopPreview";
import { StartButton } from "./StartButton";
import { TaskbarWindowItems } from "./TaskbarWindowItems";
import { SystemTray } from "./SystemTray";

interface HostTaskbarProps {
  theme: ThemeSpec;
  tokens: Win11ThemeTokens;
  items: TaskbarItem[];
  clock: string;
  startOpen: boolean;
  onToggleStart: () => void;
  onTaskbarClick: (item: TaskbarItem) => void;
}

/** Win11 任务栏：开始按钮 + 窗口项 + 托盘；高度/背景走 ThemeSpec 通用字段。 */
export function HostTaskbar({
  theme,
  tokens,
  items,
  clock,
  startOpen,
  onToggleStart,
  onTaskbarClick,
}: HostTaskbarProps) {
  return (
    <div
      className="host-taskbar"
      style={{
        height: theme.taskbar.height,
        background: theme.taskbar.background,
      }}
    >
      <div className="host-taskbar-center" style={{ gap: tokens.taskbar.gap }}>
        <StartButton open={startOpen} onToggle={onToggleStart} />
        <TaskbarWindowItems items={items} onTaskbarClick={onTaskbarClick} />
      </div>
      <SystemTray clock={clock} />
    </div>
  );
}
