import type { MouseEvent as ReactMouseEvent } from "react";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { hostIconEntry } from "./hostIconMap";
import { HostIcon } from "./hostIcons";

interface HostStartMenuProps {
  tokens: Win11ThemeTokens;
  onMouseDown: (e: ReactMouseEvent) => void;
}

/**
 * 开始菜单浮层。条目清单、推荐区、用户/电源文案属甲方呈现取舍，本轮为占位基线。
 */
export function HostStartMenu({ tokens, onMouseDown }: HostStartMenuProps) {
  const entries = ["aiclient", "browser", "file-explorer", "remote-control"]
    .map((id) => ({ id, entry: hostIconEntry(id) }))
    .filter((e): e is { id: string; entry: NonNullable<typeof e.entry> } => !!e.entry);

  return (
    <div
      className="host-start-menu"
      style={{
        width: tokens.startMenu.width,
        background: tokens.startMenu.background,
        border: `1px solid ${tokens.startMenu.border}`,
        borderRadius: tokens.startMenu.radius,
        boxShadow: tokens.startMenu.shadow,
        gap: tokens.startMenu.gap,
        backdropFilter: `blur(${tokens.effects.menuBlur}px)`,
        WebkitBackdropFilter: `blur(${tokens.effects.menuBlur}px)`,
      }}
      onMouseDown={onMouseDown}
    >
      <div className="host-start-section">
        <div className="host-start-section-title">已固定</div>
        <div className="host-start-pinned" style={{ gap: tokens.startMenu.gap }}>
          {entries.map(({ id, entry }) => (
            <button key={id} type="button" className="host-start-tile">
              <HostIcon id={id} size={tokens.icons.appSize} />
              <span className="host-start-tile-label">{entry.title}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="host-start-section">
        <div className="host-start-section-title">推荐</div>
        <div className="host-start-recommended">
          <span className="host-start-placeholder">（推荐条目待甲方取舍定稿）</span>
        </div>
      </div>

      <div className="host-start-footer">
        <span className="host-start-user">
          <span className="host-start-avatar" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18">
              <circle cx="12" cy="8" r="4" fill="currentColor" />
              <path d="M4 20c1.5-3.5 5-5 8-5s6.5 1.5 8 5" fill="currentColor" />
            </svg>
          </span>
          <span>用户</span>
        </span>
        <button type="button" className="host-start-power" aria-label="电源">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M12 3v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M7 7.5a7 7 0 1 0 10 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
