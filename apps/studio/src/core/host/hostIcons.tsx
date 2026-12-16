import type { CSSProperties } from "react";

/**
 * Host 自研彩色面性 SVG 图标集（不引第三方图标库，不复刻真实品牌资产）。
 * 覆盖桌面 / 开始菜单 Pinned / 任务栏项；未登记 id 回退通用窗口图标。
 * 图标为原创几何图形，配色为贴近参考帧的占位基线，最终品牌色待甲方取舍定稿。
 */
export type HostIconKind =
  | "thispc"
  | "network"
  | "recycle"
  | "aiclient"
  | "browser"
  | "file-explorer"
  | "remote-control"
  | "chat"
  | "notepad"
  | "logtable"
  | "default";

const KIND_ALIAS: Record<string, HostIconKind> = {
  thispc: "thispc",
  network: "network",
  recycle: "recycle",
  aiclient: "aiclient",
  browser: "browser",
  "file-explorer": "file-explorer",
  "remote-control": "remote-control",
  chat: "chat",
  notepad: "notepad",
  logtable: "logtable",
};

/** 由任意图标 / 应用类型 id 归一到已登记图标种类。 */
export function hostIconKind(id: string): HostIconKind {
  return KIND_ALIAS[id] ?? "default";
}

interface HostIconProps {
  /** 桌面图标 id 或任务栏 appType。 */
  id: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** 单个彩色面性 SVG 图标（24×24 视图盒）。 */
export function HostIcon({ id, size = 48, className, style }: HostIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={style}
      aria-hidden="true"
    >
      {renderKind(hostIconKind(id))}
    </svg>
  );
}

function renderKind(kind: HostIconKind) {
  switch (kind) {
    case "thispc":
      return (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" fill="#3b82f6" />
          <rect x="5" y="6" width="14" height="8" rx="1" fill="#dbeafe" />
          <rect x="10" y="16" width="4" height="3" fill="#64748b" />
          <rect x="7" y="19" width="10" height="2" rx="1" fill="#64748b" />
        </>
      );
    case "network":
      return (
        <>
          <circle cx="12" cy="12" r="9" fill="#2563eb" />
          <ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="#bfdbfe" strokeWidth="1.4" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#bfdbfe" strokeWidth="1.4" />
          <path d="M4.5 7.5h15M4.5 16.5h15" stroke="#bfdbfe" strokeWidth="1.2" />
        </>
      );
    case "recycle":
      return (
        <>
          <path d="M6 7h12l-1.6 13H7.6L6 7z" fill="#94a3b8" />
          <rect x="5" y="4.5" width="14" height="2.4" rx="1" fill="#64748b" />
          <line x1="10" y1="10" x2="10.8" y2="17" stroke="#e2e8f0" strokeWidth="1.2" />
          <line x1="14" y1="10" x2="13.2" y2="17" stroke="#e2e8f0" strokeWidth="1.2" />
        </>
      );
    case "aiclient":
      return (
        <>
          <path
            d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
            fill="#7c5cff"
          />
          <circle cx="8.5" cy="11" r="1.5" fill="#fff" />
          <circle cx="12" cy="11" r="1.5" fill="#fff" />
          <circle cx="15.5" cy="11" r="1.5" fill="#fff" />
        </>
      );
    case "browser":
      return (
        <>
          <circle cx="12" cy="12" r="9" fill="#0ea5e9" />
          <circle cx="12" cy="12" r="5.5" fill="#e0f2fe" />
          <path d="M12 2.5c3 2.6 3 16.4 0 19M12 2.5c-3 2.6-3 16.4 0 19" fill="none" stroke="#0369a1" strokeWidth="1.2" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#0369a1" strokeWidth="1.2" />
        </>
      );
    case "file-explorer":
      return (
        <>
          <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2.5h9A1.5 1.5 0 0 1 21 9v8.5A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5v-11z" fill="#f5b731" />
          <path d="M3 10h18v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-7.5z" fill="#fcd34d" />
        </>
      );
    case "remote-control":
      return (
        <>
          <rect x="2" y="5" width="15" height="10" rx="2" fill="#334155" />
          <rect x="4" y="7" width="11" height="6" rx="1" fill="#93c5fd" />
          <path d="M15 16l5 4M20 16l-5 4" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case "chat":
      return (
        <>
          <path
            d="M4 4h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"
            fill="#2563eb"
          />
          <line x1="7" y1="9" x2="17" y2="9" stroke="#dbeafe" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="7" y1="12.5" x2="14" y2="12.5" stroke="#dbeafe" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "notepad":
      return (
        <>
          <rect x="6" y="3" width="12" height="18" rx="2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="9" y1="8" x2="15" y2="8" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="9" y1="12" x2="15" y2="12" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="9" y1="16" x2="13" y2="16" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "logtable":
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" fill="#0ea5e9" />
          <line x1="4" y1="9.3" x2="20" y2="9.3" stroke="#e0f2fe" strokeWidth="1.3" />
          <line x1="4" y1="14.6" x2="20" y2="14.6" stroke="#e0f2fe" strokeWidth="1.3" />
          <line x1="10" y1="4" x2="10" y2="20" stroke="#e0f2fe" strokeWidth="1.3" />
          <line x1="15" y1="4" x2="15" y2="20" stroke="#e0f2fe" strokeWidth="1.3" />
        </>
      );
    default:
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" fill="#64748b" />
          <rect x="7" y="8" width="10" height="2" rx="1" fill="#cbd5e1" />
          <rect x="7" y="12" width="7" height="2" rx="1" fill="#cbd5e1" />
        </>
      );
  }
}
