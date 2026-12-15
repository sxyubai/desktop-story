import type { AppDefinition } from "../../types";
import type { RemoteCommand, RemoteControlState } from "./types";

/**
 * 远程控制客户端纯逻辑：连接状态机 + 设备信息 + 画面配置归约。
 * 只拥有自身连接状态，不拥有 Guest DesktopState；成功/失败/断开全由事件确定，不触发网络。
 */
export const remoteControlDefinition: AppDefinition<RemoteControlState, RemoteCommand> = {
  appType: "remote-control",

  createInitialState: () => ({
    device: { name: "", id: "" },
    connectionStatus: "disconnected",
    errorMessage: null,
    viewport: { scaleMode: "fit", placeholderSceneId: null },
  }),

  reduce: (state, command) => {
    switch (command.type) {
      case "remote:connect": {
        if (
          state.connectionStatus !== "disconnected" &&
          state.connectionStatus !== "connection-error"
        ) {
          return state;
        }
        const device = command.payload.device ?? state.device;
        return {
          ...state,
          device,
          connectionStatus: "connecting",
          errorMessage: null,
        };
      }

      case "remote:succeeded": {
        if (state.connectionStatus !== "connecting") return state;
        return {
          ...state,
          connectionStatus: "connected",
          errorMessage: null,
          viewport: {
            ...state.viewport,
            placeholderSceneId: command.payload.placeholderSceneId ?? null,
          },
        };
      }

      case "remote:failed": {
        if (state.connectionStatus !== "connecting") return state;
        return {
          ...state,
          connectionStatus: "connection-error",
          errorMessage: command.payload.errorMessage,
        };
      }

      case "remote:disconnect": {
        if (
          state.connectionStatus !== "connected" &&
          state.connectionStatus !== "connection-error"
        ) {
          return state;
        }
        return { ...state, connectionStatus: "disconnected", errorMessage: null };
      }

      case "remote:update-device": {
        return { ...state, device: { name: command.payload.name, id: command.payload.id } };
      }

      case "remote:set-viewport": {
        // 更新视口缩放模式 / 占位场景；不改连接状态。
        const { scaleMode, placeholderSceneId } = command.payload;
        return {
          ...state,
          viewport: {
            scaleMode: scaleMode ?? state.viewport.scaleMode,
            placeholderSceneId: placeholderSceneId ?? state.viewport.placeholderSceneId,
          },
        };
      }

      default:
        return state;
    }
  },

  toCommand: (event) => {
    switch (event.type) {
      case "remote.connect":
        return { type: "remote:connect", payload: event.payload } as RemoteCommand;
      case "remote.succeeded":
        return { type: "remote:succeeded", payload: event.payload } as RemoteCommand;
      case "remote.failed":
        return { type: "remote:failed", payload: event.payload } as RemoteCommand;
      case "remote.disconnect":
        return { type: "remote:disconnect", payload: event.payload } as RemoteCommand;
      case "remote.update-device":
        return { type: "remote:update-device", payload: event.payload } as RemoteCommand;
      case "remote.set-viewport":
        return { type: "remote:set-viewport", payload: event.payload } as RemoteCommand;
      default:
        return null;
    }
  },
};
