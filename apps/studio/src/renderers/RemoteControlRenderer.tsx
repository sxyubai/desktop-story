import type { RemoteControlState } from "@dss/app-runtime";

/** 远程控制渲染器：设备信息 + 连接状态 + 视口占位，只读状态；不拥有 Guest 桌面。 */
export function RemoteControlRenderer({ state }: { state: RemoteControlState }) {
  const s = state?.connectionStatus ?? "disconnected";
  return (
    <div className="rc-body">
      <div className="rc-device">
        <span className="rc-device-name">{state.device.name || "未连接设备"}</span>
        <span className={`rc-status ${s}`}>{s}</span>
      </div>
      {state.errorMessage ? <div className="rc-error">{state.errorMessage}</div> : null}
      <div className={`rc-viewport ${s}`}>
        {s === "connected" ? (
          state.viewport.placeholderSceneId ? (
            <div className="rc-placeholder">{state.viewport.placeholderSceneId}</div>
          ) : null
        ) : (
          <div className="rc-placeholder">远程画面占位</div>
        )}
      </div>
    </div>
  );
}
