import type { ThemeSpec, WindowLayout } from "@dss/core";
import type { AppInstanceState } from "@dss/story-runtime";
import { getRenderer, type AppType } from "../renderers/rendererRegistry";

/** 窗口壳：标题栏 + 应用本体，外观由主题控制，不含应用内容逻辑。 */
export function WindowShell({
  layout,
  theme,
  instance,
}: {
  layout: WindowLayout;
  theme: ThemeSpec;
  instance?: AppInstanceState;
}) {
  const Renderer = instance ? getRenderer(instance.appType as AppType) : undefined;
  // 类型边界：appType 与 state 的对应关系由 rendererRegistry 映射保证，此处做受控断言。
  const body = Renderer && instance ? (
    <Renderer state={instance.state as never} />
  ) : null;

  return (
    <div
      className="win"
      style={{
        left: layout.x,
        top: layout.y,
        width: layout.w,
        height: layout.h,
        zIndex: layout.z,
        display: layout.visible ? "flex" : "none",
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
        <span className="win-title-text">{layout.title}</span>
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
