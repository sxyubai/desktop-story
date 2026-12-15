import type { ThemeSpec } from "@dss/core";
import type { WindowInstance } from "@dss/window-manager";
import type { AppInstanceState } from "@dss/story-runtime";
import { renderInstance } from "../renderers/rendererRegistry";

/** 窗口壳：标题栏 + 应用本体，外观由主题控制，不含应用内容逻辑。 */
export function WindowShell({
  instance,
  zIndex,
  theme,
  appInstance,
}: {
  instance: WindowInstance;
  /** 层级：order 索引，越大越靠前（WM 为唯一层级数据源）。 */
  zIndex: number;
  theme: ThemeSpec;
  appInstance?: AppInstanceState;
}) {
  const body = appInstance ? renderInstance(appInstance) : null;
  const hidden = instance.status === "minimized" || instance.status === "closed";

  return (
    <div
      className="win"
      style={{
        left: instance.x,
        top: instance.y,
        width: instance.width,
        height: instance.height,
        zIndex,
        display: hidden ? "none" : "flex",
        borderRadius: theme.window.radius,
        background: theme.window.body,
        border: `1px solid ${theme.window.border}`,
        boxShadow: theme.window.shadow ? "6px 6px 12px rgba(0,0,0,.35)" : "none",
      }}
    >
      <div
        className="win-title"
        style={{
          height: theme.window.titleBarHeight,
          background: `linear-gradient(180deg, ${theme.window.titleFrom}, ${theme.window.titleTo})`,
        }}
      >
        <span className="win-title-text">{instance.title}</span>
        <span className="win-btns">
          <span>—</span>
          <span>□</span>
          <span>×</span>
        </span>
      </div>
      <div className="win-body">{body}</div>
    </div>
  );
}
