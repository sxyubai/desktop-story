import { app, BrowserWindow, ipcMain, shell } from "electron";
import { createLogger } from "@dss/core";
import path from "node:path";
import { fileURLToPath } from "node:url";

const logger = createLogger("main");
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 开发环境 renderer 地址；生产环境加载打包产物。 */
const RENDERER_DEV_URL = process.env.ELECTRON_RENDERER_URL;

function createWindow(): void {
  // 本地预览可用环境变量覆盖窗口尺寸（DSS_WIN_W / DSS_WIN_H），默认 1280×760；不影响 Story/WM 契约。
  const winWidth = Number(process.env.DSS_WIN_W) || 1280;
  const winHeight = Number(process.env.DSS_WIN_H) || 760;
  const win = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    backgroundColor: "#1a1a1a",
    webPreferences: {
      // 安全基线：隔离上下文、关闭 Node 集成，仅经 preload 白名单暴露能力
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "../preload/index.cjs"),
    },
  });

  // 外链一律交给系统浏览器，不在应用内打开
  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  if (RENDERER_DEV_URL) {
    void win.loadURL(RENDERER_DEV_URL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    void win.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}

// 白名单 IPC：本阶段只提供版本信息回传，不开放任意能力
ipcMain.handle("app:getVersion", () => app.getVersion());

app.whenReady().then(() => {
  createWindow();
  logger.info("Electron 主进程已启动", { version: app.getVersion() });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
