import type { MouseEvent as ReactMouseEvent } from "react";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { hostIconEntry } from "./hostIconMap";

interface HostStartMenuProps {
  tokens: Win11ThemeTokens;
  onMouseDown: (e: ReactMouseEvent) => void;
}

/**
 * 开始菜单浮层。条目清单、推荐区、用户/电源文案属甲方呈现取舍，本轮为占位基线。
 */
export function HostStartMenu({ tokens, onMouseDown }: HostStartMenuProps) {
  const entries = ["chat", "notepad", "logtable"]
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
      }}
      onMouseDown={onMouseDown}
    >
      <div className="host-start-section">
        <div className="host-start-section-title">已固定</div>
        <div className="host-start-pinned">
          {entries.map(({ id, entry }) => (
            <button key={id} type="button" className="host-start-tile">
              <span className="host-start-tile-glyph">▣</span>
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
          <span className="host-start-avatar">👤</span>
          <span>用户</span>
        </span>
        <button type="button" className="host-start-power" aria-label="电源">
          ⏻
        </button>
      </div>
    </div>
  );
}
