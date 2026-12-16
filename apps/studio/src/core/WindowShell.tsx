import { useRef } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import type { ThemeSpec } from "@dss/core";
import type { WindowInstance } from "@dss/window-manager";
import type { AppInstanceState } from "@dss/story-runtime";
import type { AppCommand } from "@dss/app-runtime";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { renderInstance } from "../renderers/rendererRegistry";
import type { DesktopBounds } from "./desktopPreview";

interface ShellCallbacks {
  onActivate: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (width: number, height: number) => void;
  /** 通用预览命令回调；Shell 只透传，不理解业务 Command 结构。 */
  onCommand?: (instanceId: string, command: AppCommand) => void;
}

/** 窗口壳：标题栏 + 应用本体；交互动作全部上抛由 WM 状态机处理，壳内不另存窗口规则。 */
export function WindowShell({
  instance,
  active,
  zIndex,
  maxBounds,
  theme,
  tokens,
  appInstance,
  scale = 1,
  onActivate,
  onMinimize,
  onToggleMaximize,
  onClose,
  onMove,
  onResize,
  onCommand,
}: {
  instance: WindowInstance;
  active: boolean;
  /** 层级：order 索引，越大越靠前（WM 为唯一层级数据源）。 */
  zIndex: number;
  /** 最大化铺满几何。 */
  maxBounds: DesktopBounds;
  theme: ThemeSpec;
  /** Win11 视觉 Token；不传（XP 旧预览）时回退 ThemeSpec 取值。 */
  tokens?: Win11ThemeTokens;
  appInstance?: AppInstanceState;
  /** 画布缩放比例；拖动/缩放位移按此折算回逻辑坐标。XP 调用不传，默认 1:1。 */
  scale?: number;
} & ShellCallbacks) {
  const body = appInstance
    ? renderInstance(appInstance, onCommand ? (cmd) => onCommand(instance.id, cmd) : undefined)
    : null;
  const maximized = instance.status === "maximized";
  const hidden = instance.status === "minimized" || instance.status === "closed";

  // 外观取值：Win11 tokens 优先，XP 旧预览回退 ThemeSpec。行为与几何不参与本解析。
  const tw = tokens?.window;
  const radius = tw?.radius ?? theme.window.radius;
  const bodyBackground = tw?.body ?? theme.window.body;
  const borderColor = tw?.border ?? theme.window.border;
  const titleBarHeight = tw?.titleBarHeight ?? theme.window.titleBarHeight;
  const titleColor = tw ? (active ? tw.titleColor : "rgba(27, 27, 27, 0.55)") : "#ffffff";
  const shadow = tw
    ? tw.shadow
    : theme.window.shadow
      ? "6px 6px 12px rgba(0,0,0,.35)"
      : "none";
  const titleBackground = tw
    ? tw.titleBackground
    : active
      ? `linear-gradient(180deg, ${theme.window.titleFrom}, ${theme.window.titleTo})`
      : "#8a93a3";

  const bounds: DesktopBounds = maximized
    ? maxBounds
    : { x: instance.x, y: instance.y, width: instance.width, height: instance.height };

  const cbRef = useRef<ShellCallbacks>({
    onActivate,
    onMinimize,
    onToggleMaximize,
    onClose,
    onMove,
    onResize,
  });
  cbRef.current = { onActivate, onMinimize, onToggleMaximize, onClose, onMove, onResize };

  const dragRef = useRef<{ sx: number; sy: number; wx: number; wy: number } | null>(null);
  const resizeRef = useRef<{ sx: number; sy: number; sw: number; sh: number } | null>(null);

  const onTitleDown = (e: ReactMouseEvent) => {
    if ((e.target as HTMLElement).closest(".win-btns")) return;
    cbRef.current.onActivate();
    if (maximized) return;
    dragRef.current = { sx: e.clientX, sy: e.clientY, wx: instance.x, wy: instance.y };
    const onDragMove = (ev: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      cbRef.current.onMove(d.wx + (ev.clientX - d.sx) / scale, d.wy + (ev.clientY - d.sy) / scale);
    };
    const onDragUp = () => {
      dragRef.current = null;
      window.removeEventListener("mousemove", onDragMove);
      window.removeEventListener("mouseup", onDragUp);
    };
    window.addEventListener("mousemove", onDragMove);
    window.addEventListener("mouseup", onDragUp);
  };

  const onResizeDown = (e: ReactMouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const start = { sx: e.clientX, sy: e.clientY, sw: instance.width, sh: instance.height };
    resizeRef.current = start;
    const onRzMove = (ev: MouseEvent) => {
      const d = resizeRef.current;
      if (!d) return;
      cbRef.current.onResize(
        Math.max(120, d.sw + (ev.clientX - d.sx) / scale),
        Math.max(80, d.sh + (ev.clientY - d.sy) / scale),
      );
    };
    const onRzUp = () => {
      resizeRef.current = null;
      window.removeEventListener("mousemove", onRzMove);
      window.removeEventListener("mouseup", onRzUp);
    };
    window.addEventListener("mousemove", onRzMove);
    window.addEventListener("mouseup", onRzUp);
  };

  return (
    <div
      className={`win ${active ? "active" : "inactive"}`}
      style={{
        left: bounds.x,
        top: bounds.y,
        width: bounds.width,
        height: bounds.height,
        zIndex,
        display: hidden ? "none" : "flex",
        borderRadius: radius,
        background: bodyBackground,
        border: `1px solid ${borderColor}`,
        boxShadow: shadow,
        ["--win-ctrl-hover" as string]: tw?.controlHover ?? "rgba(0,0,0,0.06)",
        ["--win-close-hover" as string]: tw?.controlCloseHover ?? "#c42b1c",
      }}
      onMouseDown={onActivate}
    >
      <div
        className="win-title"
        style={{
          height: titleBarHeight,
          background: titleBackground,
          color: titleColor,
        }}
        onMouseDown={onTitleDown}
      >
        <span className="win-title-text">{instance.title}</span>
        <span className="win-btns">
          <span
            role="button"
            className="win-ctrl"
            title="最小化"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onMinimize();
            }}
          >
            <svg viewBox="0 0 24 24" width={tw?.controlSize ?? 16} height={tw?.controlSize ?? 16} aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <span
            role="button"
            className="win-ctrl"
            title={maximized ? "还原" : "最大化"}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleMaximize();
            }}
          >
            {maximized ? (
              <svg viewBox="0 0 24 24" width={tw?.controlSize ?? 16} height={tw?.controlSize ?? 16} aria-hidden="true">
                <rect x="4" y="8" width="9" height="11" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10" y="5" width="9" height="11" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width={tw?.controlSize ?? 16} height={tw?.controlSize ?? 16} aria-hidden="true">
                <rect x="5" y="6" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            )}
          </span>
          <span
            role="button"
            title="关闭"
            className="win-ctrl win-close"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <svg viewBox="0 0 24 24" width={tw?.controlSize ?? 16} height={tw?.controlSize ?? 16} aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
        </span>
      </div>
      <div className="win-body">{body}</div>
      {!maximized && !hidden && <div className="win-resize" onMouseDown={onResizeDown} />}
    </div>
  );
}
