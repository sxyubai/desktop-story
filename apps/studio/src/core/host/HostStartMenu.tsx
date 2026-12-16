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
 * 搜索框 / 所有应用 / 更多入口均为纯视觉占位，不绑定真实搜索或导航逻辑。
 */
export function HostStartMenu({ tokens, onMouseDown }: HostStartMenuProps) {
  const entries = ["aiclient", "browser", "file-explorer", "remote-control"]
    .map((id) => ({ id, entry: hostIconEntry(id) }))
    .filter((e): e is { id: string; entry: NonNullable<typeof e.entry> } => !!e.entry);

  const recommended = [
    { id: "document", name: "草案.md", time: "今天 21:12" },
    { id: "browser", name: "示例文章", time: "昨天 18:40" },
  ];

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
      <div className="host-start-search">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <line x1="15" y1="15" x2="20" y2="20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span className="host-start-search-placeholder">搜索应用、设置和文档</span>
      </div>

      <div className="host-start-section">
        <div className="host-start-section-head">
          <span className="host-start-section-title">已固定</span>
          <button type="button" className="host-start-link">
            所有应用
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
              <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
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
        <div className="host-start-section-head">
          <span className="host-start-section-title">推荐</span>
          <button type="button" className="host-start-link">
            更多
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
              <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div className="host-start-recommended">
          {recommended.map((item) => (
            <button key={item.name} type="button" className="host-start-rec-item">
              <HostIcon id={item.id} size={tokens.icons.appSize} />
              <span className="host-start-rec-text">
                <span className="host-start-rec-name">{item.name}</span>
                <span className="host-start-rec-time">{item.time}</span>
              </span>
            </button>
          ))}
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
