import type { Win11ThemeTokens } from "@dss/theme-runtime";
import type { TaskbarItem } from "../desktopPreview";
import { StartButton } from "./StartButton";
import { TaskbarWindowItems } from "./TaskbarWindowItems";
import { SystemTray } from "./SystemTray";

interface HostTaskbarProps {
  tokens: Win11ThemeTokens;
  items: TaskbarItem[];
  clock: string;
  startOpen: boolean;
  onToggleStart: () => void;
  onTaskbarClick: (item: TaskbarItem) => void;
}

/** Win11 任务栏：开始按钮 + 窗口项 + 托盘；高度 / 背景归 tokens.taskbar 权威（§6.2）。 */
export function HostTaskbar({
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
        height: tokens.taskbar.height,
        background: tokens.taskbar.background,
        backdropFilter: `blur(${tokens.effects.taskbarBlur}px)`,
        WebkitBackdropFilter: `blur(${tokens.effects.taskbarBlur}px)`,
        ["--taskbar-active" as string]: tokens.taskbar.activeIndicator,
      }}
    >
      <div className="host-taskbar-center" style={{ gap: tokens.taskbar.gap }}>
        <StartButton open={startOpen} onToggle={onToggleStart} />
        <TaskbarWindowItems tokens={tokens} items={items} onTaskbarClick={onTaskbarClick} />
      </div>
      <SystemTray tokens={tokens} clock={clock} />
    </div>
  );
}
