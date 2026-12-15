import { useState } from "react";
import type { StoryFile } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import { getStateAtFrame } from "@dss/story-runtime";
import {
  focus,
  minimize,
  maximize,
  restore,
  close,
  move,
  resize,
} from "@dss/window-manager";
import type { WindowManagerState } from "@dss/window-manager";
import { getTheme } from "@dss/theme-runtime";
import { WindowShell } from "./WindowShell";
import {
  listTaskbar,
  maximizedBounds,
  taskbarClickAction,
  type TaskbarItem,
} from "./desktopPreview";

/** 桌面舞台：按帧读取剧情快照，窗口交互态由本地 WM 状态机持有，变更全部走 WM 纯函数。 */
export function Stage({
  story,
  frame,
  registry,
}: {
  story: StoryFile;
  frame: number;
  registry: AppRegistry;
}) {
  const theme = getTheme(story.theme);
  const snapshot = getStateAtFrame(story, frame, registry);

  // 本地预览持有的 WM 状态；不另写窗口规则，所有变更经 WM 纯函数。
  const [wm, setWm] = useState<WindowManagerState>(snapshot.desktop.windows);

  const act = (
    fn: (state: WindowManagerState, id: string) => WindowManagerState,
    id: string,
  ) => setWm((prev) => fn(prev, id));

  const onTaskbarClick = (item: TaskbarItem) => {
    const action = taskbarClickAction(item);
    if (action === "focus") act(focus, item.id);
    else if (action === "minimize") act(minimize, item.id);
    else act(restore, item.id);
  };

  const maxBounds = maximizedBounds(theme.stage, theme.taskbar.height);
  const taskbarItems = listTaskbar(wm);
  const wp = theme.wallpaper;
  const bg =
    wp.kind === "gradient"
      ? `linear-gradient(180deg, ${wp.stops.map((s) => `${s.color} ${s.at * 100}%`).join(", ")})`
      : `url(${wp.src})`;

  return (
    <div
      id="stage"
      style={{
        width: theme.stage.width,
        height: theme.stage.height,
        background: bg,
        fontFamily: theme.fontFamily,
      }}
    >
      {/* 桌面图标 */}
      {story.desktop.icons.map((ic) => (
        <div key={ic.id} className="desk-icon" style={{ left: ic.x, top: ic.y }}>
          <div className="ico">{theme.icons[ic.id] ?? "🗔"}</div>
          <div className="lbl">{ic.label}</div>
        </div>
      ))}

      {/* 窗口层：层级由 WM order 决定，栈顶（末尾）最靠前 */}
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
            appInstance={snapshot.apps[id]}
            onActivate={() => act(focus, id)}
            onMinimize={() => act(minimize, id)}
            onToggleMaximize={() =>
              inst.status === "maximized" ? act(restore, id) : act(maximize, id)
            }
            onClose={() => act(close, id)}
            onMove={(x, y) => setWm((prev) => move(prev, id, x, y))}
            onResize={(width, height) => setWm((prev) => resize(prev, id, width, height))}
          />
        );
      })}

      {/* 输入法候选条 */}
      {snapshot.candidate.visible && (
        <div className="candidate" style={{ left: 330, top: 575 }}>
          <span className="pinyin">{snapshot.candidate.pinyin}</span>
          {snapshot.candidate.options.map((opt, i) => (
            <span key={i} className={opt === "" ? "opt empty" : "opt"}>
              {i + 1} {opt === "" ? "␣" : opt}
            </span>
          ))}
        </div>
      )}

      {/* 鼠标 */}
      <div className="cursor" style={{ left: snapshot.mouse.x, top: snapshot.mouse.y }} />

      {/* 任务栏 */}
      <div
        className="taskbar"
        style={{ height: theme.taskbar.height, background: theme.taskbar.background }}
      >
        {theme.taskbar.startButton && <div className="start">开始</div>}
        <div className="taskbar-items">
          {taskbarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`taskbar-item${item.active ? " active" : ""}${
                item.status === "minimized" ? " minimized" : ""
              }`}
              onClick={() => onTaskbarClick(item)}
            >
              {item.title}
            </button>
          ))}
        </div>
        <div className="tray">{story.meta.clock}</div>
      </div>

      {story.meta.caption && <div className="caption">{story.meta.caption}</div>}
    </div>
  );
}
