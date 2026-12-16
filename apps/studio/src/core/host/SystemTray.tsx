import type { Win11ThemeTokens } from "@dss/theme-runtime";

interface SystemTrayProps {
  tokens: Win11ThemeTokens;
  clock: string;
}

/** 系统托盘：细线 / 双色小图标 + 时钟；仅视觉占位，本阶段不接真实系统 API。 */
export function SystemTray({ tokens, clock }: SystemTrayProps) {
  const s = tokens.icons.traySize;
  const [date, time] = clock.trim().split(/\s+/);
  return (
    <div className="host-tray">
      <svg viewBox="0 0 24 24" width={s} height={s} className="host-tray-icon" aria-label="隐藏图标">
        <path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg viewBox="0 0 24 24" width={s} height={s} className="host-tray-icon" aria-label="网络">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M4 12h16M12 4c3 2.5 3 13.5 0 16M12 4c-3 2.5-3 13.5 0 16" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <svg viewBox="0 0 24 24" width={s} height={s} className="host-tray-icon" aria-label="音量">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        <path d="M16 9a4 4 0 0 1 0 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <svg viewBox="0 0 24 24" width={s} height={s} className="host-tray-icon" aria-label="电池">
        <rect x="3" y="8" width="16" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <rect x="5" y="10" width="8" height="5" rx="1" fill="currentColor" />
        <path d="M21 11v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="host-tray-clock">
        <span className="host-tray-time">{time ?? clock}</span>
        {date ? <span className="host-tray-date">{date}</span> : null}
      </span>
    </div>
  );
}
