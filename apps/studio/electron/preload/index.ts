import { contextBridge, ipcRenderer } from "electron";

/**
 * preload：在隔离上下文中向 renderer 暴露最小白名单 API。
 * renderer 无法直接访问 Node / Electron API，只能调用这里注册的方法。
 */
const exposed = {
  getVersion: (): Promise<string> => ipcRenderer.invoke("app:getVersion"),
};

contextBridge.exposeInMainWorld("dss", exposed);

export type DssApi = typeof exposed;
