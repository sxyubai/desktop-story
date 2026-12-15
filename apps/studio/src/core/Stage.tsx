import type { StoryFile } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import { getStateAtFrame } from "@dss/story-runtime";
import { getTheme } from "@dss/theme-runtime";
import { WindowShell } from "./WindowShell";

/** 桌面舞台：按某一帧状态渲染全部窗口、图标、候选条、鼠标、任务栏 */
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
  const state = getStateAtFrame(story, frame, registry);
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
      {state.desktop.windows.order.map((id, index) => {
        const inst = state.desktop.windows.windows[id];
        if (!inst) return null;
        return (
          <WindowShell
            key={id}
            instance={inst}
            zIndex={index}
            theme={theme}
            appInstance={state.apps[id]}
          />
        );
      })}

      {/* 输入法候选条 */}
      {state.candidate.visible && (
        <div className="candidate" style={{ left: 330, top: 575 }}>
          <span className="pinyin">{state.candidate.pinyin}</span>
          {state.candidate.options.map((opt, i) => (
            <span key={i} className={opt === "" ? "opt empty" : "opt"}>
              {i + 1} {opt === "" ? "␣" : opt}
            </span>
          ))}
        </div>
      )}

      {/* 鼠标 */}
      <div className="cursor" style={{ left: state.mouse.x, top: state.mouse.y }} />

      {/* 任务栏 */}
      <div
        className="taskbar"
        style={{ height: theme.taskbar.height, background: theme.taskbar.background }}
      >
        {theme.taskbar.startButton && <div className="start">开始</div>}
        <div className="tray">{story.meta.clock}</div>
      </div>

      {story.meta.caption && <div className="caption">{story.meta.caption}</div>}
    </div>
  );
}
