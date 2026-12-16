import { useState, useRef } from "react";
import type { StoryFile, DesktopIcon } from "@dss/core";
import type { AppRegistry, AppCommand } from "@dss/app-runtime";
import { getStateAtFrame } from "@dss/story-runtime";
import type { AppInstanceState } from "@dss/story-runtime";
import { focus, minimize, maximize, restore, close, move, resize, open } from "@dss/window-manager";
import type { WindowManagerState } from "@dss/window-manager";
import { getTheme, win11Tokens } from "@dss/theme-runtime";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import {
  listTaskbar,
  maximizedBounds,
  taskbarClickAction,
  type TaskbarItem,
} from "../desktopPreview";
import {
  createPreviewState,
  createPreviewAppInstance,
  applyPreviewAppCommand,
  ensurePreviewMessageId,
  type PreviewState,
} from "../previewState";
import { hostIconEntry } from "./hostIconMap";
import { HostDesktop } from "./HostDesktop";
import { HostWindowLayer } from "./HostWindowLayer";
import { HostTaskbar } from "./HostTaskbar";
import { HostOverlayLayer } from "./HostOverlayLayer";

interface HostStageProps {
  story: StoryFile;
  frame: number;
  registry: AppRegistry;
  /** 逻辑画布到显示的缩放比例（供 Shell 拖动/缩放位移折算）。 */
  scale: number;
}

/**
 * Win11 Host 逻辑画布根：主题作用域、本地预览态、分层编排。
 * 窗口/应用状态只走 PreviewState 与 WM 纯函数；不回写 EngineState 快照。
 */
export function HostStage({ story, frame, registry, scale }: HostStageProps) {
  const theme = getTheme(story.theme);
  const tokens: Win11ThemeTokens = win11Tokens;
  const snapshot = getStateAtFrame(story, frame, registry);

  // 本地预览态：从快照深层独立初始化；后续交互不触碰 snapshot。
  const [preview, setPreview] = useState<PreviewState>(() => createPreviewState(snapshot));
  // 预览本地消息 ID 的单调序号计数器（不使用随机数 / 当前时间；仅预览生命周期内有效）。
  const previewSeqRef = useRef(0);

  const actWm = (fn: (state: WindowManagerState, id: string) => WindowManagerState, id: string) =>
    setPreview((p) => ({
      ...p,
      host: { ...p.host, desktop: { ...p.host.desktop, windows: fn(p.host.desktop.windows, id) } },
    }));

  /**
   * 本地预览命令归约：复用既有 Definition.reduce，只写 PreviewState，不回写 EngineState。
   * 预览追加消息的缺失 ID 由预览控制器补全为单调序号；归约逻辑不复制进本层。
   */
  const handleAppCommand = (instanceId: string, command: AppCommand) =>
    setPreview((p) => {
      const withId = ensurePreviewMessageId(p, instanceId, command, () => ++previewSeqRef.current);
      return applyPreviewAppCommand(p, registry, instanceId, withId);
    });

  const onTaskbarClick = (item: TaskbarItem) => {
    const action = taskbarClickAction(item);
    if (action === "focus") actWm(focus, item.id);
    else if (action === "minimize") actWm(minimize, item.id);
    else actWm(restore, item.id);
  };

  const onLaunchIcon = (icon: DesktopIcon) => {
    const entry = hostIconEntry(icon.id);
    if (!entry || entry.placeholder || !entry.appType) return;
    if (!registry.has(entry.appType)) return;

    const existing = preview.host.desktop.windows.windows[icon.id];
    if (existing && existing.status !== "closed") {
      actWm(focus, icon.id);
      return;
    }

    setPreview((p) => {
      const windows = open(p.host.desktop.windows, {
        id: icon.id,
        appType: entry.appType as string,
        instanceId: icon.id,
        title: entry.title,
        x: entry.bounds.x,
        y: entry.bounds.y,
        width: entry.bounds.width,
        height: entry.bounds.height,
      });
      const apps = p.host.apps[icon.id]
        ? p.host.apps
        : {
            ...p.host.apps,
            [icon.id]: createPreviewAppInstance(
              registry,
              entry.appType as string,
              icon.id,
            ) as AppInstanceState,
          };
      return { ...p, host: { ...p.host, desktop: { ...p.host.desktop, windows }, apps } };
    });
  };

  const maxBounds = maximizedBounds(theme.stage, tokens.taskbar.height);
  const taskbarItems = listTaskbar(preview.host.desktop.windows);

  return (
    <div
      data-theme="windows-11"
      className="host-stage"
      style={{
        width: theme.stage.width,
        height: theme.stage.height,
        fontFamily: theme.fontFamily,
        ["--ctrl-radius" as string]: tokens.controls.radius,
        ["--ctrl-border" as string]: tokens.controls.border,
        ["--ctrl-accent" as string]: tokens.controls.accent,
        ["--ctrl-hover" as string]: tokens.controls.hover,
        ["--ctrl-selected" as string]: tokens.controls.selected,
      }}
    >
      <HostDesktop
        icons={story.desktop.icons}
        tokens={tokens}
        selectedId={preview.ui.selectedDesktopIconId}
        onSelect={(id) =>
          setPreview((p) => ({
            ...p,
            ui: { ...p.ui, selectedDesktopIconId: id },
          }))
        }
        onLaunch={onLaunchIcon}
      />

      <HostWindowLayer
        wm={preview.host.desktop.windows}
        apps={preview.host.apps}
        maxBounds={maxBounds}
        theme={theme}
        tokens={tokens}
        scale={scale}
        onActivate={(id) => actWm(focus, id)}
        onMinimize={(id) => actWm(minimize, id)}
        onToggleMaximize={(id, status) =>
          status === "maximized" ? actWm(restore, id) : actWm(maximize, id)
        }
        onClose={(id) => actWm(close, id)}
        onMove={(id, x, y) =>
          setPreview((p) => ({
            ...p,
            host: { ...p.host, desktop: { ...p.host.desktop, windows: move(p.host.desktop.windows, id, x, y) } },
          }))
        }
        onResize={(id, width, height) =>
          setPreview((p) => ({
            ...p,
            host: { ...p.host, desktop: { ...p.host.desktop, windows: resize(p.host.desktop.windows, id, width, height) } },
          }))
        }
        onCommand={handleAppCommand}
      />

      <HostTaskbar
        tokens={tokens}
        items={taskbarItems}
        clock={story.meta.clock ?? ""}
        startOpen={preview.ui.startMenuOpen}
        onToggleStart={() =>
          setPreview((p) => ({
            ...p,
            ui: { ...p.ui, startMenuOpen: !p.ui.startMenuOpen },
          }))
        }
        onTaskbarClick={onTaskbarClick}
      />

      <HostOverlayLayer
        open={preview.ui.startMenuOpen}
        tokens={tokens}
        onClose={() =>
          setPreview((p) => ({
            ...p,
            ui: { ...p.ui, startMenuOpen: false },
          }))
        }
      />
    </div>
  );
}
