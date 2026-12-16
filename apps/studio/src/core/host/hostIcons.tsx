import type { CSSProperties } from "react";
import edgeIcon from "../../assets/icons/edge.png";
import explorerIcon from "../../assets/icons/explorer.png";
import notepadIcon from "../../assets/icons/notepad.png";
import peopleIcon from "../../assets/icons/people.png";
import cortanaIcon from "../../assets/icons/cortana.png";
import terminalIcon from "../../assets/icons/terminal.png";
import docsIcon from "../../assets/icons/docs.png";
import thispcIcon from "../../assets/icons/thispc.png";
import networkIcon from "../../assets/icons/network.png";
import recycleIcon from "../../assets/icons/recycle.png";
import documentIcon from "../../assets/icons/document.png";
import defaultIcon from "../../assets/icons/default.png";

/**
 * Host 本地白名单 PNG 图标集（P1-2）。
 * 图标来自复刻标杆素材按白名单拷入 `assets/icons/`；未登记 id 回退通用图标。
 * 桌面 / 任务栏 / 开始菜单三处复用本映射，保证同一应用图标一致。
 * 不引第三方图标库，不复刻其运行时依赖。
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
  | "document"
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
  document: "document",
};

/** 由任意图标 / 应用类型 id 归一到已登记图标种类。 */
export function hostIconKind(id: string): HostIconKind {
  return KIND_ALIAS[id] ?? "default";
}

const ICON_SOURCE: Record<HostIconKind, string> = {
  thispc: thispcIcon,
  network: networkIcon,
  recycle: recycleIcon,
  aiclient: cortanaIcon,
  browser: edgeIcon,
  "file-explorer": explorerIcon,
  "remote-control": terminalIcon,
  chat: peopleIcon,
  notepad: notepadIcon,
  logtable: docsIcon,
  document: documentIcon,
  default: defaultIcon,
};

interface HostIconProps {
  /** 桌面图标 id 或任务栏 appType / 开始菜单条目 id。 */
  id: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** 单个本地 PNG 图标；按 size 等比渲染，object-fit 由 CSS 控制不拉伸。 */
export function HostIcon({ id, size = 48, className, style }: HostIconProps) {
  const src = ICON_SOURCE[hostIconKind(id)];
  return (
    <img
      src={src}
      width={size}
      height={size}
      className={className}
      style={style}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
