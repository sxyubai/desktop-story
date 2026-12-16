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
        <div className="host-taskbar-search" role="search" aria-label="搜索">
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <line x1="15" y1="15" x2="20" y2="20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="host-taskbar-search-text">搜索</span>
        </div>
        <TaskbarWindowItems tokens={tokens} items={items} onTaskbarClick={onTaskbarClick} />
      </div>
      <SystemTray tokens={tokens} clock={clock} />
    </div>
  );
}
