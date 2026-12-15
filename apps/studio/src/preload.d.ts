import type { DssApi } from "../../electron/preload";

declare global {
  interface Window {
    dss: DssApi;
  }
}

export {};
