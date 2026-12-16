import type { ThemeSpec } from "@dss/core";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import type { WindowManagerState, WindowStatus } from "@dss/window-manager";
import type { AppInstanceState } from "@dss/story-runtime";
import type { AppCommand } from "@dss/app-runtime";
import { WindowShell } from "../WindowShell";
import type { DesktopBounds } from "../desktopPreview";

interface HostWindowLayerProps {
  wm: WindowManagerState;
  apps: Record<string, AppInstanceState>;
  maxBounds: DesktopBounds;
  theme: ThemeSpec;
  tokens: Win11ThemeTokens;
  scale: number;
  onActivate: (id: string) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string, status: WindowStatus) => void;
  onClose: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
  /** 通用预览命令回调；按窗口实例向下透传。 */
  onCommand?: (instanceId: string, command: AppCommand) => void;
}

/**
 * Host 窗口层：纯编排。层级/焦点/筛选/几何继续由 WM 与 desktopPreview 负责，
 * 本层只按 wm.order 遍历、取实例与应用状态、接线回调并渲染共享 WindowShell。
 */
export function HostWindowLayer({
  wm,
  apps,
  maxBounds,
  theme,
  tokens,
  scale,
  onActivate,
  onMinimize,
  onToggleMaximize,
  onClose,
  onMove,
  onResize,
  onCommand,
}: HostWindowLayerProps) {
  return (
    <div className="host-window-layer">
      {wm.order.map((id, index) => {
        const inst = wm.windows[id];
        if (!inst) return null;
        return (
          <WindowShell
            key={id}
            instance={inst}
            active={wm.activeId === id}
            zIndex={index}
            maxBounds={maxBounds}
            theme={theme}
            tokens={tokens}
            scale={scale}
            appInstance={apps[id]}
            onActivate={() => onActivate(id)}
            onMinimize={() => onMinimize(id)}
            onToggleMaximize={() => onToggleMaximize(id, inst.status)}
            onClose={() => onClose(id)}
            onMove={(x, y) => onMove(id, x, y)}
            onResize={(width, height) => onResize(id, width, height)}
            onCommand={onCommand}
          />
        );
      })}
    </div>
  );
}
