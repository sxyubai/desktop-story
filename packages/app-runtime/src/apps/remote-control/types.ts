export type RemoteConnectionStatus =
  "disconnected" | "connecting" | "connected" | "connection-error";

export type RemoteScaleMode = "fit" | "fill" | "actual";

export interface RemoteDevice {
  name: string;
  id: string;
}

/** 远程控制客户端实例状态（纯可序列化数据）。只拥有连接状态与画面配置，不拥有 Guest 状态。 */
export interface RemoteControlState {
  device: RemoteDevice;
  connectionStatus: RemoteConnectionStatus;
  errorMessage: string | null;
  viewport: { scaleMode: RemoteScaleMode; placeholderSceneId: string | null };
}

export type RemoteCommand =
  | { type: "remote:connect"; payload: { device?: RemoteDevice } }
  | { type: "remote:succeeded"; payload: { placeholderSceneId?: string | null } }
  | { type: "remote:failed"; payload: { errorMessage: string } }
  | { type: "remote:disconnect"; payload: Record<string, never> }
  | { type: "remote:update-device"; payload: { name: string; id: string } }
  | {
      type: "remote:set-viewport";
      payload: { scaleMode?: RemoteScaleMode; placeholderSceneId?: string | null };
    };
