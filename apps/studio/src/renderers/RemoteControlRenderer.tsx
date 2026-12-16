import type { AppCommand, RemoteControlState, RemoteConnectionStatus, RemoteScaleMode } from "@dss/app-runtime";

/** 连接状态 → 展示文案（纯派生；文案为占位措辞，最终待甲方拍板）。 */
export const statusLabel: Record<RemoteConnectionStatus, string> = {
  disconnected: "未连接",
  connecting: "正在连接",
  connected: "已连接",
  "connection-error": "连接失败",
};

const SCALE_MODES: RemoteScaleMode[] = ["fit", "fill", "actual"];
const SCALE_MODE_LABEL: Record<RemoteScaleMode, string> = {
  fit: "适应",
  fill: "填充",
  actual: "实际大小",
};

/** 缩放模式循环切换：fit → fill → actual → fit。纯展示派生，不改连接状态。 */
export function nextScaleMode(mode: RemoteScaleMode): RemoteScaleMode {
  const idx = SCALE_MODES.indexOf(mode);
  return SCALE_MODES[(idx + 1) % SCALE_MODES.length];
}

export function scaleModeLabel(mode: RemoteScaleMode): string {
  return SCALE_MODE_LABEL[mode];
}

interface RemoteControlRendererProps {
  state: RemoteControlState;
  /** 通用预览命令回调；Renderer 只发 Command，不直接修改 RemoteControlState。 */
  onCommand?: (command: AppCommand) => void;
}

/**
 * 远程控制客户端渲染器：设备信息 + 连接状态徽章 + 远程画面占位视口 + 视口缩放切换。
 * 只拥有自身连接状态与画面配置；不挂载 GuestStage、不拥有 Guest 桌面 / 窗口 / 应用状态。
 * `connected` 仅代表剧情中的连接状态，不代表真实远程连接；不实现真实 RDP、键鼠转发与坐标换算。
 * 连接成功 / 失败由剧情事件经冻结 Reducer 归约，Renderer 不自行触发 succeeded / failed。
 */
export function RemoteControlRenderer({ state, onCommand }: RemoteControlRendererProps) {
  const status = state?.connectionStatus ?? "disconnected";
  const { device, errorMessage, viewport } = state ?? {
    device: { name: "", id: "" },
    errorMessage: null,
    viewport: { scaleMode: "fit" as RemoteScaleMode, placeholderSceneId: null },
  };

  const canConnect = status === "disconnected" || status === "connection-error";
  const canDisconnect = status === "connected" || status === "connection-error";

  const connect = () => {
    onCommand?.({ type: "remote:connect", payload: {} });
  };
  const disconnect = () => {
    onCommand?.({ type: "remote:disconnect", payload: {} });
  };
  const cycleScale = () => {
    onCommand?.({ type: "remote:set-viewport", payload: { scaleMode: nextScaleMode(viewport.scaleMode) } });
  };

  const viewportBody = () => {
    if (status === "connected") {
      return viewport.placeholderSceneId ? (
        <div className="rc-placeholder">{viewport.placeholderSceneId}</div>
      ) : (
        <div className="rc-placeholder">远程画面占位</div>
      );
    }
    if (status === "connecting") return <div className="rc-placeholder">正在连接…</div>;
    if (status === "connection-error") {
      return <div className="rc-placeholder rc-error-text">{errorMessage ?? "连接失败"}</div>;
    }
    return <div className="rc-placeholder">未连接</div>;
  };

  return (
    <div className="rc-body">
      <div className="rc-device-bar">
        <div className="rc-device-meta">
          <span className="rc-device-name">{device.name || "未命名设备"}</span>
          <span className="rc-device-id">{device.id || "—"}</span>
        </div>
        <span className={`rc-status rc-status-${status}`}>{statusLabel[status]}</span>
      </div>

      {status === "connection-error" && errorMessage ? (
        <div className="rc-error">{errorMessage}</div>
      ) : null}

      <div className="rc-viewport rc-viewport-${status}">{viewportBody()}</div>

      <div className="rc-toolbar">
        <button
          type="button"
          className="rc-scale"
          onClick={cycleScale}
          title="切换画面缩放模式"
        >
          {scaleModeLabel(viewport.scaleMode)}
        </button>
        <div className="rc-toolbar-spacer" />
        {canConnect ? (
          <button type="button" className="rc-action rc-connect" onClick={connect}>
            连接
          </button>
        ) : null}
        {canDisconnect ? (
          <button type="button" className="rc-action rc-disconnect" onClick={disconnect}>
            断开
          </button>
        ) : null}
      </div>
    </div>
  );
}
